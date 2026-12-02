/**
 * The internal route of a path, or null when the path is not an internal screen url
 * (every internal screen is below https://<internal result host>/internal):
 *   /internal, /internal/                -> ''
 *   /internal/<name>, /internal/<name>/  -> '<name>' (lower case; letters, digits and -)
 *   anything else (/internal/a/b, /internalx, /internal/x.html, /internal//) -> null
 * Matched case-insensitively, like the accept path (domain/conflict/accept-path.ts). The application runs at the
 * site root (<base href="/">) on every server.
 */
export const internalRoute = (pathname: string): string | null => {
  const m = /^\/internal(?:\/([a-z0-9][a-z0-9-]*))?\/?$/i.exec(pathname);
  return m ? (m[1] ?? '').toLowerCase() : null;
};
