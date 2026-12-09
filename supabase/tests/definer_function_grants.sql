-- Regressão de permissões de funções SECURITY DEFINER.
-- Rodar após aplicar todas as migrações. Todas as colunas devem ser true.

-- Funções internas de indicação: só service_role.
SELECT
  NOT has_function_privilege('anon', 'public.convert_shop_referral(uuid)', 'EXECUTE') AS anon_no_convert,
  NOT has_function_privilege('authenticated', 'public.convert_shop_referral(uuid)', 'EXECUTE') AS auth_no_convert,
  has_function_privilege('service_role', 'public.convert_shop_referral(uuid)', 'EXECUTE') AS service_convert,
  NOT has_function_privilege('authenticated', 'public.notify_referral_owner(uuid, text, text, text)', 'EXECUTE') AS auth_no_notify,
  NOT has_function_privilege('authenticated', 'public.record_referral_event(text, uuid, uuid, jsonb)', 'EXECUTE') AS auth_no_record;

-- Funções de usuário logado: sem anon, com authenticated.
SELECT
  NOT has_function_privilege('anon', 'public.get_my_referral_overview()', 'EXECUTE') AS anon_no_overview,
  has_function_privilege('authenticated', 'public.get_my_referral_overview()', 'EXECUTE') AS auth_overview,
  NOT has_function_privilege('anon', 'public.is_shop_staff(uuid)', 'EXECUTE') AS anon_no_is_staff,
  has_function_privilege('authenticated', 'public.is_shop_staff(uuid)', 'EXECUTE') AS auth_is_staff;

-- Fluxo público continua liberado (não pode regredir).
SELECT
  has_function_privilege('anon', 'public.is_shop_owner(uuid)', 'EXECUTE') AS anon_is_owner_for_public_policies,
  has_function_privilege('anon', 'public.lookup_pet_customer(uuid, text)', 'EXECUTE') AS anon_lookup,
  has_function_privilege('anon', 'public.submit_guest_review(uuid, text, smallint, text)', 'EXECUTE') AS anon_review,
  has_table_privilege('anon', 'public.public_booking_slots', 'SELECT') AS anon_slots;
