-- This project does not grant new tables to the API roles automatically, so the Edge
-- Functions (service_role) could not read or write shop_orders.
grant select, insert, update on public.shop_orders to service_role;
