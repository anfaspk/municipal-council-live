export interface Envelope<T> {
  i?: T | null;
  l?: T | null;
  resp?: { s?: number; m?: string };
}

export class ApiError extends Error {
  readonly status = 200;
  readonly traceId = null;
  constructor(
    readonly path: string,
    reason: string,
    readonly serverMessage: string | null = null,
  ) {
    super(path + ': ' + reason);
    this.name = 'ApiError';
  }
}

export class HttpError extends Error {
  constructor(
    label: string,
    readonly status: number,
    readonly serverMessage: string | null,
    readonly traceId: string | null,
  ) {
    super(label + ': HTTP ' + status);
    this.name = 'HttpError';
  }
}

export function messageOf(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as { resp?: { m?: unknown }; m?: unknown; title?: unknown };
  for (const v of [b.resp?.m, b.m, b.title]) if (typeof v === 'string' && v !== '') return v;
  return null;
}

export function unwrap<T>(
  path: string,
  body: Envelope<T> | null | undefined,
  key: 'i' | 'l' = 'i',
): T {
  const v = body?.[key];
  if (
    body?.resp?.s !== 1 ||
    v == null ||
    typeof v !== 'object' ||
    (key === 'l' && !Array.isArray(v))
  )
    throw new ApiError(path, body?.resp?.m || 'failure answer', body?.resp?.m || null);
  return v;
}
