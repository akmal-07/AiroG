import { EventEmitter } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import { readJsonBody, type ApiRequest } from '../_utils.js';
import plan from '../plan.js';
import aqi from '../aqi.js';
import { createMockRequest, createMockResponse } from './mockHttp.js';

const request = (chunks: (string | Buffer)[]) => {
  const req = Object.assign(new EventEmitter(), { method: 'POST', url: '/api/plan', headers: { 'content-type': 'application/json' } });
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
  bestWindow: { windowText: '2:00 PM', averageAqi: 70 }, peak: { hour: '6:00 PM', aqi: 100 },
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


it.each([
  { household: { ...planBody.household, children: 21 } },
  { household: { ...planBody.household, adults: 1.5 } },
  { aqi: -1 },
  { aqi: 501 },
  { category: 'Good' },
  { peak: { ...planBody.peak, aqi: 501 } },
  { bestWindow: { ...planBody.bestWindow, windowText: '12:00 PM ' + 'x'.repeat(50) } },
])('rejects an out-of-contract plan request %j before fetching', async (override) => {
  vi.stubEnv('GEMINI_API_KEY', 'test');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const req = createMockRequest({ method: 'POST', body: { ...planBody, ...override } });
  const { res, getResult } = createMockResponse();
  await plan(req, res);
  expect(getResult().statusCode).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('rejects non-JSON content types before attaching body listeners', async () => {
  const req = createMockRequest({
    method: 'POST', headers: { 'content-type': 'text/plain' }, body: planBody,
  });
  const listen = vi.spyOn(req, 'on');
  const { res, getResult } = createMockResponse();
  await plan(req, res);
  expect(getResult().statusCode).toBe(415);
  expect(listen).not.toHaveBeenCalledWith('data', expect.any(Function));
});

it.each(['&lat=28', '&lon=77', '&lat=91&lon=77', '&lat=28&lon=181', '&lat=&lon=77'])(
  'rejects explicitly invalid coordinates %s without calling a provider',
  async (query) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { res, getResult } = createMockResponse();
    await aqi(createMockRequest({ url: '/api/aqi?city=Delhi' + query }), res);
    expect(getResult().statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

it.each(['empty', 'timeout', 'bad-data', 'error-status'])(
  'preserves a live reading during a forecast %s',
  async (failure) => {
    vi.stubEnv('OPENWEATHER_API_KEY', 'test');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!url.includes('/forecast?')) {
        return Response.json({ list: [{ dt: 1700000000, components: { pm2_5: 135.3, pm10: 275 } }] });
      }
      if (failure === 'timeout') throw new DOMException('Timed out', 'TimeoutError');
      if (failure === 'bad-data') return Response.json({ list: [null] });
      if (failure === 'error-status') return Response.json({}, { status: 502 });
      return Response.json({ list: [] });
    }));
    const { res, getResult } = createMockResponse();
    await aqi(aqiRequest(), res);
    expect(getResult().statusCode).toBe(200);
    expect(getResult().headers['cache-control']).toBe('no-store');
    expect(getResult().json()).toMatchObject({ city: 'Delhi', aqi: 312, forecast: [] });
  },
);
