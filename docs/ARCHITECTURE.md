# AiroG — System Architecture & Technical Specifications

> **Urban Air Quality Assistant for Indian Families**  
> Technical documentation of data flow, deterministic math, AI orchestration, and performance architecture.

---

## 1. High-Level Architectural Philosophy

AiroG is engineered around one foundational constraint:

> **Use GenAI for natural language habit synthesis; use deterministic TypeScript math for all calculations, classifications, and safety guarantees.**

Large language models can hallucinate numerical thresholds, invent medical percentages, or drift on regulatory scales. In public health contexts—such as extreme winter smog in North India—families make decisions that directly affect vulnerable members (children, asthmatics, elders). 

AiroG strictly separates concerns:
1. **Deterministic Core:** Regulatory CPCB sub-index math, diurnal minimum/peak detection, 0–100 exposure scores, and rule traces run entirely in pure TypeScript functions with zero AI involvement.
2. **AI Layer:** Google Gemini 3.5 Flash-Lite is used solely as a creative synthesis engine for localized, practical lifestyle habits and routines.
3. **Safety Gate:** All AI outputs pass through strict runtime Zod schemas. If any requirement fails, the engine instantly drops the AI output and substitutes a deterministic rule-based plan ("standard plan"). Unvalidated AI output is never rendered.

---

## 2. End-to-End System Data Flow

```
                                      [ User Interaction ]
                               (City Name + Household Demographics)
                                                │
                                                ▼
                                   ┌──────────────────────────┐
                                   │       Client Shell       │
                                   │ (React 18 + Strict TS)   │
                                   └────────────┬─────────────┘
                                                │
                     ┌──────────────────────────┴──────────────────────────┐
                     ▼                                                     ▼
      ┌─────────────────────────────┐                       ┌─────────────────────────────┐
      │   fetchAqiData(city)        │                       │   Household Form Storage    │
      │   (5-minute session cache)  │                       │   (localStorage: airog_v1)  │
      └──────────────┬──────────────┘                       └──────────────┬──────────────┘
                     │                                                     │
                     ▼                                                     │
      ┌─────────────────────────────┐                                      │
      │  /api/aqi (Vercel Function) │                                      │
      │  OpenWeather Geocode + AQI  │                                      │
      └──────────────┬──────────────┘                                      │
                     │ (Fallback if key/network fails)                     │
                     ├─────────────────────────► [ Curated Demo Data ]     │
                     ▼                           (10 Indian Metros)        │
      ┌─────────────────────────────┐                                      │
      │  Deterministic CPCB Math    │                                      │
      │  - Linear interpolation     │                                      │
      │  - Sub-index max selection  │                                      │
      │  - 2h best window detection │                                      │
      │  - Peak inversion hour      │                                      │
      └──────────────┬──────────────┘                                      │
                     │                                                     │
                     └──────────────────────────┬──────────────────────────┘
                                                │
                                                ▼
                                   ┌──────────────────────────┐
                                   │  /api/plan (Gemini 3.5)  │
                                   │  Strict JSON Generation  │
                                   └────────────┬─────────────┘
                                                │ (Timeout / Validation failure)
                                                ├─────────────────────────► [ Rule-Based Generator ]
                                                ▼                           ("standard plan")
                                   ┌──────────────────────────┐
                                   │   Zod Schema Validator   │
                                   │   (PlanResponseSchema)   │
                                   └────────────┬─────────────┘
                                                │
                                                ▼
                                   ┌──────────────────────────┐
                                   │ Deterministic Impact     │
                                   │  - 0–100 Exposure Score  │
                                   │  - High/Med/Low Badges   │
                                   │  - Plain-Word Traces     │
                                   └────────────┬─────────────┘
                                                │
                                                ▼
                                   ┌──────────────────────────┐
                                   │  Accessible Presentation │
                                   │  (AqiBadge, ImpactBar,   │
                                   │   PlanSection, Legend)   │
                                   └──────────────────────────┘
```

---

## 3. Regulatory CPCB NAQI Formulation

Most global weather APIs return air pollution as an abstracted 1–5 scale (derived from the US EPA standard). For Indian families, this scale is misleading: an EPA level "5" spans everything from Moderate smog to life-threatening Hazardous inversion.

AiroG implements the official **Central Pollution Control Board (CPCB) National Air Quality Index (NAQI)** standard using linear sub-index interpolation.

### A. Sub-Index Formula
For a given pollutant concentration $C_p$, the sub-index $I_p$ is calculated as:

$$I_p = \frac{I_{\text{hi}} - I_{\text{lo}}}{B_{\text{hi}} - B_{\text{lo}}} \times (C_p - B_{\text{lo}}) + I_{\text{lo}}$$

