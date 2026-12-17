create extension if not exists pgcrypto;

create table if not exists public.marketing_campaigns (
 id uuid primary key default gen_random_uuid(), name text not null,
 coupon_code text not null unique,
 discount_type text not null check (discount_type in ('PERCENT','FIXED')),
 discount_value numeric(12,2) not null check (discount_value > 0),
 minimum_order numeric(12,2) not null default 0 check (minimum_order >= 0),
 maximum_discount numeric(12,2), usage_limit integer, usage_count integer not null default 0,
 starts_at timestamptz, ends_at timestamptz,
 market_codes text[] not null default array['IN']::text[],
 is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint marketing_campaigns_usage_check check (usage_limit is null or usage_limit >= 0),
 constraint marketing_campaigns_dates_check check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table if not exists public.newsletter_subscribers (
 id uuid primary key default gen_random_uuid(), email text not null unique,
 consented_at timestamptz not null default now(), consent_source text not null default 'storefront',
 is_subscribed boolean not null default true, unsubscribed_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.marketing_campaigns enable row level security;
alter table public.newsletter_subscribers enable row level security;
revoke all on public.marketing_campaigns from anon, authenticated;
revoke all on public.newsletter_subscribers from anon, authenticated;
grant all on public.marketing_campaigns to service_role;
grant all on public.newsletter_subscribers to service_role;
create index if not exists marketing_campaigns_active_dates_idx on public.marketing_campaigns (is_active, starts_at, ends_at);
create index if not exists newsletter_subscribers_status_idx on public.newsletter_subscribers (is_subscribed, created_at desc);
