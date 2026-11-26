import { EventEmitter } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import { readJsonBody, type ApiRequest } from '../_utils.js';
import plan from '../plan.js';
import aqi from '../aqi.js';
import { createMockRequest, createMockResponse } from './mockHttp.js';

const request = (chunks: (string | Buffer)[]) => {
  const req = Object.assign(new EventEmitter(), { method: 'POST', url: '/api/plan', headers: {} });
  queueMicrotask(() => {
    for (const chunk of chunks) req.emit('data', chunk);
    req.emit('end');
  });
  return req as unknown as ApiRequest;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('counts UTF-8 bytes and decodes a character split over two buffers', async () => {
  const bytes = Buffer.from('"µ"');
  await expect(readJsonBody(request([bytes.subarray(0, 2), bytes.subarray(2)]), 4)).resolves.toBe('µ');
  await expect(readJsonBody(request(['"µ"']), 3)).rejects.toMatchObject({ status: 413 });
});

it.each([
  ['malformed JSON', '{', 400, 'Malformed JSON request body.'],
  ['oversized UTF-8', '"' + 'µ'.repeat(500_000) + '"', 413, 'Request payload too large.'],
] as const)('returns the safe status for %s', async (_label, body, status, message) => {
  const { res, getResult } = createMockResponse();
  await plan(request([body]), res);
  expect(getResult().statusCode).toBe(status);
  expect(getResult().json()).toEqual({ error: message });
});

const planBody = {
  city: 'Delhi', aqi: 80, category: 'Satisfactory',
  bestWindow: { windowText: '2 pm', averageAqi: 70 }, peak: { hour: '6 pm', aqi: 100 },
  household: { adults: 1, children: 0, elders: 0, hasAsthma: false, hasPurifier: false },
};
const planRequest = () => createMockRequest({ method: 'POST', body: planBody });
const aqiRequest = () => createMockRequest({ url: '/api/aqi?city=Delhi&lat=28&lon=77' });

it.each([{}, { items: [] }, { items: [null] }])('rejects invalid provider plan %j with 502', async (body) => {
  vi.stubEnv('GEMINI_API_KEY', 'test');
  const fetchMock = vi.fn(async () => Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }],
  }));
  vi.stubGlobal('fetch', fetchMock);
  const { res, getResult } = createMockResponse();
  await plan(planRequest(), res);
  expect(getResult().statusCode).toBe(502);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it.each([{ list: [] }, { list: [null] }, {}])('rejects malformed or empty pollution data %j', async (body) => {
  vi.stubEnv('OPENWEATHER_API_KEY', 'test');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  const { res, getResult } = createMockResponse();
  await aqi(aqiRequest(), res);
  expect(getResult().statusCode).toBe(502);
});

it.each([
  [plan, planRequest, 'GEMINI_API_KEY'],
  [aqi, aqiRequest, 'OPENWEATHER_API_KEY'],
] as const)('redacts unexpected exceptions in %s', async (handler, makeRequest, key) => {
  vi.stubEnv(key, 'test');
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('private upstream details'); }));
  const { res, getResult } = createMockResponse();
  await handler(makeRequest(), res);
  expect(getResult().statusCode).toBe(500);
  expect(getResult().json()).toEqual({ error: 'Internal Server Error' });
});
