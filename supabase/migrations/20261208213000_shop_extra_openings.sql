-- Dias extras: datas avulsas em que o estabelecimento abre fora da escala
-- semanal (ex.: abrir uma terça antes do Natal). Na data, o horário do dia
-- extra vale para toda a equipe que tem escala ativa, substituindo o horário
-- semanal daquele dia. Fechamentos e folgas continuam tendo prioridade.

CREATE TABLE public.shop_extra_openings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  opens_on date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  label text NOT NULL DEFAULT 'Dia extra',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shop_extra_openings_one_per_day UNIQUE (shop_id, opens_on),
  CONSTRAINT shop_extra_openings_time_order CHECK (end_time > start_time),
  CONSTRAINT shop_extra_openings_label_length CHECK (
    char_length(btrim(label)) BETWEEN 1 AND 120
  )
);

ALTER TABLE public.shop_extra_openings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public reads extra openings of available shops"
  ON public.shop_extra_openings
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.public_shops ps
      WHERE ps.id = shop_extra_openings.shop_id
    )
  );

CREATE POLICY "Owners insert extra openings"
  ON public.shop_extra_openings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_shop_owner(shop_id));

CREATE POLICY "Owners update extra openings"
  ON public.shop_extra_openings
  FOR UPDATE TO authenticated
  USING (public.is_shop_owner(shop_id))
  WITH CHECK (public.is_shop_owner(shop_id));

CREATE POLICY "Owners delete extra openings"
  ON public.shop_extra_openings
  FOR DELETE TO authenticated
  USING (public.is_shop_owner(shop_id));

REVOKE ALL ON public.shop_extra_openings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shop_extra_openings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_extra_openings TO authenticated;

COMMENT ON TABLE public.shop_extra_openings IS
  'Datas avulsas em que o estabelecimento abre fora da escala semanal, com horário próprio para a equipe.';

-- Mesma regra do app: num dia extra, o horário do dia extra substitui a escala
-- semanal de quem tem pelo menos um dia de atendimento ativo.
CREATE OR REPLACE FUNCTION private.enforce_booking_availability()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_schedule public.barber_schedule%rowtype; v_extra public.shop_extra_openings%rowtype; v_start int; v_end int; v_work_start int; v_work_end int; v_duration int; v_clock timestamp;
BEGIN  IF NEW.historical_entry THEN
 IF auth.uid() IS NULL OR NOT (public.is_shop_owner(NEW.shop_id) OR public.is_booking_assignee(NEW.id) OR (public.is_shop_staff(NEW.shop_id) AND public.staff_barber_id(NEW.shop_id)=NEW.barber_id)) OR NEW.date>(now() at time zone 'America/Sao_Paulo')::date OR (NEW.date=(now() at time zone 'America/Sao_Paulo')::date AND NEW.time>(now() at time zone 'America/Sao_Paulo')::time) THEN RAISE EXCEPTION 'Registro retroativo inválido'; END IF; RETURN NEW; END IF;
  if new.status in ('cancelled','no_show') then return new; end if;
  if tg_op='UPDATE' and new.shop_id=old.shop_id and new.barber_id=old.barber_id and new.date=old.date and new.time=old.time
    and new.duration_minutes is not distinct from old.duration_minutes
    and old.status not in ('cancelled','no_show') then return new; end if;

  -- Serialize public and internal reservations for the same professional.
  perform pg_advisory_xact_lock(hashtextextended(new.barber_id::text,0));
  v_duration:=coalesce(new.duration_minutes,30);
  v_start:=(extract(epoch from new.time)/60)::int;
  v_end:=v_start+v_duration;
  if v_duration<=0 or v_end>1440 then raise exception 'Duração inválida para este horário.'; end if;
  if exists(select 1 from public.bookings b where b.archived_at is null and not b.historical_entry and b.id<>new.id and b.barber_id=new.barber_id and b.date=new.date
    and coalesce(b.status,'scheduled') not in ('cancelled','no_show')
    and (extract(epoch from b.time)/60)<v_end and v_start<(extract(epoch from b.time)/60)+coalesce(b.duration_minutes,30))
  then raise exception 'Esse horário acabou de ser reservado. Escolha outro horário.'; end if;

  -- Changing only the duration during a real attendance must not block adding
  -- services because the original start is now in the past.
  if tg_op='UPDATE' and new.shop_id=old.shop_id and new.barber_id=old.barber_id and new.date=old.date and new.time=old.time
    and old.status in ('in_progress','awaiting_payment') then return new; end if;

  v_clock:=clock_timestamp() at time zone 'America/Sao_Paulo';
  if new.date<v_clock::date or (new.date=v_clock::date and new.time<=v_clock::time) then
    raise exception 'Este horário já passou. Escolha um horário disponível.';
  end if;

  select * into v_extra from public.shop_extra_openings where shop_id=new.shop_id and opens_on=new.date;
  if v_extra.id is not null and exists(select 1 from public.barber_schedule where barber_id=new.barber_id and is_active) then
    v_work_start:=(extract(epoch from v_extra.start_time)/60)::int;
    v_work_end:=(extract(epoch from v_extra.end_time)/60)::int;
  else
    select * into v_schedule from public.barber_schedule where barber_id=new.barber_id
      and day_of_week=extract(dow from new.date)::int and is_active;
    if v_schedule.id is null then raise exception 'O profissional não atende neste dia.'; end if;
    v_work_start:=(extract(epoch from v_schedule.start_time)/60)::int;
    v_work_end:=(extract(epoch from v_schedule.end_time)/60)::int;
  end if;
  if v_start<v_work_start or v_end>v_work_end
    or mod(v_start-v_work_start,15)<>0 or extract(second from new.time)<>0 then
    raise exception 'Escolha um horário disponível dentro da jornada do profissional.';
  end if;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION private.enforce_booking_availability() FROM PUBLIC, anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
