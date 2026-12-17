-- Remove exact duplicate indexes identified by Supabase's performance advisor.
-- Keep one equivalent index for each access pattern.
DROP INDEX IF EXISTS public.orders_phone_created_idx;
DROP INDEX IF EXISTS public.products_active_category_created_idx;
