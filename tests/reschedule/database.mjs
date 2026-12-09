// Reschedule flow against the production server rules, on an in-process
// Postgres (PGlite): edit_booking_reservation plus the booking triggers.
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
for (const t of ['shops', 'barbers', 'bookings', 'services', 'booking_services', 'customer_packages', 'financial_transactions', 'pets', 'shop_customers'])
  await db.exec(`alter table ${t} add primary key(id);alter table ${t} alter column id set default gen_random_uuid();`)
await db.exec(`alter table bookings alter column historical_entry set default false;
alter table bookings alter column discount_amount set default 0;alter table bookings alter column extras_amount set default 0;
alter table bookings alter column pet_transport_requested set default false;alter table bookings alter column pet_transport_fee set default 0;`)
await db.exec(read('tests/management/existing-functions.sql'))
await db.exec(read('tests/management/assignee.sql'))
await db.exec(`create function public.staff_barber_id(p_shop_id uuid) returns uuid language sql stable as $$select id from public.barbers where shop_id=p_shop_id and user_id=auth.uid() limit 1$$;
create table public.barber_schedule(id uuid primary key default gen_random_uuid(),barber_id uuid not null,day_of_week int not null,start_time time not null,end_time time not null,is_active boolean not null default true,unique(barber_id,day_of_week));
create table public.service_barbers(service_id uuid,barber_id uuid,shop_id uuid);
create table public.service_size_rules(service_id uuid,size text,price numeric,duration_minutes int);
create table public.service_weekday_discounts(service_id uuid,shop_id uuid,day_of_week int,discount_percent numeric);
create table public.booking_custom_field_answers(booking_id uuid,price_delta numeric);
create table public.barber_time_off(id uuid primary key default gen_random_uuid(),shop_id uuid,barber_id uuid,starts_on date,ends_on date,start_time time,end_time time);
create table public.package_usages(id uuid default gen_random_uuid(),customer_package_id uuid,booking_id uuid,note text);
create view public.public_shops as select id from public.shops where subscription_status<>'blocked';`)
await db.exec(read('supabase/migrations/20260901220704_add_shop_closures.sql').replace(/NOTIFY pgrst[^;]*;/g, ''))
await db.exec(`create function private.enforce_booking_availability() returns trigger language plpgsql as $$begin return new; end$$;
create trigger bookings_enforce_availability before insert or update of shop_id,barber_id,date,time,duration_minutes,status on public.bookings for each row execute function private.enforce_booking_availability();`)
await db.exec(read('supabase/migrations/20261208212054_shop_extra_openings.sql').replace(/NOTIFY pgrst[^;]*;/g, ''))
await db.exec(read('tests/reschedule/production-functions.sql'))

const id = n => '00000000-0000-0000-0000-' + String(n).padStart(12, '0')
const owner = id(1), ownStaff = id(2), manager = id(3), otherStaff = id(4)
const shop = id(10), customer = id(20), pet = id(30), ana = id(40), bruno = id(41), carla = id(42), service = id(50), pkg = id(70), booking = id(100), other = id(101)
const ymd = d => d.toISOString().slice(0, 10)
const plus = (d, n) => ymd(new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5))
// A Wednesday at least 3 days ahead; the rest is relative to it.
const w = new Date(); w.setUTCDate(w.getUTCDate() + 3)
while (w.getUTCDay() !== 3) w.setUTCDate(w.getUTCDate() + 1)
const wednesday = ymd(w), thursday = plus(wednesday, 1), friday = plus(wednesday, 2), tuesday = plus(wednesday, 6), extraTuesday = plus(wednesday, 13)

