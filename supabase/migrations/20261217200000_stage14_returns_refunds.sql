-- Stage 14: India customer returns and auditable refund settlement records.
-- Source only. Do not execute on Production without separate explicit approval.
-- This migration does not call Razorpay or move money.
alter table public.order_returns
  add column if not exists refund_amount numeric(12,2),
  add column if not exists refund_method text,
  add column if not exists refund_reference text,
  add column if not exists refund_note text,
  add column if not exists refund_processed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- One return workflow per order prevents duplicate requests and concurrent double-refund records.
create unique index if not exists order_returns_order_id_unique
  on public.order_returns(order_id) where order_id is not null;
create unique index if not exists order_returns_refund_reference_unique
  on public.order_returns(refund_reference) where refund_reference is not null;

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.order_returns'::regclass
      and conname = 'order_returns_refund_method_check'
  ) then
    alter table public.order_returns
      add constraint order_returns_refund_method_check
      check (refund_method is null or refund_method in ('RAZORPAY','BANK_TRANSFER','UPI','COD_MANUAL')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.order_returns'::regclass
      and conname = 'order_returns_refund_data_check'
  ) then
    alter table public.order_returns
      add constraint order_returns_refund_data_check
      check (status <> 'Refunded' or
        (refund_amount > 0 and refund_method is not null and refund_reference is not null
         and length(refund_reference) between 4 and 100 and refund_processed_at is not null)) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.order_returns'::regclass
      and conname = 'order_returns_refund_amount_check'
  ) then
    alter table public.order_returns
      add constraint order_returns_refund_amount_check
      check (refund_amount is null or refund_amount > 0) not valid;
  end if;
end $migration$;

comment on column public.order_returns.refund_reference is
  'Externally completed refund/settlement reference. Recording this value never initiates a payment.';
comment on column public.order_returns.refund_processed_at is
  'Admin-recorded time when the external refund settlement was confirmed.';
