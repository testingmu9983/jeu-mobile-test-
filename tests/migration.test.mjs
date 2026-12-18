import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('migration PostgreSQL, accès et cycle du salon', async () => {
  const db = new PGlite();
  const a = '00000000-0000-4000-8000-000000000001';
  const b = '00000000-0000-4000-8000-000000000002';
  const c = '00000000-0000-4000-8000-000000000003';
  const uneValeur = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
  const session = async id => { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]); };
  try {
    // Reproduit les éléments Auth nécessaires au test dans PostgreSQL embarqué.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, public to authenticated, anon;
    `);
    await db.query('insert into auth.users values ($1), ($2), ($3)', [a, b, c]);
    await db.exec(await readFile(new URL('../supabase/migrations/202612180001_salles.sql', import.meta.url), 'utf8'));
    await db.exec('set role authenticated');
    await session(a);
    const id = await uneValeur("select public.create_lobby('Alice', 1)");
    const code = await uneValeur('select code from public.lobbies where id = $1', [id]);
    await assert.rejects(() => db.query('update public.lobbies set status = \'ready\' where id = $1', [id]));
    await session(c);
    assert.equal(Number(await uneValeur('select count(*) from public.lobbies')), 0);
    await assert.rejects(() => db.query('select public.lock_lobby($1)', [id]));
    await session(b);
    assert.equal(await uneValeur("select public.join_lobby($1, 'Bob')", [code]), id);
    await assert.rejects(() => db.query('select public.switch_lobby_team($1)', [id]));
    await assert.rejects(() => db.query('select public.lock_lobby($1)', [id]));
    await db.query('select public.set_lobby_ready($1, true)', [id]);
    await session(c);
    await assert.rejects(() => db.query("select public.join_lobby($1, 'Chloé')", [code]));
    await assert.rejects(() => db.query('select public.set_lobby_ready($1, true)', [id]));
    await session(a);
    await db.query('select public.set_lobby_ready($1, true)', [id]);
    await db.query('select public.lock_lobby($1)', [id]);
    assert.equal(await uneValeur('select status from public.lobbies where id = $1', [id]), 'ready');
    await db.query('select public.leave_lobby($1)', [id]);
    await session(b);
    assert.equal(await uneValeur('select host_id from public.lobbies where id = $1', [id]), b);
    assert.equal(await uneValeur('select status from public.lobbies where id = $1', [id]), 'waiting');
    await db.query('select public.leave_lobby($1)', [id]);
    assert.equal(Number(await uneValeur('select count(*) from public.lobbies')), 0);
  } finally { await db.close(); }
});
