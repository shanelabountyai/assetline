// seed:assetline writes demo rows, so it runs only against a database on this machine (review fix D-065). The template's
// guard (src/core/db/local-guard.ts, INV-18, template-owned) refuses only three named cloud hosts and is switched off by any
// VERCEL_ENV; this allowlist is stricter and is assetline's own. Dependency-free and pure: the environment is an argument.

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const KEYS = ['DATABASE_URL', 'DIRECT_URL', 'DATABASE_URL_SYSTEM'] as const;

/** True when the connection string names loopback, or a Unix socket by an absolute `host=` path. */
export function isLocalDatabaseUrl(raw: string): boolean {
  // `postgresql://user@/db?host=/socket` is valid for libpq but not for WHATWG URL; drop the user part before parsing.
  const url = raw.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^@/?#]*@\//i, '$1/');
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') return false;
  if (u.hostname === '') return (u.searchParams.get('host') ?? '').startsWith('/');
  return LOOPBACK.has(u.hostname.toLowerCase());
}

/**
 * Throws unless every database URL set in `env` is local. `DATABASE_URL` must be set. Only `ALLOW_CLOUD_DB=1` (the
 * template's deliberate opt-in name) lets it through; `VERCEL_ENV` does not.
 */
export function assertLocalDatabase(env: Record<string, string | undefined> = process.env): void {
  if (env.ALLOW_CLOUD_DB === '1') return;
  for (const key of KEYS) {
    const v = env[key];
    if (key !== 'DATABASE_URL' && !v) continue;
    if (!v || !isLocalDatabaseUrl(v)) {
      throw new Error(
        `Refusing a non-local database (${key}): seed:assetline writes demo rows only to localhost, 127.0.0.1, [::1] or a Unix socket. Set ALLOW_CLOUD_DB=1 to reach another one deliberately (D-065).`,
      );
    }
  }
}
