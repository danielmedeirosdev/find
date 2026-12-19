// Excluir pacote lançado por engano, num Postgres em memória (PGlite).
process.on('uncaughtException', e => { console.error(e.message, e.where || ''); process.exit(1) })
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite')
const db = new PGlite()
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8')
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`)
await db.exec(read('tests/management/schema.sql'))
for (const t of ['shops', 'barbers', 'bookings', 'customer_packages', 'financial_transactions'])
  await db.exec(`alter table ${t} add primary key(id);alter table ${t} alter column id set default gen_random_uuid();`)
await db.exec(read('tests/management/existing-functions.sql'))
await db.exec(`create table public.package_usages(id uuid primary key default gen_random_uuid(),customer_package_id uuid references public.customer_packages(id) on delete cascade,booking_id uuid,note text);
create table public.package_price_adjustments(id uuid primary key default gen_random_uuid(),customer_package_id uuid references public.customer_packages(id));
alter table public.bookings add foreign key(customer_package_id) references public.customer_packages(id) on delete set null;`)
await db.exec(read('supabase/migrations/20261219170000_delete_mistaken_package.sql').replace(/NOTIFY pgrst[^;]*;/g, ''))

const id = n => '00000000-0000-0000-0000-' + String(n).padStart(12, '0')
const owner = id(1), stranger = id(2), shop = id(10), customer = id(20), pet = id(30), otherPet = id(31), tpl = id(40)
const unpaidUsed = id(70), paid = id(71), unpaidClean = id(72), paidOnly = id(73), otherPetPkg = id(74), full = id(75), bath = id(100)
await db.exec(`insert into auth.users values('${owner}'),('${stranger}');
insert into shops(id,owner_user_id,name,subscription_status,segment,onboarding_completed) values('${shop}','${owner}','QA','active','pet',true);
insert into customer_packages(id,shop_id,package_id,customer_id,pet_id,total_sessions,used_sessions,status,created_at,sale_amount) values
 ('${unpaidUsed}','${shop}','${tpl}','${customer}','${pet}',2,1,'active',now(),150),
 ('${paid}','${shop}','${tpl}','${customer}','${pet}',2,0,'active',now(),150),
 ('${unpaidClean}','${shop}','${tpl}','${customer}','${pet}',2,0,'active',now(),150),
 ('${paidOnly}','${shop}','${tpl}','${customer}','${pet}',2,0,'active',now(),150),
 ('${otherPetPkg}','${shop}','${tpl}','${customer}','${otherPet}',2,0,'active',now(),150),
 ('${full}','${shop}','${tpl}','${customer}','${pet}',1,1,'exhausted',now(),150);
insert into barbers(id,shop_id,name,can_manage_operations) values('${id(50)}','${shop}','Ana',false);
insert into bookings(id,shop_id,barber_id,client_name,client_phone,date,time,status,customer_package_id,services_amount,quoted_amount,discount_amount,extras_amount,pet_transport_requested,pet_transport_fee,historical_entry) values('${bath}','${shop}','${id(50)}','Tutor','11999999999',current_date,'09:30','completed','${unpaidUsed}',0,0,0,0,false,0,false);
insert into package_usages(customer_package_id,booking_id) values('${unpaidUsed}','${bath}');
insert into financial_transactions(id,shop_id,type,amount,customer_package_id,description,payment_method,created_at) values(gen_random_uuid(),'${shop}','entrada',150,'${paid}','Pacote','pix',now()),(gen_random_uuid(),'${shop}','entrada',150,'${paidOnly}','Pacote','pix',now());`)
const as = async (user, sql, params = []) => { await db.exec(`select set_config('request.jwt.claim.sub','${user}',false)`); try { await db.query(sql, params); return 'ok' } catch (e) { return e.message } }
const del = (user, pkg, to = null) => as(user, 'select public.delete_mistaken_package($1,$2)', [pkg, to])
const pkgRow = async p => (await db.query(`select used_sessions,status from customer_packages where id=$1`, [p])).rows[0]
const financeTotal = async () => Number((await db.query(`select sum(amount) s from financial_transactions`)).rows[0].s)

assert.match(await del(stranger, unpaidClean), /Sem permissão/)
assert.match(await del(owner, paidOnly), /pagamento registrado/)
assert.match(await del(owner, unpaidUsed), /Escolha o pacote/)
assert.match(await del(owner, unpaidUsed, otherPetPkg), /mesmo cliente e pet/)
assert.match(await del(owner, unpaidUsed, full), /mesmo cliente e pet|sessões livres/)
assert.ok(await pkgRow(unpaidUsed), 'nothing deleted on refusal')

// Caso real: banho lançado no pacote sem pagamento vai para o pacote pago.
assert.equal(await del(owner, unpaidUsed, paid), 'ok')
assert.equal(await pkgRow(unpaidUsed), undefined)
assert.deepEqual(await pkgRow(paid), { used_sessions: 1, status: 'active' })
assert.equal((await db.query(`select customer_package_id from bookings where id='${bath}'`)).rows[0].customer_package_id, paid)
assert.equal((await db.query(`select count(*)::int n from package_usages where customer_package_id='${paid}'`)).rows[0].n, 1)
assert.equal(await financeTotal(), 300)

// Pacote sem uso e sem pagamento: some direto.
assert.equal(await del(owner, unpaidClean), 'ok')
assert.equal(await pkgRow(unpaidClean), undefined)
assert.equal(await financeTotal(), 300)
console.log('delete mistaken package database checks passed')
