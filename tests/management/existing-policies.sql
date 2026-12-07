CREATE POLICY "Staff read own barber profile" ON public.barbers AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "dono gerencia barbers" ON public.barbers AS PERMISSIVE FOR ALL TO authenticated USING ((shop_id IN ( SELECT shops.id
   FROM shops
  WHERE (shops.owner_user_id = ( SELECT auth.uid() AS uid)))));
CREATE POLICY "staff atualiza proprio perfil" ON public.barbers AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
CREATE POLICY staff_read_team_for_scheduling ON public.barbers AS PERMISSIVE FOR SELECT TO authenticated USING (is_shop_staff(shop_id));
CREATE POLICY "Owners manage booking pets" ON public.booking_pets AS PERMISSIVE FOR ALL TO public USING ((EXISTS ( SELECT 1
   FROM bookings b
  WHERE ((b.id = booking_pets.booking_id) AND is_shop_owner(b.shop_id))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM bookings b
  WHERE ((b.id = booking_pets.booking_id) AND is_shop_owner(b.shop_id)))));
CREATE POLICY "staff le booking pets" ON public.booking_pets AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (bookings b
     JOIN barbers br ON ((br.id = b.barber_id)))
  WHERE ((b.id = booking_pets.booking_id) AND (br.user_id = auth.uid())))));
CREATE POLICY "Logged clients read own booking services" ON public.booking_services AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM bookings bk
  WHERE ((bk.id = booking_services.booking_id) AND (bk.client_id = auth.uid())))));
CREATE POLICY "Owners manage own booking services" ON public.booking_services AS PERMISSIVE FOR ALL TO public USING ((EXISTS ( SELECT 1
   FROM bookings bk
  WHERE ((bk.id = booking_services.booking_id) AND is_shop_owner(bk.shop_id))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM bookings bk
  WHERE ((bk.id = booking_services.booking_id) AND is_shop_owner(bk.shop_id)))));
CREATE POLICY "staff le booking services" ON public.booking_services AS PERMISSIVE FOR SELECT TO authenticated USING (is_booking_assignee(booking_id));
CREATE POLICY staff_insert_booking_services_own_shop ON public.booking_services AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((EXISTS ( SELECT 1
   FROM (bookings bk
     JOIN barbers staff ON (((staff.shop_id = bk.shop_id) AND (staff.user_id = ( SELECT auth.uid() AS uid)))))
  WHERE (bk.id = booking_services.booking_id))) AND (EXISTS ( SELECT 1
   FROM (services svc
     JOIN bookings bk ON ((bk.shop_id = svc.shop_id)))
  WHERE ((bk.id = booking_services.booking_id) AND (svc.id = booking_services.service_id))))));
CREATE POLICY "dono le bookings da sua loja" ON public.bookings AS PERMISSIVE FOR SELECT TO public USING ((shop_id IN ( SELECT shops.id
   FROM shops
  WHERE (shops.owner_user_id = auth.uid()))));
CREATE POLICY shop_owner_insert_own_bookings ON public.bookings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM shops s
  WHERE ((s.id = bookings.shop_id) AND (s.owner_user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "staff le proprios bookings" ON public.bookings AS PERMISSIVE FOR SELECT TO authenticated USING (is_booking_assignee(id));
CREATE POLICY staff_insert_bookings_own_shop ON public.bookings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((EXISTS ( SELECT 1
   FROM barbers staff
  WHERE ((staff.user_id = ( SELECT auth.uid() AS uid)) AND (staff.shop_id = bookings.shop_id)))) AND (EXISTS ( SELECT 1
   FROM barbers assigned
  WHERE ((assigned.id = bookings.barber_id) AND (assigned.shop_id = bookings.shop_id))))));
CREATE POLICY staff_read_shop_bookings_for_scheduling ON public.bookings AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM barbers own
  WHERE ((own.user_id = ( SELECT auth.uid() AS uid)) AND (own.shop_id = bookings.shop_id)))));
