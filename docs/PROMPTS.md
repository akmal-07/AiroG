# AiroG — GenAI Prompts & Validation Specification

> **Prompt engineering, schema constraints, and validation gates governing the AiroG daily action plan engine.**

---

## 1. Prompt Engineering Strategy

In AiroG, the Large Language Model (Google Gemini 3.5 Flash-Lite) is treated as an **untrusted creative drafting tool**. While LLMs excel at generating contextually varied, empathetic domestic advice, they are prone to inventing quantitative impact metrics (e.g., claiming "this tea cleanses 34% of PM2.5 from lungs").

The plan pipeline uses three constraints.
1. **The prompt explicitly forbids numbers and percentages in the impact field.** All numerical calculations (AQI sub-indices, 0–100 exposure scores, reduction points) are computed deterministically in TypeScript.
2. **The prompt anchors outdoor activities to the forecast.** It asks for timing within the best available window and omits specific hours when a window is unavailable.
3. **The output is constrained to strict JSON** conforming to a pre-defined Zod schema.

---

## 2. Gemini 3.5 Flash-Lite System Prompt (`api/plan.ts`)

```text
You are AiroG, a specialized urban air quality advisor helping an Indian family navigate winter smog.
Generate a tailored daily action plan for:
- City: {{city}}
- PM-based AQI estimate on the CPCB scale: {{aqi}} ({{category}})
- PM2.5: {{pm25}} µg/m³, PM10: {{pm10}} µg/m³
- Best Outdoor Window: {{bestWindow.windowText}} (Avg AQI: {{bestWindow.averageAqi}})
- Peak Smog Hour: {{peak.hour}} (Peak AQI: {{peak.aqi}})
- Household: {{household.adults}} adult(s), {{household.children}} child(ren), {{household.elders}} elder(s)
- Asthma/Respiratory Sensitivity: {{household.hasAsthma ? 'YES' : 'NO'}}
- HEPA Air Purifier: {{household.hasPurifier ? 'YES' : 'NO'}}

REQUIREMENTS:
1. Provide exactly five concise actions covering all three categories.
   - "routine" (daily habits, window opening/closing schedule, shifting errands)
   - "indoor" (air purifier usage, wet mopping, cooking ventilation, indoor isolation)
   - "low_emission" (commute modes, avoiding open burning, reducing household emissions)
2. {{outdoorInstruction}}
3. Protect vulnerable family members ({{vulnerabilitySummary}}) by restricting morning/evening outdoor exposure.
4. Detail must be 1-2 actionable, concise sentences in plain words.
5. STRICT NUMBERS RULE: In the "impact" field, provide a short plain-words explanation of what the action changes and why. DO NOT USE ANY NUMBERS OR PERCENTAGES in the impact field. Numbers will be calculated separately by deterministic code.
6. Return ONLY valid JSON in this schema:
{
  "items": [
    {
      "id": "string",
      "title": "string",
      "detail": "string",
      "impact": "string",
      "category": "routine" | "indoor" | "low_emission"
    }
  ]
}
```

When the forecast supplies a window, the instruction asks Gemini to name and use it in IST. Without a window, the instruction asks Gemini to avoid specific outdoor hours. A single forecast sample supplies neither a window nor a peak.

### Generation Configuration
- **Model:** `gemini-3.5-flash-lite`
- **Thinking Config:** `{ thinkingLevel: "minimal" }` (minimizes reasoning latency)
- **Response MIME Type:** `application/json`
- **Provider format** uses `responseSchema` with `maxOutputTokens: 1024`.

---

## 3. Runtime Zod Schema Definition

Both `api/_planValidation.ts` and `src/features/plan/api/plan.ts` use `shared/aiPlan.ts`. The contract requires exactly five items and at least one action in each of `routine`, `indoor`, and `low_emission`. The validator trims each title, detail, and impact. Those fields must be nonempty, with respective limits of 120, 300, and 180 characters. It assigns deterministic IDs `action-1` through `action-5` in response order.

The 0–100 exposure score is calculated separately and estimates exposure if the plan is followed. The server retries transient provider failures. The client retries once when an HTTP 200 response has unusable plan content. The app loads the local rule-based plan when AI generation remains unavailable.

---

## 4. Deterministic Rule-Based Fallback Engine

`src/features/plan/api/ruleBasedPlan.ts` builds the standard plan from the AQI band, available forecast, and household profile. It uses the best window for outdoor errands when present and gives timing-neutral advice otherwise. It accounts for filtration, asthma, children, and elders as applicable, along with cleaner transit and reduced smoke. The fallback has its own action count and carries `planType: "standard plan"` and `isFallback: true`. It works without a Gemini API key once the required app assets are loaded.

## 5. Sample Input and Validated Output

### Sample Input Payload to `/api/plan`:
```json
{
  "city": "Delhi",
  "aqi": 312,
  "pm25": 135.3,
  "pm10": 275.0,
  "category": "Very Poor",
  "bestWindow": {
    "windowText": "2:00 PM – 4:00 PM",
    "averageAqi": 235,
    "category": "Poor"
  },
  "peak": {
    "hour": "8:00 PM",
    "aqi": 368
  },
  "household": {
    "adults": 2,
    "children": 2,
    "elders": 1,
    "hasAsthma": true,
    "hasPurifier": true
  }
}
```

### Sample Validated Response:
```json
{
  "items": [
    {
      "id": "action-1",
      "title": "Shift Outdoor Tasks to Afternoon",
      "detail": "Conduct essential errands strictly between 2:00 PM – 4:00 PM when winter inversion partially clears.",
      "impact": "Avoids extreme particulate peaks during morning and evening rush hours.",
      "category": "routine"
    },
    {
      "id": "action-2",
      "title": "Restrict Children & Elders Outdoors",
      "detail": "Keep children and grandparents indoors before 11:00 AM and after 6:00 PM.",
      "impact": "Protects developing and sensitive lung tissues from direct toxic exposure.",
      "category": "routine"
    },
    {
      "id": "action-3",
      "title": "Continuous HEPA Filtration",
      "detail": "Run your air purifier in the bedroom and main family space with windows sealed.",
      "impact": "Removes fine particles from indoor air.",
      "category": "indoor"
    },
    {
      "id": "action-4",
      "title": "Asthma Action Readiness",
      "detail": "Ensure rescue inhalers are kept at room temperature and accessible throughout the home.",
      "impact": "Prevents severe bronchospasms triggered by cold smog particulate infiltration.",
      "category": "indoor"
    },
    {
      "id": "action-5",
      "title": "Adopt Metro Transit for Commute",
      "detail": "Take the metro instead of driving a personal vehicle to lower personal and urban emissions.",
      "impact": "Reduces localized vehicular exhaust and roadside particle exposure.",
      "category": "low_emission"
    }
  ]
}
```