await db.exec(`insert into auth.users values('${owner}'),('${ownStaff}'),('${manager}'),('${otherStaff}');
insert into shops(id,owner_user_id,name,subscription_status,segment,onboarding_completed) values('${shop}','${owner}','QA','active','pet',true);
insert into barbers(id,shop_id,name,user_id,can_manage_operations) values('${ana}','${shop}','Ana','${ownStaff}',false),('${bruno}','${shop}','Bruno','${manager}',true),('${carla}','${shop}','Carla','${otherStaff}',false);
insert into barber_schedule(barber_id,day_of_week,start_time,end_time,is_active) select b,d,'09:00','18:00',d between 3 and 6 from unnest(array['${ana}','${bruno}','${carla}']::uuid[]) b, generate_series(0,6) d;
insert into services(id,shop_id,name,price,duration_minutes,is_active) values('${service}','${shop}','Banho',70,60,true);
insert into shop_customers(id,shop_id,name,phone,created_at) values('${customer}','${shop}','Tutor','11999999999',now());
insert into pets(id,shop_id,customer_id,name,species,size,created_at) values('${pet}','${shop}','${customer}','Pet','cao','medio',now());
insert into customer_packages(id,shop_id,package_id,customer_id,pet_id,total_sessions,used_sessions,status,created_at,sale_amount) values('${pkg}','${shop}',gen_random_uuid(),'${customer}','${pet}',4,2,'active',now(),200);
insert into shop_closures(shop_id,starts_on,ends_on,label) values('${shop}','${friday}','${friday}','Feriado');
insert into shop_extra_openings(shop_id,opens_on,start_time,end_time) values('${shop}','${extraTuesday}','09:00','18:00');
insert into bookings(id,shop_id,barber_id,client_name,client_phone,date,time,status,shop_customer_id,pet_id,duration_minutes,notes,services_amount,quoted_amount,customer_package_id,confirmation_reminder_sent_at)
 values('${booking}','${shop}','${ana}','Tutor','11999999999','${wednesday}','15:00','confirmed','${customer}','${pet}',60,'Alergia a perfume',70,70,'${pkg}',now());
insert into booking_services(booking_id,service_id) values('${booking}','${service}');
insert into bookings(id,shop_id,barber_id,client_name,client_phone,date,time,status,duration_minutes) values('${other}','${shop}','${ana}','Outro','11988888888','${thursday}','10:00','scheduled',60);`)

const snapshot = async () => (await db.query(`select b.id,b.date::text,to_char(b.time,'HH24:MI') as time,b.barber_id,b.status,b.notes,b.services_amount::numeric,b.quoted_amount::numeric,b.duration_minutes,b.customer_package_id,b.shop_customer_id,b.pet_id,
 b.confirmation_reminder_sent_at is null as reminder_reset,
 (select count(*)::int from bookings) as bookings,(select count(*)::int from booking_services where booking_id=b.id) as services,
 (select used_sessions from customer_packages where id='${pkg}') as used,(select count(*)::int from package_usages) as usages,
 (select count(*)::int from financial_transactions) as finance from bookings b where b.id='${booking}'`)).rows[0]
async function reschedule(user, date, time, professional = ana) {
  await db.exec(`select set_config('request.jwt.claim.sub','${user}',false)`)
  try {
    await db.query(`select public.edit_booking_reservation($1,$2,$3,$4,$5,$6,$7)`, [booking, [service], date, time, 'Alergia a perfume', professional, 60])
    return 'ok'
  } catch (e) { return e.message }
}

const before = await snapshot()
// Today 15:00 -> tomorrow 09:00 by the owner: same record, nothing else changes.
assert.equal(await reschedule(owner, thursday, '09:00'), 'ok')
const after = await snapshot()
assert.deepEqual({ ...after, date: undefined, time: undefined, reminder_reset: undefined }, { ...before, date: undefined, time: undefined, reminder_reset: undefined })
assert.equal(after.date, thursday)
assert.equal(after.time, '09:00')
assert.equal(after.status, 'confirmed')
assert.equal(after.used, 2)
assert.equal(after.usages, 0)
assert.equal(after.finance, 0)
assert.equal(after.bookings, 2)
assert.equal(after.reminder_reset, true)

// Blocked: overlapping another client of the same professional, closed weekday, holiday, outside hours.
assert.match(await reschedule(owner, thursday, '09:30'), /conflita|reservado/)
assert.match(await reschedule(owner, tuesday, '10:00'), /não atende/)
assert.match(await reschedule(owner, friday, '10:00'), /fechado/i)
assert.match(await reschedule(owner, thursday, '17:30'), /jornada/)
assert.deepEqual(await snapshot(), after)

// An extra opening day (e.g. a Tuesday released before a holiday) is accepted.
assert.equal(await reschedule(owner, extraTuesday, '11:00'), 'ok')

// Permissions: assigned professional and staff with agenda access can reschedule;
// other staff cannot; only managers change the professional.
assert.equal(await reschedule(ownStaff, thursday, '14:00'), 'ok')
assert.match(await reschedule(ownStaff, thursday, '15:00', bruno), /Somente o responsável/)
assert.match(await reschedule(otherStaff, thursday, '16:00'), /Sem permissão/)
assert.equal(await reschedule(manager, thursday, '16:00', bruno), 'ok')
const final = await snapshot()
assert.equal(final.barber_id, bruno)
assert.equal(final.used, 2)
assert.equal(final.finance, 0)
assert.equal(final.status, 'confirmed')

console.log('reschedule database checks passed')
