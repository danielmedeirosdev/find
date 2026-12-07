-- Read models only. No historical rows are rewritten; no new financial ledger.
create or replace view public.management_bookings with (security_invoker=true) as
select b.id,b.shop_id,c.id as customer_id,b.date,b.time,b.status,b.notes,b.pet_id,b.customer_package_id,
 b.archived_at,b.historical_entry,
 case when public.is_shop_owner(b.shop_id) then b.amount_due end as amount_due,
 case when public.is_shop_owner(b.shop_id) then b.quoted_amount end as quoted_amount,
 p.name as pet_name,r.name as professional_name,
 coalesce(s.names,'Serviço') as service_name,s.ids as service_ids,
 coalesce(bp.ids,array[b.pet_id]) as pet_ids,
 coalesce(bp.names,p.name) as pet_names,
 case when public.is_shop_owner(b.shop_id) and b.status='completed' and b.amount_due is not null then
 case when coalesce((select sum(f.amount) from public.financial_transactions f where f.shop_id=b.shop_id and f.booking_id=b.id and f.type='entrada'),0)>=b.amount_due then 'Quitado' when exists(select 1 from public.financial_transactions f where f.shop_id=b.shop_id and f.booking_id=b.id and f.type='entrada') then 'Pagamento parcial' else 'Em aberto' end end as payment_status
from public.bookings b
join lateral (
 select b.shop_customer_id as customer_id
 union select p0.customer_id from public.pets p0 where p0.id=b.pet_id and p0.shop_id=b.shop_id
 union select p0.customer_id from public.booking_pets x join public.pets p0 on p0.id=x.pet_id and p0.shop_id=b.shop_id where x.booking_id=b.id
) related on true
join public.shop_customers c on c.id=related.customer_id and c.shop_id=b.shop_id
left join public.pets p on p.id=b.pet_id and p.shop_id=b.shop_id
left join public.barbers r on r.id=b.barber_id and r.shop_id=b.shop_id
left join lateral(select string_agg(s0.name,' · ' order by s0.name) names,array_agg(s0.id) ids from public.booking_services x join public.services s0 on s0.id=x.service_id and s0.shop_id=b.shop_id where x.booking_id=b.id) s on true
left join lateral(select string_agg(p0.name,' · ' order by p0.name) names,array_agg(p0.id) ids from public.booking_pets x join public.pets p0 on p0.id=x.pet_id and p0.shop_id=b.shop_id where x.booking_id=b.id) bp on true;

-- A package marked cancelled is operationally cancelled; the existing system has no
-- sale-void/refund entity. Do not silently forgive a recorded debt or invent a refund.
create or replace view public.management_purchases with (security_invoker=true) as
with sales as (
 select b.id,b.shop_id,coalesce(b.shop_customer_id,p.customer_id) customer_id,b.pet_id,
 'booking'::text kind,b.date origin_date,b.amount_due total,b.status,
 coalesce(s.names,'Atendimento') item,p.name pet_name
 from public.bookings b left join public.pets p on p.id=b.pet_id and p.shop_id=b.shop_id
 left join lateral(select string_agg(s0.name,' · ' order by s0.name) names from public.booking_services x join public.services s0 on s0.id=x.service_id and s0.shop_id=b.shop_id where x.booking_id=b.id) s on true
 where b.status='completed' and b.amount_due is not null
 union all
 select cp.id,cp.shop_id,cp.customer_id,cp.pet_id,'package',(cp.sold_at at time zone 'America/Sao_Paulo')::date,cp.sale_amount,cp.status,sp.name,p.name
 from public.customer_packages cp join public.service_packages sp on sp.id=cp.package_id and sp.shop_id=cp.shop_id
 left join public.pets p on p.id=cp.pet_id and p.shop_id=cp.shop_id where cp.sale_amount is not null
)
select s.*,coalesce(t.received,0) received,greatest(s.total-coalesce(t.received,0),0) balance,c.name customer_name,c.phone customer_phone
from sales s left join public.shop_customers c on c.id=s.customer_id and c.shop_id=s.shop_id
left join lateral(select sum(f.amount) received from public.financial_transactions f where f.shop_id=s.shop_id and f.type='entrada' and
 ((s.kind='booking' and f.booking_id=s.id and f.customer_package_id is null) or (s.kind='package' and f.customer_package_id=s.id))) t on true
where public.is_shop_owner(s.shop_id);

create or replace view public.management_receipts with (security_invoker=true) as
select f.*,coalesce(cp.customer_id,b.shop_customer_id,p.customer_id) customer_id
from public.financial_receipts f
left join public.customer_packages cp on cp.id=f.customer_package_id and cp.shop_id=f.shop_id
left join public.bookings b on b.id=f.booking_id and b.shop_id=f.shop_id
left join public.pets p on p.id=b.pet_id and p.shop_id=f.shop_id
where public.is_shop_owner(f.shop_id);