CREATE POLICY "Owners manage customer packages" ON public.customer_packages AS PERMISSIVE FOR ALL TO public USING (is_shop_owner(shop_id)) WITH CHECK (is_shop_owner(shop_id));
CREATE POLICY operations_staff_read_packages ON public.customer_packages AS PERMISSIVE FOR SELECT TO authenticated USING (can_manage_shop_operations(shop_id));
CREATE POLICY "dono gerencia financeiro" ON public.financial_transactions AS PERMISSIVE FOR ALL TO public USING ((shop_id IN ( SELECT shops.id
   FROM shops
  WHERE (shops.owner_user_id = auth.uid()))));
CREATE POLICY "Owners manage pets" ON public.pets AS PERMISSIVE FOR ALL TO public USING (is_shop_owner(shop_id)) WITH CHECK (is_shop_owner(shop_id));
CREATE POLICY operations_staff_manage ON public.pets AS PERMISSIVE FOR ALL TO authenticated USING (can_manage_shop_operations(shop_id)) WITH CHECK (can_manage_shop_operations(shop_id));
CREATE POLICY "staff le pets da loja" ON public.pets AS PERMISSIVE FOR SELECT TO authenticated USING (is_shop_staff(shop_id));
CREATE POLICY staff_insert_shop_pets ON public.pets AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((is_shop_staff(shop_id) AND (EXISTS ( SELECT 1
   FROM shop_customers c
  WHERE ((c.id = pets.customer_id) AND (c.shop_id = pets.shop_id))))));
CREATE POLICY "Owners manage service packages" ON public.service_packages AS PERMISSIVE FOR ALL TO public USING (is_shop_owner(shop_id)) WITH CHECK (is_shop_owner(shop_id));
CREATE POLICY "Public read active service packages" ON public.service_packages AS PERMISSIVE FOR SELECT TO anon,authenticated USING ((active AND (EXISTS ( SELECT 1
   FROM public_shops ps
  WHERE (ps.id = service_packages.shop_id)))));
CREATE POLICY operations_staff_manage ON public.service_packages AS PERMISSIVE FOR ALL TO authenticated USING (can_manage_shop_operations(shop_id)) WITH CHECK (can_manage_shop_operations(shop_id));
CREATE POLICY "Public can read services of active shops" ON public.services AS PERMISSIVE FOR SELECT TO anon,authenticated USING ((EXISTS ( SELECT 1
   FROM public_shops ps
  WHERE (ps.id = services.shop_id))));
CREATE POLICY "dono gerencia services" ON public.services AS PERMISSIVE FOR ALL TO authenticated USING ((shop_id IN ( SELECT shops.id
   FROM shops
  WHERE (shops.owner_user_id = ( SELECT auth.uid() AS uid)))));
CREATE POLICY operations_staff_manage ON public.services AS PERMISSIVE FOR ALL TO authenticated USING (can_manage_shop_operations(shop_id)) WITH CHECK (can_manage_shop_operations(shop_id));
CREATE POLICY "Owners manage shop customers" ON public.shop_customers AS PERMISSIVE FOR ALL TO public USING (is_shop_owner(shop_id)) WITH CHECK (is_shop_owner(shop_id));
CREATE POLICY operations_staff_manage ON public.shop_customers AS PERMISSIVE FOR ALL TO authenticated USING (can_manage_shop_operations(shop_id)) WITH CHECK (can_manage_shop_operations(shop_id));
CREATE POLICY "staff le clientes da loja" ON public.shop_customers AS PERMISSIVE FOR SELECT TO authenticated USING (is_shop_staff(shop_id));
CREATE POLICY staff_insert_shop_customers ON public.shop_customers AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_shop_staff(shop_id));
CREATE POLICY "Owners can delete own shop" ON public.shops AS PERMISSIVE FOR DELETE TO public USING ((owner_user_id = auth.uid()));
CREATE POLICY "dono edita sua loja" ON public.shops AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = owner_user_id));
CREATE POLICY "staff le sua loja" ON public.shops AS PERMISSIVE FOR SELECT TO authenticated USING (is_shop_staff(id));