Where:
- $B_{\text{hi}}$: Breakpoint concentration greater than or equal to $C_p$
- $B_{\text{lo}}$: Breakpoint concentration less than or equal to $C_p$
- $I_{\text{hi}}$: AQI sub-index corresponding to $B_{\text{hi}}$
- $I_{\text{lo}}$: AQI sub-index corresponding to $B_{\text{lo}}$

### B. CPCB Breakpoints Used by AiroG

Fractional concentrations between bands are interpolated between adjacent endpoints. Concentrations above the final endpoint are capped at AQI 500.

| Category | AQI Range ($I_{\text{lo}} - I_{\text{hi}}$) | PM2.5 ($\mu\text{g/m}^3$) | PM10 ($\mu\text{g/m}^3$) | Hex Color | Theme Class |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Good** | 0 – 50 | 0.0 – 30.0 | 0.0 – 50.0 | `#00b050` | `bg-emerald-50 text-emerald-900` |
| **Satisfactory** | 51 – 100 | 31 – 60 | 51 – 100 | `#92d050` | `bg-lime-50 text-lime-950` |
| **Moderate** | 101 – 200 | 61 – 90 | 101 – 250 | `#eab308` | `bg-amber-50 text-amber-950` |
| **Poor** | 201 – 300 | 91 – 120 | 251 – 350 | `#ff9900` | `bg-orange-50 text-orange-950` |
| **Very Poor** | 301 – 400 | 121 – 250 | 351 – 430 | `#ff0000` | `bg-rose-50 text-rose-950` |
| **Severe** | 401 – 500 | 251 – 380 | 431 – 510 | `#c00000` | `bg-red-100 text-red-950` |

### C. Overall AQI Selection
Following CPCB guidelines, the overall AQI is governed by the maximum sub-index among primary particulate drivers:

$$\text{Overall AQI} = \max\Big(\text{SubIndex}(PM_{2.5}), \text{SubIndex}(PM_{10})\Big)$$

*Example (Delhi winter benchmark):*  
With $PM_{2.5} = 135.3\,\mu\text{g/m}^3$ and $PM_{10} = 275.0\,\mu\text{g/m}^3$:
- $PM_{2.5}$ falls in $[121, 250.0]$: $\text{SubIndex} = \frac{400 - 301}{250 - 121} \times (135.3 - 121) + 301 \approx 312$
- $PM_{10}$ falls in $[251, 350.0]$: $\text{SubIndex} = \frac{300 - 201}{350 - 251} \times (275.0 - 251) + 201 \approx 225$
- $\max(312, 225) = 312$ $\rightarrow$ **Very Poor** category.

---

## 4. Diurnal Windowing & Peak Detection Algorithm

Urban winter smog exhibits strong diurnal patterns driven by thermal inversions: surface cooling traps emissions during early morning and late evening, while mid-day solar heating causes mixing and temporary ventilation.

AiroG’s `findBestOutdoorWindow` utility analyzes the 24-hour forecast curve deterministically:
1. **Best Window Detection:**
   - Evaluates pairs of consecutive forecast entries.
   - Calculates the average AQI across each window.
   - Selects the slice with the minimum average AQI (typically early afternoon, e.g., *2:00 PM – 4:00 PM*).
2. **Peak Smog Hour:**
   - Scans the vector for the global maximum AQI point (typically late evening, e.g., *Around 8:00 PM*).
3. **Plan Anchoring:**
   - The Gemini prompt asks the model to use the identified window for outdoor activities. The local fallback uses the same forecast inputs.

---

## 5. Deterministic Exposure & Impact Model

To protect users from synthetic or misleading "percentage reductions," AiroG uses an idempotent, traceable scoring model.

### A. Daily Exposure Score ($0 \le S \le 100$)
The daily exposure score represents the net atmospheric and demographic exposure burden for the household:

$$S = \text{clamp}(B_{\text{env}} + V - \min(M, 35), 5, 100)$$

1. **Environmental base:** Clamp AQI to 0–500, scale it to 0–60, and round.
2. **Vulnerability:** Add 4 for adults present, 8 for children present, 8 for elders present, and 14 for asthma.
3. **Mitigation:** Add 12 credits for a purifier, 4 per High impact action, and 2 per Medium impact action. Low and Comfort contribute zero.

*Property:* **Strict Idempotency** — $S(a, h, p) = S(a, h, p)$. Repeating calculation with identical state produces identical output.

