// Runs the real shop_extra_openings migration on an in-process Postgres
// (PGlite) with the production table shapes used by the management tests.
process.on('uncaughtException', e => { console.error(e.message, e.where || ''); process.exit(1) })
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite')
const db = new PGlite()
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8')

await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth to authenticated,anon;`)
await db.exec(read('tests/management/schema.sql'))
for (const t of ['shops', 'barbers', 'bookings']) await db.exec(`alter table ${t} add primary key(id);alter table ${t} alter column id set default gen_random_uuid();`)
await db.exec(`alter table bookings alter column historical_entry set default false;
alter table bookings alter column discount_amount set default 0;alter table bookings alter column extras_amount set default 0;
alter table bookings alter column pet_transport_requested set default false;alter table bookings alter column pet_transport_fee set default 0;`)
await db.exec(read('tests/management/existing-functions.sql'))
await db.exec(read('tests/management/assignee.sql'))
await db.exec(`create function public.staff_barber_id(p_shop_id uuid) returns uuid language sql stable as $$select null::uuid$$;
create table public.barber_schedule(id uuid primary key default gen_random_uuid(),barber_id uuid not null,day_of_week int not null,start_time time not null,end_time time not null,is_active boolean not null default true,unique(barber_id,day_of_week));
create view public.public_shops as select id from public.shops where subscription_status<>'blocked';
grant select on public.public_shops to anon,authenticated;`)
// Closures (with their trigger) as created in production, then the original
// availability trigger, then the migration under test replacing it.
await db.exec(read('supabase/migrations/20260901220704_add_shop_closures.sql').replace(/NOTIFY pgrst[^;]*;/g, ''))
await db.exec(`create function private.enforce_booking_availability() returns trigger language plpgsql as $$begin return new; end$$;
create trigger bookings_enforce_availability before insert or update of shop_id,barber_id,date,time,duration_minutes,status on public.bookings for each row execute function private.enforce_booking_availability();`)
await db.exec(read('supabase/migrations/20261208212054_shop_extra_openings.sql').replace(/NOTIFY pgrst[^;]*;/g, ''))

const id = n => '00000000-0000-0000-0000-' + String(n).padStart(12, '0')
const owner = id(1), stranger = id(2), shop = id(10), worker = id(40), formerWorker = id(41)
const ymd = d => d.toISOString().slice(0, 10)
// Next Tuesday at least 8 days ahead, so every date below is in the future.
const base = new Date(); base.setUTCDate(base.getUTCDate() + 8)
while (base.getUTCDay() !== 2) base.setUTCDate(base.getUTCDate() + 1)
const extraTuesday = ymd(base)
const nextTuesday = ymd(new Date(base.getTime() + 7 * 864e5))
const wednesday = ymd(new Date(base.getTime() + 864e5))

await db.exec(`insert into auth.users values('${owner}'),('${stranger}');
insert into shops(id,owner_user_id,name,subscription_status,segment,onboarding_completed) values('${shop}','${owner}','QA','active','pet',true);
insert into barbers(id,shop_id,name,can_manage_operations) values('${worker}','${shop}','Escalada',false),('${formerWorker}','${shop}','Sem escala',false);
insert into barber_schedule(barber_id,day_of_week,start_time,end_time,is_active) values
 ('${worker}',3,'09:00','18:00',true),('${worker}',2,'08:00','18:00',false),('${formerWorker}',3,'09:00','18:00',false);
grant select on public.bookings to authenticated;`)

async function booking(barber, date, time, duration = 60) {
  try {
    await db.exec(`insert into bookings(shop_id,barber_id,client_name,client_phone,date,time,status,duration_minutes)
      values('${shop}','${barber}','Tutor QA','11999999999','${date}','${time}','scheduled',${duration})`)
    return 'ok'
  } catch (e) { return e.message }
}
async function as(user, sql) {
  await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);`)
  try { await db.exec(sql); return 'ok' } catch (e) { return e.message } finally { await db.exec(`reset role;select set_config('request.jwt.claim.sub','',false);`) }
}

// Permissions: only the owner writes; anyone reads openings of available shops.
assert.match(await as(stranger, `insert into shop_extra_openings(shop_id,opens_on,start_time,end_time) values('${shop}','${extraTuesday}','10:00','14:00')`), /row-level security/)
assert.equal(await as(owner, `insert into shop_extra_openings(shop_id,opens_on,start_time,end_time,label) values('${shop}','${extraTuesday}','10:00','14:00','Véspera')`), 'ok')
assert.match(await as(owner, `insert into shop_extra_openings(shop_id,opens_on,start_time,end_time) values('${shop}','${extraTuesday}','09:00','12:00')`), /duplicate|unique/)
assert.match(await as(owner, `insert into shop_extra_openings(shop_id,opens_on,start_time,end_time) values('${shop}','${nextTuesday}','12:00','10:00')`), /time_order/)
await db.exec(`set role anon;`)
assert.equal((await db.query(`select count(*)::int n from shop_extra_openings where shop_id='${shop}'`)).rows[0].n, 1)
await db.exec(`reset role;`)

// Availability: the extra date opens with its own hours, only on that date.
assert.equal(await booking(worker, extraTuesday, '10:00'), 'ok')
assert.match(await booking(worker, extraTuesday, '13:30', 60), /jornada/)
assert.equal(await booking(worker, extraTuesday, '13:00'), 'ok')
assert.match(await booking(worker, extraTuesday, '09:00'), /jornada/)
assert.match(await booking(worker, extraTuesday, '11:10'), /jornada/)
assert.match(await booking(worker, nextTuesday, '10:00'), /não atende/)
assert.equal(await booking(worker, wednesday, '09:00'), 'ok')
// Professionals with no active weekly schedule are not pulled into the day.
assert.match(await booking(formerWorker, extraTuesday, '11:00'), /não atende/)
// A closure on the same date still wins.
await db.exec(`insert into shop_closures(shop_id,starts_on,ends_on,label) values('${shop}','${extraTuesday}','${extraTuesday}','Imprevisto')`)
assert.match(await booking(worker, extraTuesday, '11:00'), /fechado/)
await db.exec(`delete from shop_closures where shop_id='${shop}'`)
// Removing the extra day closes the date again for new bookings.
assert.equal(await as(owner, `delete from shop_extra_openings where shop_id='${shop}'`), 'ok')
assert.match(await booking(worker, extraTuesday, '11:00'), /não atende/)

console.log('extra openings database checks passed')
