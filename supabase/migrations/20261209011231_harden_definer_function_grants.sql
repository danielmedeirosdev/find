-- Endurece permissões de funções SECURITY DEFINER apontadas pelo linter do
-- Supabase (0028/0029) e fixa search_path em helpers (0011).
--
-- Escopo deliberadamente conservador: nada que o site use sem login é tocado.
-- Ficam como estão (uso público legítimo):
--   * create_public_booking, finalize_public_booking, get_booking_receipt,
--     get_guest_review_eligibility, lookup_pet_customer, upsert_pet_customer,
--     create_pet_for_customer, submit_guest_review (agendamento/avaliação
--     sem login);
--   * is_shop_owner (usada em políticas RLS aplicadas ao papel public/anon,
--     ex.: reviews e no_show_policies; revogar quebraria a leitura pública);
--   * view public_booking_slots (expõe só horários ocupados ao agendamento
--     público; trocar para security_invoker exigiria acesso anon a bookings).

-- 1) Funções internas de indicação: só chamadas por outras funções
--    SECURITY DEFINER (rodam como owner) e pelas edge functions com
--    service_role. Nenhum cliente (logado ou não) deve chamá-las direto.
REVOKE EXECUTE ON FUNCTION public.attach_shop_referral(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.convert_shop_referral(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.ensure_referral_code(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_referral_owner(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_referral_event(text, uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attach_shop_referral(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.convert_shop_referral(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.ensure_referral_code(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.notify_referral_owner(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_referral_event(text, uuid, uuid, jsonb) TO service_role;

-- 2) Funções que só fazem sentido para usuário logado: tira anon/PUBLIC,
--    mantém authenticated (painel, políticas RLS de staff) e service_role.
REVOKE EXECUTE ON FUNCTION public.attach_my_referral(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_my_referral_overview() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.expire_my_expired_trial() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_booking_assignee(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_shop_staff(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.staff_barber_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_my_referral(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_referral_overview() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.expire_my_expired_trial() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_booking_assignee(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_shop_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.staff_barber_id(uuid) TO authenticated, service_role;

-- 3) Funções de trigger: o Postgres não checa EXECUTE ao disparar o trigger,
--    então revogar só fecha a exposição via /rest/v1/rpc.
REVOKE EXECUTE ON FUNCTION public.protect_barber_auth_link() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_shop_asaas_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_shop_billing_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_shops_ensure_referral_code() FROM PUBLIC, anon, authenticated;

-- 4) search_path fixo em helpers (só usam built-ins e tabelas public.*).
ALTER FUNCTION public.enforce_booking_pets_limit() SET search_path = public, pg_temp;
ALTER FUNCTION public.generate_referral_code() SET search_path = public, pg_temp;
ALTER FUNCTION public.normalize_referral_code(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.slugify(text) SET search_path = public, pg_temp;