### B. Qualitative Impact Badges & Rule Traces
Each action item is categorized into one of four deterministic tiers:
- **High:** Critical physical barrier to fine particulates (HEPA purifiers in Very Poor air, shifting routines from peak smog to best window).
- **Medium:** Secondary particle reduction (wet mopping, sealing drafty doors, transit shift).
- **Low:** A supported tier with zero mitigation points.
- **Comfort:** Non-exposure wellness advice. Formatted honestly as `"Comfort, not exposure."`

---

## 6. Bundle Optimization & Code Splitting Architecture

`npm run build` type-checks the client and API, runs Vite, and enforces the **183,500-byte** raw JS entry limit with [scripts/check-bundle.mjs](../scripts/check-bundle.mjs). The build retains runtime Zod validation in a deferred chunk.

```
[ initial page load ]
   ├── index-*.js (179.44 kB / 57.20 kB gzip)
   │     ├── React 18 & ReactDOM
   │     ├── AqiHeroCard, CitySearchBar, AqiStatusBanner, Header, Footer
   │     ├── ErrorBoundary & useAirQualityDashboard
   │     └── CPCB NAQI math & window detection
   │
[ deferred code-split chunks ]
   ├── HouseholdForm-*.js (3.73 kB / 1.40 kB gzip)
   │     └── React.lazy loaded household demographic form
   │
   ├── PlanSection-*.js (14.86 kB / 4.54 kB gzip)
   │     └── React.lazy loaded below-the-fold plan UI
   │
   ├── AqiLegend-*.js (2.27 kB / 0.93 kB gzip)
   │     └── React.lazy loaded CPCB scale reference table
   │
   ├── plan-*.js (84.60 kB / 24.93 kB gzip)
         ├── Zod runtime library
         └── Plan fetching, validation, and caching
   ├── ruleBasedPlan-*.js (3.89 kB / 1.81 kB gzip)
   ├── demo-*.js (4.67 kB / 1.20 kB gzip)
   └── impact-*.js (10.20 kB / 3.90 kB gzip)
```

### Key Invariants:
1. **Dynamic Import for Plan Engine:** `src/features/plan/api/plan.ts` is only fetched when the client initiates plan generation (`await import('@/features/plan/api/plan')`). This isolates `zod` entirely from the critical rendering path.
2. **Modular Architecture:** `src/app/App.tsx` is kept under 120 lines, delegating domain logic to `useAirQualityDashboard.ts`, visual modules (`AqiHeroCard`, `CitySearchBar`, `AqiStatusBanner`), and `useTheme.ts`.
3. **No Barrel Leakage:** `src/features/plan/` purposefully omits a top-level `index.ts` to prevent bundler tree-shaking failures from pulling heavy validation dependencies into `main`.
4. **Session Cache:** `fetchAqiData` maintains an in-memory 5-minute cache with city-key normalization, eliminating redundant API round-trips.

---

## 7. Security & Privacy Guarantees

1. **Hardened CORS Without Wildcards:** API endpoints (`api/aqi.ts`, `api/suggest.ts`, `api/plan.ts`) implement strict origin allowlisting (`https://airog.vercel.app`, exact preview deployment origin `https://${process.env.VERCEL_URL}`, and `localhost:5173`/`localhost:3000` in development) with `Vary: Origin`, preventing wildcard reflection.
2. **Zero Secret Leakage:** Neither `GEMINI_API_KEY` nor `OPENWEATHER_API_KEY` is ever bundled in client code. All external requests route through serverless edge functions (`api/aqi.ts`, `api/plan.ts`).
3. **Input Sanitization:** User city inputs are sanitized against regex `/[^\w\s,.-]/gi` and clamped to 60 characters. Household demographics are bounded between 0 and 20.
4. **Local Storage Privacy:** Household demographic counts and toggles are persisted on the user’s device under `localStorage['airog_v1']`. Household settings are also sent to the plan endpoint and included in the Gemini prompt when generating a plan.


## 8. Module Boundaries & Verification

- `shared/cpcbAqi.ts` supplies breakpoint interpolation to both the browser and API. `shared/suggestion.ts` defines suggestion and coordinate types used at both ends.
- `api/_aqiProvider.ts` validates and maps OpenWeather payloads. `api/_geminiPlan.ts` handles Gemini requests and transient retries, while `api/_planValidation.ts` validates inputs and provider output.
- `src/app/hooks/dashboardRequests.ts` coordinates independent city and plan requests, cancellation, and household updates. `src/features/aqi/hooks/useCitySuggestions.ts` debounces autocomplete requests and invalidates dismissed results.
- `src/features/plan/api/ruleBasedPlan.ts` loads on plan fallback. `src/features/plan/utils/impactRules.ts` matches actions and provides rule explanations used by impact scoring.

Vitest reports **135 passing tests across 14 files**. See the [per-file breakdown](../README.md#8-test-suite-summary).
