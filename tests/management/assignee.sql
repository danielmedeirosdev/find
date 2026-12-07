CREATE OR REPLACE FUNCTION public.is_booking_assignee(p_booking_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 RETURN EXISTS(SELECT 1 FROM public.bookings b JOIN public.barbers br ON br.shop_id=b.shop_id
 WHERE b.id=p_booking_id AND br.user_id=auth.uid() AND (br.id=b.barber_id OR br.can_manage_operations));
END $function$
;
