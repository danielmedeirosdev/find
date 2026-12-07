-- Apply only if rolling back this feature, after deploying the previous frontend.
-- No financial transactions, customers, pets or bookings are deleted.
begin;
drop function if exists public.management_returns(uuid);
drop function if exists public.record_management_expense(uuid,text,numeric,text,date,uuid);
drop function if exists public.management_finance(uuid,date,date);
drop function if exists public.tutor_summary(uuid,uuid);
drop view if exists public.management_package_cards;
drop view if exists public.management_receipts;
drop view if exists public.management_purchases;
drop view if exists public.management_bookings;
drop index if exists public.bookings_shop_customer_date_idx;
drop index if exists public.bookings_shop_pet_date_idx;
drop index if exists public.financial_booking_receipt_idx;
drop index if exists public.financial_package_receipt_idx;
drop index if exists public.financial_cash_date_idx;
drop index if exists public.customer_package_profile_idx;
commit;
