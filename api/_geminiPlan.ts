import { setTimeout as delay } from 'node:timers/promises';
import { fetchWithTimeout } from './_utils.js';
import { parseGeminiPlan } from './_planValidation.js';

const TIMEOUT_PER_ATTEMPT_MS = 14_000;
const RETRY_DELAY_MS = 400;

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

async function attemptPlan(url: string, body: string, disconnect: AbortSignal) {
  disconnect.throwIfAborted();
  let response: Response;
  try {
    response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.any([disconnect, AbortSignal.timeout(TIMEOUT_PER_ATTEMPT_MS)]),
    });
  } catch (error) {
    disconnect.throwIfAborted();
    if (isTimeout(error)) {
      return { status: 504, message: 'AI provider response timed out.', retry: true } as const;
    }
    if (error instanceof TypeError) {
      return { status: 502, message: 'Failed to communicate with AI provider.', retry: true } as const;
    }
    throw error;
  }

  if (!response.ok) {
    const retry = response.status === 408 || response.status === 429 || response.status >= 500;
    const message = retry
      ? 'Failed to communicate with AI provider.'
      : 'AI provider rejected request with HTTP ' + response.status + '.';
    return { status: 502, message, retry } as const;
  }

  let raw: unknown;
  try {
    raw = await response.json();
  } catch (error) {
    disconnect.throwIfAborted();
    if (isTimeout(error)) {
      return { status: 504, message: 'AI provider response timed out.', retry: true } as const;
    }
    return { status: 502, message: 'Invalid response returned by AI provider.', retry: false } as const;
  }

  const parsed = parseGeminiPlan(raw);
  if (parsed.value) return { value: parsed.value } as const;
  return { status: 502, message: parsed.error, retry: false } as const;
}

export async function fetchGeminiPlan(url: string, body: string, disconnect: AbortSignal) {
  const first = await attemptPlan(url, body, disconnect);
  if (!first.retry) return first;
  await delay(RETRY_DELAY_MS, undefined, { signal: disconnect });
  return attemptPlan(url, body, disconnect);
}
