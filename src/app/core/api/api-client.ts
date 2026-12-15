import { Injectable } from '@angular/core';
import { API_BASE } from './api-base';
import { Endpoint } from './endpoints';
import { Envelope, HttpError, messageOf, unwrap } from './envelope';

export { ApiError, HttpError } from './envelope';

async function errorMessage(res: Response): Promise<string | null> {
  try {
    const text = await res.text();
    return text ? messageOf(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

const TIMEOUT = 9500;

type Fetch = typeof fetch;
const browserFetch: Fetch = (input, init) => fetch(input, init);

export interface GetOptions {
  signal?: AbortSignal;
  timeout?: number;
  onMeta?: (m: { age: number; at: number }) => void;
  onMessage?: (m: string) => void;
}

function either(a: AbortSignal, b: AbortSignal): AbortSignal {
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([a, b]);
  const ctl = new AbortController(),
    stop = (s: AbortSignal) => ctl.abort(s.reason);
  if (a.aborted) stop(a);
  else if (b.aborted) stop(b);
  else {
    a.addEventListener('abort', () => stop(a), { once: true });
    b.addEventListener('abort', () => stop(b), { once: true });
  }
  return ctl.signal;
}

@Injectable({ providedIn: 'root', useFactory: () => new ApiClient(API_BASE) })
export class ApiClient {
  constructor(
    private readonly base: string,
    private readonly fetcher: Fetch = browserFetch,
  ) {}

  async get<T>(route: Endpoint<T>, opts: GetOptions = {}): Promise<T> {
    const timeout = AbortSignal.timeout(opts.timeout ?? TIMEOUT),
      signal = opts.signal ? either(opts.signal, timeout) : timeout;
    const post = route.body !== undefined;
    const res = await this.fetcher((route.base ?? this.base) + '/' + route.path, {
      signal,
      ...(post ? { method: 'POST', body: JSON.stringify(route.body) } : {}),
      headers: {
        Accept: 'application/json',
        ...(post ? { 'Content-Type': 'application/json' } : {}),
        ...route.headers,
      },
      ...(route.fresh ? { cache: 'no-store' as const } : {}),
    });
    if (opts.onMeta) {
      const age = Number.parseInt(res.headers?.get('Age') ?? '', 10);
      opts.onMeta({ age: age > 0 ? age : 0, at: performance.now() });
    }
    if (!res.ok)
      throw new HttpError(
        route.bare ? (route.path.split('/')[0] ?? '') : route.path,
        res.status,
        await errorMessage(res),
        res.headers?.get('X-Trace-Id') ?? null,
      );
    const body: unknown = await res.json();
    if (route.bare) return body as T;
    const env = body as Envelope<T>,
      value = unwrap(route.path, env, route.list ? 'l' : 'i');
    opts.onMessage?.(env.resp?.m ?? '');
    return value;
  }
}
