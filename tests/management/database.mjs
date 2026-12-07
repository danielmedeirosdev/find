process.on('uncaughtException',e=>{console.error(e.message,e.where||'',e.position,e.query?.slice(Math.max(0,Number(e.position)-180),Number(e.position)+180));process.exit(1)})
import {createRequire} from 'node:module'
const {PGlite}=createRequire(import.meta.url)('@electric-sql/pglite')
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8')
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to authenticated,anon;`)
await db.exec(read('tests/management/schema.sql'))
const tables=['shops','barbers','shop_customers','pets','bookings','services','customer_packages','service_packages','financial_transactions','booking_services']
for(const t of tables)await db.exec(`alter table ${t} add primary key(id);alter table ${t} alter column id set default gen_random_uuid();`)
await db.exec(`alter table bookings alter column discount_amount set default 0;alter table bookings alter column extras_amount set default 0;alter table bookings alter column pet_transport_requested set default false;alter table bookings alter column pet_transport_fee set default 0;alter table bookings alter column historical_entry set default false;alter table financial_transactions alter column created_at set default now();create unique index payment_request on financial_transactions(payment_request_id);alter table financial_transactions drop column paid_on;`)
await db.exec(read('tests/management/existing-functions.sql'))
// Existing date wrapper/view/audit migration, not a mock implementation.
await db.exec(read('supabase/migrations/20261112160000_payment_dates_and_receipt_identity.sql'))
await db.exec(read('tests/management/assignee.sql'))
await db.exec(`create view public_shops as select id from shops where subscription_status='active';grant select on public_shops to authenticated,anon;`)
for(const t of [...tables,'booking_pets'])await db.exec(`alter table ${t} enable row level security;`)
await db.exec(read('tests/management/existing-policies.sql'))
await db.exec(`grant select on all tables in schema public to authenticated;grant insert on financial_transactions to authenticated;create table package_usages(id uuid default gen_random_uuid(),customer_package_id uuid,booking_id uuid,note text);`)
await db.exec(read('tests/management/consume.sql'))
await db.exec(read('supabase/migrations/20261207142656_management_read_models.sql'))
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0')
const owner=id(1),staff=id(2),other=id(3),shop=id(10),shop2=id(11),customer=id(20),customer2=id(21),pet=id(30),pet2=id(31),barber=id(40),service=id(50),template=id(60),pkg=id(70)
await db.exec(`insert into shops(id,owner_user_id,name,subscription_status,segment,onboarding_completed)values('${shop}','${owner}','QA','active','pet',true),('${shop2}','${other}','Other','active','pet',true);insert into barbers(id,shop_id,name,user_id,can_manage_operations)values('${barber}','${shop}','Profissional','${staff}',true);insert into shop_customers(id,shop_id,name,phone,created_at)values('${customer}','${shop}','Tutor QA','11999999999',now()),('${customer2}','${shop2}','Other tutor','11988888888',now());insert into pets(id,shop_id,customer_id,name,species,size,created_at)values('${pet}','${shop}','${customer}','Pet A','cao','medio',now()),('${pet2}','${shop}','${customer}','Pet B','cao','medio',now());insert into services(id,shop_id,name,price,duration_minutes,is_active)values('${service}','${shop}','Banho',999,60,true);insert into service_packages(id,shop_id,name,total_sessions,price,active,created_at)values('${template}','${shop}','Quinzenal',4,999,true,now());insert into customer_packages(id,shop_id,package_id,customer_id,pet_id,total_sessions,used_sessions,status,created_at,sale_amount,sold_at)values('${pkg}','${shop}','${template}','${customer}','${pet}',4,0,'active',now(),120,now());`)
for(const [n,days,status,due,packageId] of [[100,22,'completed',50,null],[101,15,'completed',50,null],[102,8,'completed',0,pkg],[103,8,'completed',50,null],[104,-2,'scheduled',null,null],[105,1,'cancelled',99,null],[106,2,'no_show',99,null],[107,3,'completed',null,null]]){
 await db.exec(`insert into bookings(id,shop_id,barber_id,client_name,client_phone,date,time,status,shop_customer_id,pet_id,amount_due,customer_package_id)values('${id(n)}','${shop}','${barber}','Tutor QA','11999999999',(now() at time zone 'America/Sao_Paulo')::date-(${days}),'10:00','${status}','${customer}','${n===103?pet2:pet}',${due??'null'},${packageId?"'"+packageId+"'":'null'});insert into booking_services(booking_id,service_id)values('${id(n)}','${service}');`)
}
await db.exec(`insert into booking_pets values('${id(100)}','${pet}'),('${id(100)}','${pet2}');set role authenticated;select set_config('request.jwt.claim.sub','${owner}',false);`)
async function one(sql){return (await db.query(sql)).rows[0]}
let summary=(await one(`select tutor_summary('${shop}','${customer}') result`)).result
assert.equal(summary.visits90,5);assert.equal(summary.visitDays,4);assert.equal(Number(summary.frequency),6.3);assert.equal(summary.upcoming,1);assert.equal(summary.activePackages,1);assert.equal(summary.unknownSales,1);assert.equal(summary.finance.total,270);assert.equal(summary.finance.paid,0);assert.equal(summary.finance.balance,270)
console.log('PASS deduplicated multi-pet dates, completed-only visits, upcoming, unknown legacy and package purchase once')
const pay=(n,amount,request,days=0)=>`select receive_booking_payment_dated('${id(n)}',${amount},'pix','${id(request)}',(now() at time zone 'America/Sao_Paulo')::date-(${days}))`
await db.exec(pay(100,20,201,2));await db.exec(pay(100,20,201,2));await db.exec(pay(100,30,202));await db.exec(pay(101,50,203));
await db.exec(`select receive_package_payment_dated('${pkg}',120,40,'dinheiro','${id(204)}',(now() at time zone 'America/Sao_Paulo')::date-1);select receive_package_payment_dated('${pkg}',120,40,'dinheiro','${id(204)}',(now() at time zone 'America/Sao_Paulo')::date-1);select receive_package_payment_dated('${pkg}',120,80,'pix','${id(205)}',(now() at time zone 'America/Sao_Paulo')::date);`)
summary=(await one(`select tutor_summary('${shop}','${customer}') result`)).result
assert.equal(summary.finance.paid,220);assert.equal(summary.finance.balance,50)
assert.equal(Number((await one('select count(*) n from financial_transactions')).n),5)
assert.equal((await one(`select count(*) n from financial_transactions where booking_id='${id(102)}'`)).n,0)
const beforeUse=Number((await one('select count(*) n from financial_transactions')).n)
await db.exec(`select consume_package_session('${pkg}','${id(102)}','Teste isolado');select consume_package_session('${pkg}','${id(102)}','Teste isolado');`)
assert.equal(Number((await one('select count(*) n from financial_transactions')).n),beforeUse)
assert.equal(Number((await one(`select used_sessions n from customer_packages where id='${pkg}'`)).n),1)
console.log('PASS real consume_package_session RPC repeated without duplicate session or receipt')
console.log('PASS delayed/partial/full booking and package payments, identical request retry, zero-charge package usage creates no receipt')
const receipt=(await one(`select id from financial_transactions where payment_request_id='${id(201)}'`)).id
await db.exec(`select correct_payment_date('${receipt}',(now() at time zone 'America/Sao_Paulo')::date-1,'Teste isolado');`)
assert.equal(Number((await one(`select count(*) n from payment_date_history where transaction_id='${receipt}'`)).n),3)
await db.exec(`select record_management_expense('${shop}','Aluguel',10.25,'pix',(now() at time zone 'America/Sao_Paulo')::date,'${id(206)}');select record_management_expense('${shop}','Aluguel',10.25,'pix',(now() at time zone 'America/Sao_Paulo')::date,'${id(206)}');`)
const finance=(await one(`select management_finance('${shop}',current_date-90,current_date) result`)).result
assert.equal(finance.income,220);assert.equal(finance.expenses,10.25);assert.equal(finance.receivable,50)
assert.equal(finance.sources.find(x=>x.label==='Pacotes').amount,120)
const todayFinance=(await one(`select management_finance('${shop}',(now() at time zone 'America/Sao_Paulo')::date,(now() at time zone 'America/Sao_Paulo')::date) result`)).result
assert.equal(todayFinance.income,160)
await assert.rejects(db.exec(pay(100,20,201,2))) // A retry cannot change a corrected historical date.
await assert.rejects(db.exec(pay(103,0.001,209)))
console.log('PASS paid-date period boundaries, invalid money precision and corrected-date retry safety')
console.log('PASS payment correction audit, source identity, expense retry and matching tutor/general totals')
await db.exec(`reset role;insert into financial_transactions(shop_id,booking_id,type,description,amount,payment_method,paid_on)values('${shop}','${id(107)}','entrada','Legado sem data conhecida',15,'pix',null);set role authenticated;`)
const legacy=(await one(`select management_finance('${shop}',current_date-90,current_date) result`)).result
assert.equal(legacy.unknownDate,15);assert.equal(legacy.income,235);assert.equal(legacy.series.reduce((n,r)=>n+Number(r.amount),0),220)
console.log('PASS unknown legacy payment date is disclosed and excluded from dated chart, never backfilled')
await assert.rejects(db.exec(pay(100,1,207)))
await assert.rejects(db.exec(`select tutor_summary('${shop2}','${customer2}')`))
await db.exec('reset role;')
await db.exec(`insert into shop_customers(id,shop_id,name,phone,created_at)values('${id(22)}','${shop}','Grande histórico QA','11977777777',now());insert into bookings(id,shop_id,barber_id,client_name,client_phone,date,time,status,shop_customer_id,amount_due) select gen_random_uuid(),'${shop}','${barber}','Grande histórico QA','11977777777',current_date-(n+100),'10:00','completed','${id(22)}',10 from generate_series(1,1001) n;set role authenticated;`)
const began=performance.now();const large=(await one(`select tutor_summary('${shop}','${id(22)}') result`)).result
assert.equal(large.visits90,0);assert.equal(large.visitDays,1001);assert.equal(large.finance.total,10010)
const first=(await db.query(`select id from management_bookings where shop_id='${shop}' and customer_id='${id(22)}' order by date desc,id limit 15`)).rows
const next=(await db.query(`select id from management_bookings where shop_id='${shop}' and customer_id='${id(22)}' order by date desc,id offset 15 limit 15`)).rows
assert.equal(new Set([...first,...next].map(r=>r.id)).size,30)
console.log('PASS 1001-appointment summary and disjoint history pages ('+Math.round(performance.now()-began)+' ms in isolated PostgreSQL/WASM; not a production benchmark)')
await db.exec(`select set_config('request.jwt.claim.sub','${staff}',false)`)
summary=(await one(`select tutor_summary('${shop}','${customer}') result`)).result
assert.equal(summary.canFinance,false);assert.ok((await db.query('select total,received,balance from management_package_cards')).rows.every(x=>x.total===null&&x.received===null&&x.balance===null));assert.equal(summary.finance,null);assert.equal((await db.query('select * from management_purchases')).rows.length,0);assert.equal((await db.query('select * from management_receipts')).rows.length,0)
assert.ok((await db.query('select amount_due,quoted_amount from management_bookings')).rows.every(x=>x.amount_due===null&&x.quoted_amount===null))
await assert.rejects(db.exec(`select management_finance('${shop}',current_date-90,current_date)`));await assert.rejects(db.exec(pay(103,1,208)))
await db.exec(`select set_config('request.jwt.claim.sub','${other}',false)`)
assert.equal((await db.query(`select * from management_bookings where shop_id='${shop}'`)).rows.length,0)
await assert.rejects(db.exec(`select tutor_summary('${shop}','${customer}')`))
await db.exec('reset role;set role anon;')
await assert.rejects(db.exec(`select tutor_summary('${shop}','${customer}')`));await assert.rejects(db.exec('select * from management_receipts'))
console.log('PASS staff operational-only, cross-tenant routes/queries, unauthenticated denial')
await db.close()
