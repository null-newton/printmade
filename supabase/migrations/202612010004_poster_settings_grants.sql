-- The init migration relied on new tables being granted to the API roles automatically,
-- which this project does not do: logged-in users could not save designs at all. RLS
-- (the policies in 202612010001_init.sql) still limits each user to their own rows.
grant select, insert, update, delete on public.poster_settings to authenticated;
