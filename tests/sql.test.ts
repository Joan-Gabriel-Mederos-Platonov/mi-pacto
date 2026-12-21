import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
test('SQL, RLS entre cuentas y cierre idempotente', async () => {
  const pg = new PGlite()
  const a = '11111111-1111-4111-8111-111111111111',
    b = '22222222-2222-4222-8222-222222222222'
  await pg.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 grant usage on schema auth to authenticated;`)
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8'))
  await pg.exec(`set role authenticated; set app.uid='${a}';select open_pact('UTC');
 insert into habits(user_id,id,name,icon,color,target,minimum,weight,started) values('${a}','${a}','A','book','sage',2,1,1,date_trunc('week',now())::date-7);
 insert into marks values('${a}','${a}_'||to_char(current_date,'YYYY-MM-DD'),'${a}',current_date);
 set app.uid='${b}';select open_pact('Asia/Tokyo');`)
  assert.equal((await pg.query('select * from habits')).rows.length, 0)
  await assert.rejects(
    pg.exec(`insert into awards values('${a}','x','test',current_date)`),
    /row-level security/,
  )
  await assert.rejects(
    pg.exec(
      `insert into marks values('${b}','${a}_'||to_char(current_date,'YYYY-MM-DD'),'${a}',current_date)`,
    ),
  )
  await pg.exec(
    `reset role; update profiles set since=since-7 where user_id='${a}'; set role authenticated; set app.uid='${a}';update habits set target=3; select open_pact('UTC');`,
  )
  const r = await pg.query<{ w: { habits: { target: number }[] }[] }>(
    "select open_pact('UTC')->'weeks' w",
  )
  assert.equal(r.rows[0].w.length, 1)
  assert.equal(r.rows[0].w[0].habits[0].target, 2)
  await pg.exec("update profiles set zone='Europe/Madrid',points=true")
  await assert.rejects(pg.exec("update profiles set zone='Oops/Invalid'"))
  await assert.rejects(pg.exec('delete from weeks'), /permission denied/)
  await pg.exec('set role anon')
  await assert.rejects(pg.exec("select open_pact('UTC')"), /permission denied/)
  await assert.rejects(pg.exec('select * from profiles'), /permission denied/)
  await pg.close()
})
