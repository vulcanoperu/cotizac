/**
 * Base de datos PostgreSQL en memoria (PGlite) con lo mínimo de Supabase para
 * probar las migraciones reales: roles anon/authenticated, `auth.users`,
 * `auth.uid()`, `storage.buckets/objects` y los privilegios por defecto que
 * Supabase concede en `public` (así se verifica que la migración los revoca).
 *
 * No reemplaza las pruebas contra un proyecto Supabase real, pero permite
 * verificar RLS, privilegios, RPC y cálculos en cada `npm test`.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations')

const SUPABASE_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role supabase_auth_admin nologin;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;

create schema storage;
grant usage on schema storage to anon, authenticated;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid default auth.uid(),
  created_at timestamptz default now()
);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
grant execute on function storage.foldername(text) to anon, authenticated;
`

export interface TestDb {
  pg: PGlite
  /** Crea una invitación (como administrador) y registra al usuario. Devuelve su id y empresa. */
  signUp(email: string, fullName?: string): Promise<{ userId: string; companyId: string }>
  /** Ejecuta `fn` con la sesión de `userId` (rol authenticated) o como anónimo (`null`). */
  as<T>(userId: string | null, fn: () => Promise<T>): Promise<T>
  /** Consulta como superusuario (administrador de la base). */
  admin<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
  /** Aplica las migraciones pendientes (si se creó con `until`). */
  migrateRest(): Promise<void>
}

/**
 * Base de pruebas con las migraciones aplicadas. Con `until`, solo las anteriores
 * a ese archivo: sirve para probar cómo una migración convierte datos existentes.
 */
export async function createTestDb(opts: { until?: string } = {}): Promise<TestDb> {
  const pg = new PGlite()
  await pg.exec(SUPABASE_STUB)
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
  const cut = opts.until ? files.findIndex((f) => f.startsWith(opts.until!)) : -1
  const first = cut >= 0 ? files.slice(0, cut) : files
  const rest = cut >= 0 ? files.slice(cut) : []
  for (const file of first) {
    await pg.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  }
  const migrateRest = async () => {
    for (const file of rest.splice(0)) await pg.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  }

  const admin = async <T,>(sql: string, params: unknown[] = []) => (await pg.query<T>(sql, params)).rows

  const as = async <T,>(userId: string | null, fn: () => Promise<T>): Promise<T> => {
    await pg.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ''])
    await pg.exec(`set role ${userId ? 'authenticated' : 'anon'}`)
    try {
      return await fn()
    } finally {
      await pg.exec('reset role')
      await pg.query(`select set_config('request.jwt.claim.sub', '', false)`)
    }
  }

  const signUp = async (email: string, fullName = '') => {
    await admin(`insert into public.invitations (email) values ($1)`, [email])
    const [user] = await admin<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [
      email,
      { full_name: fullName },
    ])
    const [member] = await admin<{ company_id: string }>(`select company_id from public.company_members where user_id = $1`, [user!.id])
    return { userId: user!.id, companyId: member!.company_id }
  }

  return { pg, signUp, as, admin, migrateRest }
}

/** Mensaje de error de PostgreSQL de una promesa que debe fallar. */
export async function pgError(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    return (e as Error).message
  }
  throw new Error('Se esperaba un error y la operación se completó.')
}
