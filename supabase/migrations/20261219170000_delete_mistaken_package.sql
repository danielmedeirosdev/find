-- Excluir pacote lançado por engano.
-- Só o dono, só sem pagamento nem ajuste de preço. Se o pacote já tem banhos
-- lançados ou atendimentos vinculados, eles vão para outro pacote ativo do
-- mesmo cliente e pet (p_move_to), que precisa ter sessões livres.
create or replace function public.delete_mistaken_package(p_package_id uuid, p_move_to uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pkg public.customer_packages;
  target public.customer_packages;
  moving_usages integer;
  moving_bookings integer;
begin
  select * into pkg from public.customer_packages where id = p_package_id for update;
  if not found or auth.uid() is null or not public.is_shop_owner(pkg.shop_id) then
    raise exception 'Sem permissão';
  end if;
  if exists (select 1 from public.financial_transactions where customer_package_id = pkg.id)
     or exists (select 1 from public.package_price_adjustments where customer_package_id = pkg.id) then
    raise exception 'Este pacote já tem pagamento registrado e não pode ser excluído.';
  end if;

  select count(*) into moving_usages from public.package_usages where customer_package_id = pkg.id;
  select count(*) into moving_bookings from public.bookings where customer_package_id = pkg.id;

  if moving_usages > 0 or moving_bookings > 0 or pkg.used_sessions > 0 then
    if p_move_to is null then
      raise exception 'Este pacote já tem banhos lançados. Escolha o pacote que vai ficar com eles.';
    end if;
    select * into target from public.customer_packages where id = p_move_to for update;
    if not found or target.id = pkg.id or target.shop_id <> pkg.shop_id
       or target.customer_id is distinct from pkg.customer_id
       or target.pet_id is distinct from pkg.pet_id
       or target.status <> 'active' then
      raise exception 'Escolha outro pacote ativo do mesmo cliente e pet.';
    end if;
    if target.total_sessions - target.used_sessions < greatest(moving_usages, pkg.used_sessions) then
      raise exception 'O outro pacote não tem sessões livres suficientes.';
    end if;

    update public.package_usages set customer_package_id = target.id where customer_package_id = pkg.id;
    update public.bookings set customer_package_id = target.id where customer_package_id = pkg.id;
    update public.customer_packages
       set used_sessions = target.used_sessions + greatest(moving_usages, pkg.used_sessions),
           status = case when target.used_sessions + greatest(moving_usages, pkg.used_sessions) >= target.total_sessions then 'exhausted' else target.status end
     where id = target.id;
  end if;

  delete from public.customer_packages where id = pkg.id;
end;
$$;

revoke all on function public.delete_mistaken_package(uuid, uuid) from public, anon;
grant execute on function public.delete_mistaken_package(uuid, uuid) to authenticated;

NOTIFY pgrst, 'reload schema';
