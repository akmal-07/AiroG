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
import { parsePlanRequest } from './_planValidation.js';
import { AI_PLAN_SIZE, PLAN_CATEGORIES } from '../shared/aiPlan.js';
import { forecastAvailability } from '../shared/forecastAvailability.js';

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

  const mediaType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    sendError(res, 415, 'Content-Type must be application/json.');
    return;
  }

  const disconnect = new AbortController();
  const onClose = () => disconnect.abort();
  res.once('close', onClose);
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

    const forecast = forecastAvailability(bestWindow.windowText, peak.hour);
    const outdoorInstruction = forecast.window
      ? 'Schedule outdoor activity only during ' + bestWindow.windowText + ' IST and name the window in the detail.'
      : 'No outdoor window is available. Avoid assigning specific hours to outdoor activity.';

    const prompt = `You are AiroG, a specialized urban air quality advisor helping an Indian family navigate winter smog.
Generate a tailored daily action plan for:
- City: ${sanitizedCity}
- AQI: ${aqi} (CPCB Category: ${cleanCategory})
- PM2.5: ${pm25 ?? 'N/A'} µg/m³, PM10: ${pm10 ?? 'N/A'} µg/m³
- Best Outdoor Window: ${forecast.window ? bestWindow.windowText + " IST (Avg AQI: " + bestWindow.averageAqi + ")" : "Unavailable"}
- Peak Smog Hour: ${forecast.peak ? peak.hour + " IST (Peak AQI: " + peak.aqi + ")" : "Unavailable"}
- Household: ${household.adults} adult(s), ${household.children} child(ren), ${household.elders} elder(s)
- Asthma/Respiratory Sensitivity: ${household.hasAsthma ? 'YES' : 'NO'}
- HEPA Air Purifier: ${household.hasPurifier ? 'YES' : 'NO'}

REQUIREMENTS:
1. Provide exactly ${AI_PLAN_SIZE} concise, high-impact actions distributed across these 3 categories:
   - "routine" (daily habits, window schedule, shifting errands to cleanest hours)
   - "indoor" (air purifier usage, clean sanctuary, damp mopping, cooking ventilation)
   - "low_emission" (low-emission commute, avoiding open burning, reducing domestic emissions)
   With crisp 3-6 word titles and 1-2 short, actionable sentences per detail (no fluff).
2. CRITICAL: ${outdoorInstruction}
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
      "category": "routine" | "indoor" | "low_emission"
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

    const result = await fetchGeminiPlan(geminiUrl, payload, disconnect.signal);
    if (disconnect.signal.aborted) return;
    if (result.value) {
      sendJson(res, 200, result.value);
    } else {
      sendError(res, result.status, result.message);
    }
  } catch (error) {
    if (disconnect.signal.aborted) return;
    if (error instanceof JsonBodyError) {
      sendError(res, error.status, error.message);
    } else {
      sendError(res, 500, 'Internal Server Error');
    }
  } finally {
    res.off('close', onClose);
  }
}
