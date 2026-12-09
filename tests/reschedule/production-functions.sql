-- Copied from production (pg_get_functiondef) so the reschedule flow is tested
-- against the real server rules. Refresh if these functions change.

CREATE OR REPLACE FUNCTION public.edit_booking_reservation(p_booking_id uuid, p_service_ids uuid[], p_date date, p_time time without time zone, p_notes text DEFAULT NULL::text, p_barber_id uuid DEFAULT NULL::uuid, p_reserved_minutes integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b bookings%rowtype; v_amount numeric; v_minutes int; v_added numeric; v_added_minutes int; v_original_barber uuid; v_changed boolean;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
 select * into b from bookings where id=p_booking_id for update;
 if b.id is null or not (is_shop_owner(b.shop_id) or is_booking_assignee(b.id)) then raise exception 'Sem permissão para editar este atendimento'; end if;
 v_original_barber:=b.barber_id;
 if p_barber_id is not null and p_barber_id<>b.barber_id then
   if auth.uid() is null or not (is_shop_owner(b.shop_id) or public.can_manage_shop_operations(b.shop_id)) then raise exception 'Somente o responsável pode trocar o profissional'; end if;
   if b.status not in ('scheduled','confirmed') then raise exception 'Troque o profissional antes de iniciar o atendimento'; end if;
   if not exists(select 1 from barbers where id=p_barber_id and shop_id=b.shop_id) then raise exception 'Profissional inválido'; end if;
   if exists(select 1 from unnest(p_service_ids) sid where exists(select 1 from service_barbers where service_id=sid) and not exists(select 1 from service_barbers where service_id=sid and barber_id=p_barber_id)) then raise exception 'Profissional não realiza os serviços selecionados'; end if;
   b.barber_id:=p_barber_id;
 end if;
 if b.status in ('completed','cancelled','no_show') then raise exception 'Atendimento encerrado não pode ser editado'; end if;
 if p_date is null or p_time is null or coalesce(cardinality(p_service_ids),0)=0 then raise exception 'Informe data, horário e serviços'; end if;
 if exists(select 1 from unnest(p_service_ids) sid where not exists(select 1 from services s where s.id=sid and s.shop_id=b.shop_id)) then raise exception 'Serviço inválido'; end if;
 if exists(select 1 from booking_services where booking_id=b.id and not(service_id=any(p_service_ids))) then raise exception 'Os serviços já combinados devem ser mantidos'; end if;
 select coalesce(sum(round(coalesce(r.price,s.price)*(1-coalesce(w.discount_percent,0)/100),2)),0),coalesce(sum(coalesce(r.duration_minutes,s.duration_minutes)),0) into v_added,v_added_minutes from services s left join pets p on p.id=b.pet_id left join service_size_rules r on r.service_id=s.id and r.size=p.size left join service_weekday_discounts w on w.service_id=s.id and w.day_of_week=extract(dow from p_date)
 where s.id=any(p_service_ids) and not exists(select 1 from booking_services bs where bs.booking_id=b.id and bs.service_id=s.id);
 select coalesce(b.services_amount,sum(s.price),0),coalesce(b.duration_minutes,sum(s.duration_minutes),0)
 into v_amount,v_minutes from booking_services bs join services s on s.id=bs.service_id where bs.booking_id=b.id;
 v_amount:=v_amount+v_added; v_minutes:=coalesce(p_reserved_minutes,b.duration_minutes,v_minutes); if v_minutes not between 1 and 720 then raise exception 'Informe de 1 a 720 minutos'; end if;
 v_changed:=b.barber_id is distinct from v_original_barber or p_date is distinct from b.date or p_time is distinct from b.time or v_minutes is distinct from b.duration_minutes;
 if v_changed then
 -- Serialize the professional's mutations; overlap is checked again inside the transaction.
 perform pg_advisory_xact_lock(hashtextextended(b.barber_id::text,0));
 if exists(select 1 from bookings x where x.archived_at is null and not x.historical_entry and x.id<>b.id and x.barber_id=b.barber_id and x.date=p_date and x.status not in ('cancelled','no_show')
 and p_time < x.time + make_interval(mins=>coalesce(x.duration_minutes,30)) and x.time < p_time + make_interval(mins=>v_minutes)) then raise exception 'O horário ou a duração conflita com outro atendimento'; end if;
 if exists(select 1 from shop_closures where shop_id=b.shop_id and p_date between starts_on and ends_on) then raise exception 'Estabelecimento fechado nesta data'; end if;
 if exists(select 1 from barber_time_off where barber_id=b.barber_id and p_date between starts_on and ends_on and (start_time is null or (p_time<end_time and start_time<p_time+make_interval(mins=>v_minutes)))) then raise exception 'Profissional de folga'; end if;
 end if;
 insert into booking_services(booking_id,service_id) select b.id,s.id from services s where s.id=any(p_service_ids)
 and not exists(select 1 from booking_services bs where bs.booking_id=b.id and bs.service_id=s.id);
 if v_changed then
   update bookings set barber_id=b.barber_id,date=p_date,time=p_time,duration_minutes=v_minutes where id=b.id;
 end if;
 update bookings set notes=p_notes,services_amount=v_amount,package_base_services_amount=case when b.status in ('in_progress','awaiting_payment') and v_added>0 then coalesce(b.package_base_services_amount,b.services_amount) else b.package_base_services_amount end,
 quoted_amount=coalesce(b.quoted_amount,v_amount-v_added+b.extras_amount+b.pet_transport_fee-b.discount_amount+coalesce((select sum(price_delta) from booking_custom_field_answers where booking_id=b.id),0))+v_added where id=b.id;
end; $function$;

CREATE OR REPLACE FUNCTION private.reset_reminder_after_rescheduling()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.date is distinct from old.date or new.time is distinct from old.time then new.confirmation_reminder_sent_at:=null; end if;
 return new;
end; $function$;
CREATE TRIGGER bookings_reset_reminder_after_rescheduling BEFORE UPDATE OF date, "time" ON public.bookings FOR EACH ROW EXECUTE FUNCTION private.reset_reminder_after_rescheduling();

CREATE OR REPLACE FUNCTION private.reject_booking_during_time_off()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  booking_start integer;
  booking_end integer;
BEGIN  IF NEW.historical_entry THEN
 IF auth.uid() IS NULL OR NOT (public.is_shop_owner(NEW.shop_id) OR public.is_booking_assignee(NEW.id) OR (public.is_shop_staff(NEW.shop_id) AND public.staff_barber_id(NEW.shop_id)=NEW.barber_id)) OR NEW.date>(now() at time zone 'America/Sao_Paulo')::date OR (NEW.date=(now() at time zone 'America/Sao_Paulo')::date AND NEW.time>(now() at time zone 'America/Sao_Paulo')::time) THEN RAISE EXCEPTION 'Registro retroativo inválido'; END IF; RETURN NEW; END IF;
  IF COALESCE(NEW.status, 'scheduled') IN ('cancelled', 'no_show') THEN
    RETURN NEW;
  END IF;
  booking_start := extract(hour FROM NEW.time)::integer * 60 + extract(minute FROM NEW.time)::integer;
  booking_end := booking_start + GREATEST(COALESCE(NEW.duration_minutes, 30), 1);
  IF EXISTS (
    SELECT 1 FROM public.barber_time_off t
    WHERE t.shop_id = NEW.shop_id AND t.barber_id = NEW.barber_id
      AND NEW.date BETWEEN t.starts_on AND t.ends_on
      AND (t.start_time IS NULL OR (
          booking_start < extract(hour FROM t.end_time)::integer * 60 + extract(minute FROM t.end_time)::integer
          AND extract(hour FROM t.start_time)::integer * 60 + extract(minute FROM t.start_time)::integer < booking_end))
  ) THEN
    RAISE EXCEPTION 'Este profissional está de folga ou indisponível nesse horário.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER reject_booking_during_time_off_trigger BEFORE INSERT OR UPDATE OF shop_id, barber_id, date, "time", duration_minutes ON public.bookings FOR EACH ROW EXECUTE FUNCTION private.reject_booking_during_time_off();