create or replace function public.tutor_summary(p_shop_id uuid,p_customer_id uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
 if auth.uid() is null or not exists(select 1 from public.shop_customers where id=p_customer_id and shop_id=p_shop_id) then raise exception 'Sem permissão'; end if;
 with visits as (select distinct date from public.management_bookings where shop_id=p_shop_id and customer_id=p_customer_id and status='completed' and date<=today),
 gaps as(select date,date-lag(date) over(order by date) gap from visits),
 days as(select extract(dow from date)::int dow,count(*) n from visits group by 1),
 favorite as(select dow from days where n=(select max(n) from days))
 select jsonb_build_object(
 'visits90',(select count(*) from public.management_bookings where shop_id=p_shop_id and customer_id=p_customer_id and status='completed' and date between today-89 and today),
 'visitDays',(select count(*) from visits),'lastVisit',(select max(date) from visits),
 'frequency',case when (select count(*) from visits)>=3 then (select round(avg(gap),1) from gaps) end,
 'preferredDay',case when (select count(*) from visits)>=3 and (select count(*) from favorite)=1 then (select dow from favorite) end,
 'upcoming',(select count(*) from public.management_bookings where shop_id=p_shop_id and customer_id=p_customer_id and archived_at is null and status not in ('completed','cancelled','no_show') and (date+time) >= (now() at time zone 'America/Sao_Paulo')),
 'activePackages',(select count(*) from public.customer_packages where shop_id=p_shop_id and customer_id=p_customer_id and status='active' and used_sessions<total_sessions and (expires_at is null or expires_at>=today)),
 'canFinance',public.is_shop_owner(p_shop_id),
 'petPackages',(select coalesce(jsonb_object_agg(x.pet_id,x.names),'{}'::jsonb) from (select cp.pet_id,string_agg(distinct sp.name,' · ' order by sp.name) names from public.customer_packages cp join public.service_packages sp on sp.id=cp.package_id and sp.shop_id=cp.shop_id where cp.shop_id=p_shop_id and cp.customer_id=p_customer_id and cp.status='active' and cp.used_sessions<cp.total_sessions and (cp.expires_at is null or cp.expires_at>=today) group by cp.pet_id) x),
 'petVisits',(select coalesce(jsonb_object_agg(p.id,jsonb_build_object('last',v.last_visit,'next',v.next_visit)),'{}'::jsonb) from public.pets p cross join lateral (
 select max(b.date) filter(where b.status='completed' and b.date<=today) last_visit,min(b.date) filter(where b.status not in ('completed','cancelled','no_show') and b.archived_at is null and b.date+b.time>=(now() at time zone 'America/Sao_Paulo')) next_visit
 from public.management_bookings b where b.shop_id=p_shop_id and b.customer_id=p_customer_id and p.id=any(b.pet_ids)
 ) v where p.shop_id=p_shop_id and p.customer_id=p_customer_id),
 'finance',case when public.is_shop_owner(p_shop_id) then (select jsonb_build_object('total',coalesce(sum(total),0),'paid',coalesce(sum(received),0),'balance',coalesce(sum(balance),0),'ticket90',avg(total) filter(where origin_date between today-89 and today and total>0)) from public.management_purchases where shop_id=p_shop_id and customer_id=p_customer_id) end,
 'unknownSales',case when public.is_shop_owner(p_shop_id) then (select count(*) from public.bookings where shop_id=p_shop_id and shop_customer_id=p_customer_id and status='completed' and amount_due is null)+(select count(*) from public.customer_packages where shop_id=p_shop_id and customer_id=p_customer_id and sale_amount is null) end
 ) into result;
 return result;
end;$$;
revoke all on function public.tutor_summary(uuid,uuid) from public,anon;
grant execute on function public.tutor_summary(uuid,uuid) to authenticated;
revoke all on public.management_bookings,public.management_purchases,public.management_receipts from public,anon;
grant select on public.management_bookings,public.management_purchases,public.management_receipts to authenticated;
create index if not exists bookings_shop_customer_date_idx on public.bookings(shop_id,shop_customer_id,date desc,id);
create index if not exists bookings_shop_pet_date_idx on public.bookings(shop_id,pet_id,date desc,id);
create index if not exists financial_booking_receipt_idx on public.financial_transactions(shop_id,booking_id) where booking_id is not null;
create index if not exists financial_package_receipt_idx on public.financial_transactions(shop_id,customer_package_id) where customer_package_id is not null;
create or replace function public.management_finance(p_shop_id uuid,p_start date,p_end date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_shop_owner(p_shop_id) then raise exception 'Sem permissão';end if;
 if p_start is null or p_end is null or p_end<p_start then raise exception 'Período inválido';end if;
 with receipts as(select * from public.management_receipts where shop_id=p_shop_id and cash_date between p_start and p_end),
 sources as(select case when customer_package_id is not null then 'Pacotes' when booking_id is not null then 'Serviços avulsos' else 'Outras receitas' end label,sum(amount) amount from receipts where type='entrada' group by 1),
 methods as(select coalesce(payment_method,'Não informado') label,sum(amount) amount from receipts where type='entrada' group by 1),
 series as(select case when p_end-p_start<=45 then paid_on when p_end-p_start<=180 then date_trunc('week',paid_on)::date else date_trunc('month',paid_on)::date end as day,sum(amount) amount from receipts where type='entrada' and paid_on is not null group by 1)
 select jsonb_build_object('income',coalesce(sum(amount) filter(where type='entrada'),0),'expenses',coalesce(sum(amount) filter(where type='saida'),0),
 'unknownDate',coalesce(sum(amount) filter(where type='entrada' and paid_on is null),0),
 'receivable',(select coalesce(sum(balance),0) from public.management_purchases where shop_id=p_shop_id),
 'sources',(select coalesce(jsonb_agg(to_jsonb(sources)),'[]'::jsonb) from sources),
 'methods',(select coalesce(jsonb_agg(to_jsonb(methods)),'[]'::jsonb) from methods),
 'series',(select coalesce(jsonb_agg(to_jsonb(series) order by day),'[]'::jsonb) from series)) into result from receipts;
 return result;
end;$$;
revoke all on function public.management_finance(uuid,date,date) from public,anon;
grant execute on function public.management_finance(uuid,date,date) to authenticated;
-- Same ledger and existing unique request key; idempotent manual expense creation.
create function public.record_management_expense(p_shop_id uuid,p_description text,p_amount numeric,p_method text,p_paid_on date,p_request_id uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare old public.financial_transactions%rowtype;
begin
 if auth.uid() is null or not public.is_shop_owner(p_shop_id) then raise exception 'Sem permissão';end if;
 if p_request_id is null or p_amount is null or p_amount<=0 or p_amount::text in ('NaN','Infinity','-Infinity') or round(p_amount,2)<>p_amount or p_amount>999999.99 or p_method is null or p_method not in ('pix','cartao','dinheiro') or p_paid_on is null or p_paid_on>(now() at time zone 'America/Sao_Paulo')::date or length(trim(coalesce(p_description,'')))=0 then raise exception 'Confira os dados da despesa';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 select * into old from public.financial_transactions where payment_request_id=p_request_id;
 if old.id is not null then
  if old.shop_id<>p_shop_id or old.type<>'saida' or old.amount<>p_amount or old.description<>trim(p_description) or old.payment_method is distinct from p_method or old.paid_on is distinct from p_paid_on then raise exception 'Operação já utilizada';end if;
  return;
 end if;
 insert into public.financial_transactions(shop_id,type,description,amount,payment_method,paid_on,payment_request_id) values(p_shop_id,'saida',trim(p_description),p_amount,p_method,p_paid_on,p_request_id);
end;$$;
revoke all on function public.record_management_expense(uuid,text,numeric,text,date,uuid) from public,anon;
grant execute on function public.record_management_expense(uuid,text,numeric,text,date,uuid) to authenticated;
create function public.management_returns(p_shop_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not (public.is_shop_owner(p_shop_id) or public.can_manage_shop_operations(p_shop_id)) then raise exception 'Sem permissão';end if;
 with days as(select distinct customer_id,date from public.management_bookings where shop_id=p_shop_id and status='completed' and date<=(now() at time zone 'America/Sao_Paulo')::date),
 gaps as(select customer_id,date,date-lag(date) over(partition by customer_id order by date) gap from days),
 rhythms as(select customer_id,max(date) last_visit,round(avg(gap),1) frequency,count(*) visits from gaps group by customer_id)
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from(
 select r.*,c.name,c.phone,((now() at time zone 'America/Sao_Paulo')::date-r.last_visit) elapsed from rhythms r join public.shop_customers c on c.id=r.customer_id and c.shop_id=p_shop_id
 where r.visits>=3 and r.frequency>0 and ((now() at time zone 'America/Sao_Paulo')::date-r.last_visit)>r.frequency*1.5 order by last_visit limit 50) x;
 return result;
end;$$;
revoke all on function public.management_returns(uuid) from public,anon;
grant execute on function public.management_returns(uuid) to authenticated;
create index if not exists financial_cash_date_idx on public.financial_transactions(shop_id,(coalesce(paid_on,(created_at at time zone 'America/Sao_Paulo')::date)),id);
create index if not exists customer_package_profile_idx on public.customer_packages(shop_id,customer_id,created_at desc,id);
create view public.management_package_cards with (security_invoker=true) as
select cp.id,cp.shop_id,cp.customer_id,cp.pet_id,cp.package_id,cp.total_sessions,cp.used_sessions,cp.status,cp.expires_at,cp.created_at,cp.sold_at,
 sp.name package_name,p.name pet_name,
 (cp.status='active' and cp.used_sessions<cp.total_sessions and (cp.expires_at is null or cp.expires_at>=(now() at time zone 'America/Sao_Paulo')::date)) is_active,
 s.total,s.received,s.balance
from public.customer_packages cp
join public.service_packages sp on sp.id=cp.package_id and sp.shop_id=cp.shop_id
left join public.pets p on p.id=cp.pet_id and p.shop_id=cp.shop_id
left join public.management_purchases s on s.id=cp.id and s.shop_id=cp.shop_id and s.kind='package';
revoke all on public.management_package_cards from public,anon;
grant select on public.management_package_cards to authenticated;
