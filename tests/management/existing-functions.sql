CREATE OR REPLACE FUNCTION public.can_manage_shop_operations(p_shop_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 RETURN EXISTS(SELECT 1 FROM public.barbers WHERE shop_id=p_shop_id AND user_id=auth.uid() AND can_manage_operations);
END $function$;

CREATE OR REPLACE FUNCTION public.is_shop_owner(p_shop_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM shops
    WHERE id = p_shop_id AND owner_user_id = auth.uid()
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_shop_staff(p_shop_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.barbers
    WHERE shop_id = p_shop_id
      AND user_id = auth.uid()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.receive_booking_payment(p_booking_id uuid, p_amount numeric, p_method text, p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE b bookings%rowtype; paid numeric; existing financial_transactions%rowtype;
BEGIN
 SELECT * INTO b FROM bookings WHERE id=p_booking_id FOR UPDATE;
 IF auth.uid() IS NULL OR b.id IS NULL OR NOT is_shop_owner(b.shop_id) THEN RAISE EXCEPTION 'Somente o responsável pode registrar recebimentos'; END IF;
 IF p_request_id IS NULL OR p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR round(p_amount,2)<>p_amount OR p_method IS NULL OR p_method NOT IN ('pix','cartao','dinheiro') THEN RAISE EXCEPTION 'Pagamento inválido'; END IF;
 SELECT * INTO existing FROM financial_transactions WHERE payment_request_id=p_request_id;
 IF existing.id IS NOT NULL THEN
   IF existing.booking_id<>b.id OR existing.amount<>p_amount OR existing.payment_method<>p_method THEN RAISE EXCEPTION 'Operação já utilizada'; END IF;
   RETURN;
 END IF;
 IF b.status<>'completed' OR b.amount_due IS NULL THEN RAISE EXCEPTION 'Atendimento sem cobrança pendente'; END IF;
 SELECT coalesce(sum(amount),0) INTO paid FROM financial_transactions WHERE booking_id=b.id AND type='entrada';
 IF p_amount>b.amount_due-paid THEN RAISE EXCEPTION 'O valor supera o saldo pendente. Atualize a tela.'; END IF;
 INSERT INTO financial_transactions(shop_id,booking_id,type,description,amount,payment_method,payment_request_id)
 VALUES(b.shop_id,b.id,'entrada','Recebimento - '||b.client_name,p_amount,p_method,p_request_id);
END; $function$;

CREATE OR REPLACE FUNCTION public.receive_package_payment(p_package_id uuid, p_amount numeric, p_method text, p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cp customer_packages%rowtype; paid numeric; existing financial_transactions%rowtype;
BEGIN
 SELECT * INTO cp FROM customer_packages WHERE id=p_package_id FOR UPDATE;
 IF auth.uid() IS NULL OR cp.id IS NULL OR NOT is_shop_owner(cp.shop_id) THEN RAISE EXCEPTION 'Sem permissão';END IF;
 IF p_request_id IS NULL OR p_amount IS NULL OR p_amount<=0 OR p_amount::text IN ('NaN','Infinity','-Infinity') OR round(p_amount,2)<>p_amount OR p_method IS NULL OR p_method NOT IN ('pix','cartao','dinheiro') THEN RAISE EXCEPTION 'Pagamento inválido';END IF;
 SELECT * INTO existing FROM financial_transactions WHERE payment_request_id=p_request_id;
 IF existing.id IS NOT NULL THEN
  IF existing.customer_package_id IS DISTINCT FROM cp.id OR existing.amount<>p_amount OR existing.payment_method<>p_method THEN RAISE EXCEPTION 'Operação já utilizada';END IF;RETURN;
 END IF;
 SELECT coalesce(sum(amount),0) INTO paid FROM financial_transactions WHERE customer_package_id=cp.id AND type='entrada';
 IF cp.sale_amount IS NULL OR p_amount>cp.sale_amount-paid THEN RAISE EXCEPTION 'Valor maior que o saldo ou pacote antigo sem cobrança definida';END IF;
 INSERT INTO financial_transactions(shop_id,customer_package_id,type,description,amount,payment_method,payment_request_id) VALUES(cp.shop_id,cp.id,'entrada','Recebimento de pacote',p_amount,p_method,p_request_id);
END;$function$;

CREATE OR REPLACE FUNCTION public.receive_package_payment_with_total(p_package_id uuid, p_total numeric, p_amount numeric, p_method text, p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cp public.customer_packages%rowtype; paid numeric; existing public.financial_transactions%rowtype;
BEGIN
  IF auth.uid() IS NULL OR p_package_id IS NULL THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  SELECT * INTO cp FROM public.customer_packages WHERE id = p_package_id FOR UPDATE;
  IF cp.id IS NULL OR NOT public.is_shop_owner(cp.shop_id) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  IF p_request_id IS NULL OR p_total IS NULL OR p_total < 0 OR p_total > 999999.99
    OR p_total::text IN ('NaN','Infinity','-Infinity') OR round(p_total,2) <> p_total
    OR p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN','Infinity','-Infinity')
    OR round(p_amount,2) <> p_amount OR p_method NOT IN ('pix','cartao','dinheiro') THEN
    RAISE EXCEPTION 'Confira o total e o valor recebido';
  END IF;
  SELECT * INTO existing FROM public.financial_transactions WHERE payment_request_id = p_request_id;
  IF existing.id IS NOT NULL THEN
    IF existing.customer_package_id IS DISTINCT FROM cp.id OR existing.amount <> p_amount
      OR existing.payment_method <> p_method THEN RAISE EXCEPTION 'Operação já utilizada'; END IF;
    RETURN;
  END IF;
  IF cp.sale_amount IS NULL THEN RAISE EXCEPTION 'Pacote antigo sem cobrança definida'; END IF;
  SELECT coalesce(sum(amount),0) INTO paid FROM public.financial_transactions
    WHERE customer_package_id = cp.id AND type = 'entrada';
  IF p_total < paid + p_amount THEN RAISE EXCEPTION 'O total não pode ser menor que o valor já recebido'; END IF;
  IF p_total <> cp.sale_amount THEN
    UPDATE public.customer_packages SET sale_amount = p_total WHERE id = cp.id;
    INSERT INTO public.package_price_adjustments
      (shop_id,customer_package_id,previous_amount,new_amount,changed_by)
      VALUES (cp.shop_id,cp.id,cp.sale_amount,p_total,auth.uid());
  END IF;
  PERFORM public.receive_package_payment(p_package_id,p_amount,p_method,p_request_id);
END; $function$;

