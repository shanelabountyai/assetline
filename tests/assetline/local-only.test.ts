import { describe, expect, it } from 'vitest';
import { assertLocalDatabase } from '../../scripts/assetline/local-only';

// Review fix (D-065): seed:assetline refuses any database that is not on this machine, not only the three cloud hosts
// the template's INV-18 guard names. Pure; needs no database.

const env = (url: string, extra: Record<string, string> = {}) => ({ DATABASE_URL: url, ...extra });

describe('seed:assetline local-only guard', () => {
  it.each([
    'postgresql://postgres:postgres@localhost:5432/assetline_test?connection_limit=10',
    'postgres://u:p@127.0.0.1/x',
    'postgres://u:p@[::1]:5432/x',
    'postgresql://u@/x?host=/var/run/postgresql',
  ])('accepts %s', (url) => {
    expect(() => assertLocalDatabase(env(url))).not.toThrow();
  });

  it.each([
    'postgres://user@db.internal:5432/x',
    'postgres://u@10.1.2.3/x',
    'postgres://u@0.0.0.0/x',
    'postgres://u@localhost.example.com/x',
    'postgres://u@127.0.0.1.nip.io/x',
    'postgres:///x',
    'postgres://u@x.postgres.database.azure.com/x',
    'postgres://u@ep-x.neon.tech/x',
    'postgres://u@db.abc.supabase.co/x',
    'postgresql://u@/x?host=relative/dir',
    'not a url',
    '',
  ])('refuses %s', (url) => {
    expect(() => assertLocalDatabase(env(url))).toThrow(/Refusing a non-local database/);
  });

  it('checks DATABASE_URL_SYSTEM and DIRECT_URL too', () => {
    const local = 'postgres://u@localhost/x';
    expect(() => assertLocalDatabase({ DATABASE_URL: local, DATABASE_URL_SYSTEM: 'postgres://u@db.internal/x' })).toThrow(/DATABASE_URL_SYSTEM/);
    expect(() => assertLocalDatabase({ DATABASE_URL: local, DIRECT_URL: 'postgres://u@db.internal/x' })).toThrow(/DIRECT_URL/);
  });

  it('VERCEL_ENV does not switch it off; only ALLOW_CLOUD_DB=1 does', () => {
    const remote = 'postgres://u@db.internal/x';
    expect(() => assertLocalDatabase(env(remote, { VERCEL_ENV: 'production' }))).toThrow(/Refusing a non-local database/);
    expect(() => assertLocalDatabase(env(remote, { ALLOW_CLOUD_DB: 'true' }))).toThrow(/Refusing a non-local database/);
    expect(() => assertLocalDatabase(env(remote, { ALLOW_CLOUD_DB: '1' }))).not.toThrow();
  });
});
