import {
  type ApiRequest,
  type ApiResponse,
  ensureMethod,
  sendJson,
  sendError,
  getEnv,
  readJsonBody,
  JsonBodyError,
} from './_utils.js';
import { fetchGeminiPlan } from './_geminiPlan.js';
import { parsePlanRequest, PLAN_CATEGORIES } from './_planValidation.js';

export const PLAN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          detail: { type: 'STRING' },
          impact: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: PLAN_CATEGORIES,
          },
        },
        required: ['title', 'detail', 'impact', 'category'],
      },
    },
  },
  required: ['items'],
} as const;

/**
 * Serverless API handler: /api/plan
 * Generates personalized daily action plan using Google Gemini 3.5 Flash-Lite with minimal thinking level.
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!ensureMethod(req, res, ['POST'])) {
    return;
  }

  try {
    const request = parsePlanRequest(await readJsonBody(req));
    if (!request.value) {
      sendError(res, 400, request.error);
      return;
    }
    const { sanitizedCity, aqi, pm25, pm10, cleanCategory, bestWindow, peak, household } = request.value;

    const apiKey = getEnv('GEMINI_API_KEY');
    if (!apiKey) {
      sendError(res, 500, 'Gemini API key is not configured on the server.');
      return;
    }

    const prompt = `You are AiroG, a specialized urban air quality advisor helping an Indian family navigate winter smog.
Generate a tailored daily action plan for:
- City: ${sanitizedCity}
- AQI: ${aqi} (CPCB Category: ${cleanCategory})
- PM2.5: ${pm25 ?? 'N/A'} µg/m³, PM10: ${pm10 ?? 'N/A'} µg/m³
- Best Outdoor Window: ${bestWindow.windowText} (Avg AQI: ${bestWindow.averageAqi})
- Peak Smog Hour: ${peak.hour} (Peak AQI: ${peak.aqi})
- Household: ${household.adults} adult(s), ${household.children} child(ren), ${household.elders} elder(s)
- Asthma/Respiratory Sensitivity: ${household.hasAsthma ? 'YES' : 'NO'}
- HEPA Air Purifier: ${household.hasPurifier ? 'YES' : 'NO'}

REQUIREMENTS:
1. Provide exactly 5 concise, high-impact actions distributed across these 3 categories:
   - "routines" (daily habits, window schedule, shifting errands to cleanest hours)
   - "indoor hacks" (air purifier usage, clean sanctuary, damp mopping, cooking ventilation)
   - "greener alternatives" (low-emission commute, avoiding open burning, reducing domestic emissions)
   With crisp 3-6 word titles and 1-2 short, actionable sentences per detail (no fluff).
2. CRITICAL: Any outdoor activity (errands, walking, commuting) MUST be scheduled strictly inside the best window: "${bestWindow.windowText}" and the detail MUST explicitly name this window.
3. Protect vulnerable family members (${household.children > 0 ? 'children, ' : ''}${household.elders > 0 ? 'elders, ' : ''}${household.hasAsthma ? 'asthma sufferers' : ''}) by restricting morning/evening outdoor exposure.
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
      "category": "routines" | "indoor hacks" | "greener alternatives"
    }
  ]
}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const payload = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: PLAN_RESPONSE_SCHEMA,
        thinkingConfig: {
          thinkingLevel: 'minimal',
        },
        maxOutputTokens: 1024,
      },
    });

    const result = await fetchGeminiPlan(geminiUrl, payload);
    if (result.value) {
      sendJson(res, 200, result.value);
    } else {
      sendError(res, result.status, result.message);
    }
  } catch (error) {
    if (error instanceof JsonBodyError) {
      sendError(res, error.status, error.message);
    } else {
      sendError(res, 500, 'Internal Server Error');
    }
  }
}
