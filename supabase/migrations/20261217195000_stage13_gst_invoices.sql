-- Stage 13: GST tax invoice source for India orders.
-- Source only. Do not execute against Production without a verified backup and explicit approval.
-- Invoice generation is blocked unless the seller's GST identity and inclusive-price basis are configured.

alter table public.products
  add column if not exists hsn_code text,
  add column if not exists gst_rate numeric(5,2);

create sequence if not exists public.looper_leap_invoice_seq start with 1 increment by 1;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  order_id uuid not null unique references public.orders(id),
  seller_gstin text not null,
  seller_legal_name text not null,
  seller_address text not null,
  seller_state_code text not null,
  seller_pincode text not null,
  customer_state_code text not null,
  place_of_supply text not null,
  taxable_amount numeric(12,2) not null,
  cgst_amount numeric(12,2) not null default 0,
  sgst_amount numeric(12,2) not null default 0,
  igst_amount numeric(12,2) not null default 0,
  invoice_total numeric(12,2) not null,
  invoice_data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists invoices_created_at_idx on public.invoices(created_at desc);
alter table public.invoices enable row level security;
revoke all on public.invoices from anon, authenticated;
grant all on public.invoices to service_role;
grant usage, select on sequence public.looper_leap_invoice_seq to service_role;

create or replace function public.create_gst_invoice(
  p_order_id uuid,
  p_seller_gstin text,
  p_seller_legal_name text,
  p_seller_address text,
  p_seller_state_code text,
  p_seller_pincode text,
  p_customer_state_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_order public.orders%rowtype;
  v_existing public.invoices%rowtype;
  v_item jsonb;
  v_product_id uuid;
  v_lines jsonb := '[]'::jsonb;
  v_gross numeric(12,2);
  v_discount numeric(12,2);
  v_share numeric(12,2);
  v_taxable numeric(12,2);
  v_tax numeric(12,2);
  v_cgst numeric(12,2) := 0;
  v_sgst numeric(12,2) := 0;
  v_igst numeric(12,2) := 0;
  v_taxable_total numeric(12,2) := 0;
  v_invoice_total numeric(12,2) := 0;
  v_rate numeric(5,2);
  v_qty integer;
  v_hsn text;
  v_invoice_number text;
  v_fy_start integer;
  v_fy_label text;
  v_same_state boolean;
begin
  if p_seller_gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'
     or p_seller_legal_name is null or trim(p_seller_legal_name) = ''
     or p_seller_address is null or trim(p_seller_address) = ''
     or p_seller_state_code !~ '^[0-9]{2}$'
     or p_seller_pincode !~ '^[1-9][0-9]{5}$'
     or p_customer_state_code !~ '^[0-9]{2}$' then
    raise exception 'Seller GST identity or Indian place-of-supply details are invalid';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status not in ('Shipped','Delivered') then
    raise exception 'GST invoice can be issued only after dispatch';
  end if;

  select * into v_existing from public.invoices where order_id = p_order_id;
  if found then return to_jsonb(v_existing); end if;

  v_same_state := p_seller_state_code = p_customer_state_code;
  v_discount := greatest(coalesce(v_order.discount_amount,0),0);

  for v_item in select value from jsonb_array_elements(coalesce(v_order.items,'[]'::jsonb))
  loop
    v_qty := greatest(0,coalesce((v_item->>'quantity')::integer,0));
    if v_qty = 0 then continue; end if;
    v_product_id := (v_item->>'id')::uuid;
    v_hsn := coalesce(v_item->>'hsn_code','');
    v_rate := nullif(v_item->>'gst_rate','')::numeric;
    if v_hsn !~ '^[0-9]{4}([0-9]{2}){0,2}
    v_gross := round(coalesce((v_item->>'sale_price')::numeric,0) * v_qty,2);
    if v_gross <= 0 then raise exception 'Invoice line amount is invalid'; end if;
    -- Store prices are treated as GST-inclusive; tax is backed out of the discounted line value.
    v_share := case when coalesce(v_order.total_amount,0) + v_discount > 0
      then round(v_discount * v_gross / (coalesce((select sum((x->>'sale_price')::numeric * (x->>'quantity')::integer)
        from jsonb_array_elements(coalesce(v_order.items,'[]'::jsonb)) as e(x)),0)),2)
      else 0 end;
    v_gross := greatest(v_gross - v_share,0);
    v_taxable := case when v_rate = 0 then v_gross else round(v_gross * 100 / (100 + v_rate),2) end;
    v_tax := round(v_gross - v_taxable,2);
    if v_same_state then
      v_cgst := v_cgst + round(v_tax / 2,2);
      v_sgst := v_sgst + (v_tax - round(v_tax / 2,2));
    else
      v_igst := v_igst + v_tax;
    end if;
    v_taxable_total := v_taxable_total + v_taxable;
    v_invoice_total := v_invoice_total + v_gross;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'description',coalesce(v_item->>'name','Product'),
      'hsn_code',v_hsn,'gst_rate',v_rate,'size',coalesce(v_item->>'size',''),
      'quantity',v_qty,'unit_price',round(coalesce((v_item->>'sale_price')::numeric,0),2),
      'taxable_value',v_taxable,'cgst',case when v_same_state then round(v_tax/2,2) else 0 end,
      'sgst',case when v_same_state then v_tax-round(v_tax/2,2) else 0 end,
      'igst',case when not v_same_state then v_tax else 0 end,'line_total',v_gross
    ));
  end loop;

  if abs(v_invoice_total - coalesce(v_order.total_amount,0)) > 0.05 then
    raise exception 'GST invoice total does not reconcile with the paid order total';
  end if;

  v_fy_start := case when extract(month from current_date) >= 4 then extract(year from current_date)::integer else extract(year from current_date)::integer - 1 end;
  v_fy_label := v_fy_start::text || '-' || right((v_fy_start + 1)::text,2);
  v_invoice_number := 'LL/' || v_fy_label || '/' || lpad(nextval('public.looper_leap_invoice_seq')::text,6,'0');

  insert into public.invoices(
    invoice_number,order_id,seller_gstin,seller_legal_name,seller_address,seller_state_code,seller_pincode,
    customer_state_code,place_of_supply,taxable_amount,cgst_amount,sgst_amount,igst_amount,invoice_total,invoice_data
  ) values (
    v_invoice_number,p_order_id,p_seller_gstin,trim(p_seller_legal_name),trim(p_seller_address),p_seller_state_code,p_seller_pincode,
    p_customer_state_code,p_customer_state_code,v_taxable_total,v_cgst,v_sgst,v_igst,v_invoice_total,
    jsonb_build_object(
      'invoice_number',v_invoice_number,'invoice_date',now(),'currency','INR',
      'seller',jsonb_build_object('gstin',p_seller_gstin,'legal_name',trim(p_seller_legal_name),'address',trim(p_seller_address),'state_code',p_seller_state_code,'pincode',p_seller_pincode),
      'buyer',jsonb_build_object('name',v_order.customer_name,'email',v_order.email,'phone',v_order.phone,'address',v_order.address,'city',v_order.city,'state',v_order.state,'pincode',v_order.pincode,'state_code',p_customer_state_code),
      'place_of_supply',p_customer_state_code,'supply_type',case when v_same_state then 'Intra-state' else 'Inter-state' end,
      'lines',v_lines,'taxable_amount',v_taxable_total,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst,'invoice_total',v_invoice_total,
      'order_id',v_order.id,'payment_method',v_order.payment_method,'payment_status',v_order.payment_status
    )
  ) returning * into v_existing;
  return to_jsonb(v_existing);
end;
$function$;

revoke all on function public.create_gst_invoice(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_gst_invoice(uuid,text,text,text,text,text,text) to service_role;
 or v_rate is null then
      raise exception 'Order snapshot is missing verified HSN code or GST rate; do not derive tax from current product settings';
    end if;
    if v_rate < 0 or v_rate > 100 then raise exception 'Product GST rate is invalid'; end if;
    v_gross := round(coalesce((v_item->>'sale_price')::numeric,0) * v_qty,2);
    if v_gross <= 0 then raise exception 'Invoice line amount is invalid'; end if;
    -- Store prices are treated as GST-inclusive; tax is backed out of the discounted line value.
    v_share := case when coalesce(v_order.total_amount,0) + v_discount > 0
      then round(v_discount * v_gross / (coalesce((select sum((x->>'sale_price')::numeric * (x->>'quantity')::integer)
        from jsonb_array_elements(coalesce(v_order.items,'[]'::jsonb)) as e(x)),0)),2)
      else 0 end;
    v_gross := greatest(v_gross - v_share,0);
    v_taxable := case when v_rate = 0 then v_gross else round(v_gross * 100 / (100 + v_rate),2) end;
    v_tax := round(v_gross - v_taxable,2);
    if v_same_state then
      v_cgst := v_cgst + round(v_tax / 2,2);
      v_sgst := v_sgst + (v_tax - round(v_tax / 2,2));
    else
      v_igst := v_igst + v_tax;
    end if;
    v_taxable_total := v_taxable_total + v_taxable;
    v_invoice_total := v_invoice_total + v_gross;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'description',coalesce(v_item->>'name','Product'),
      'hsn_code',v_hsn,'gst_rate',v_rate,'size',coalesce(v_item->>'size',''),
      'quantity',v_qty,'unit_price',round(coalesce((v_item->>'sale_price')::numeric,0),2),
      'taxable_value',v_taxable,'cgst',case when v_same_state then round(v_tax/2,2) else 0 end,
      'sgst',case when v_same_state then v_tax-round(v_tax/2,2) else 0 end,
      'igst',case when not v_same_state then v_tax else 0 end,'line_total',v_gross
    ));
  end loop;

  if abs(v_invoice_total - coalesce(v_order.total_amount,0)) > 0.05 then
    raise exception 'GST invoice total does not reconcile with the paid order total';
  end if;

  v_fy_start := case when extract(month from current_date) >= 4 then extract(year from current_date)::integer else extract(year from current_date)::integer - 1 end;
  v_fy_label := v_fy_start::text || '-' || right((v_fy_start + 1)::text,2);
  v_invoice_number := 'LL/' || v_fy_label || '/' || lpad(nextval('public.looper_leap_invoice_seq')::text,6,'0');

  insert into public.invoices(
    invoice_number,order_id,seller_gstin,seller_legal_name,seller_address,seller_state_code,seller_pincode,
    customer_state_code,place_of_supply,taxable_amount,cgst_amount,sgst_amount,igst_amount,invoice_total,invoice_data
  ) values (
    v_invoice_number,p_order_id,p_seller_gstin,trim(p_seller_legal_name),trim(p_seller_address),p_seller_state_code,p_seller_pincode,
    p_customer_state_code,p_customer_state_code,v_taxable_total,v_cgst,v_sgst,v_igst,v_invoice_total,
    jsonb_build_object(
      'invoice_number',v_invoice_number,'invoice_date',now(),'currency','INR',
      'seller',jsonb_build_object('gstin',p_seller_gstin,'legal_name',trim(p_seller_legal_name),'address',trim(p_seller_address),'state_code',p_seller_state_code,'pincode',p_seller_pincode),
      'buyer',jsonb_build_object('name',v_order.customer_name,'email',v_order.email,'phone',v_order.phone,'address',v_order.address,'city',v_order.city,'state',v_order.state,'pincode',v_order.pincode,'state_code',p_customer_state_code),
      'place_of_supply',p_customer_state_code,'supply_type',case when v_same_state then 'Intra-state' else 'Inter-state' end,
      'lines',v_lines,'taxable_amount',v_taxable_total,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst,'invoice_total',v_invoice_total,
      'order_id',v_order.id,'payment_method',v_order.payment_method,'payment_status',v_order.payment_status
    )
  ) returning * into v_existing;
  return to_jsonb(v_existing);
end;
$function$;

revoke all on function public.create_gst_invoice(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_gst_invoice(uuid,text,text,text,text,text,text) to service_role;
 or v_rate is null then
      raise exception 'Order snapshot is missing a valid HSN code or GST rate; do not derive tax from current product settings';
    end if;
    if v_rate not in (0,0.1,0.25,1.5,3,5,6,12,18,28) then
      raise exception 'Product GST rate is invalid';
    end if;
    v_gross := round(coalesce((v_item->>'sale_price')::numeric,0) * v_qty,2);
    if v_gross <= 0 then raise exception 'Invoice line amount is invalid'; end if;
    -- Store prices are treated as GST-inclusive; tax is backed out of the discounted line value.
    v_share := case when coalesce(v_order.total_amount,0) + v_discount > 0
      then round(v_discount * v_gross / (coalesce((select sum((x->>'sale_price')::numeric * (x->>'quantity')::integer)
        from jsonb_array_elements(coalesce(v_order.items,'[]'::jsonb)) as e(x)),0)),2)
      else 0 end;
    v_gross := greatest(v_gross - v_share,0);
    v_taxable := case when v_rate = 0 then v_gross else round(v_gross * 100 / (100 + v_rate),2) end;
    v_tax := round(v_gross - v_taxable,2);
    if v_same_state then
      v_cgst := v_cgst + round(v_tax / 2,2);
      v_sgst := v_sgst + (v_tax - round(v_tax / 2,2));
    else
      v_igst := v_igst + v_tax;
    end if;
    v_taxable_total := v_taxable_total + v_taxable;
    v_invoice_total := v_invoice_total + v_gross;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'description',coalesce(v_item->>'name','Product'),
      'hsn_code',v_hsn,'gst_rate',v_rate,'size',coalesce(v_item->>'size',''),
      'quantity',v_qty,'unit_price',round(coalesce((v_item->>'sale_price')::numeric,0),2),
      'taxable_value',v_taxable,'cgst',case when v_same_state then round(v_tax/2,2) else 0 end,
      'sgst',case when v_same_state then v_tax-round(v_tax/2,2) else 0 end,
      'igst',case when not v_same_state then v_tax else 0 end,'line_total',v_gross
    ));
  end loop;

  if abs(v_invoice_total - coalesce(v_order.total_amount,0)) > 0.05 then
    raise exception 'GST invoice total does not reconcile with the paid order total';
  end if;

  v_fy_start := case when extract(month from current_date) >= 4 then extract(year from current_date)::integer else extract(year from current_date)::integer - 1 end;
  v_fy_label := v_fy_start::text || '-' || right((v_fy_start + 1)::text,2);
  v_invoice_number := 'LL/' || v_fy_label || '/' || lpad(nextval('public.looper_leap_invoice_seq')::text,6,'0');

  insert into public.invoices(
    invoice_number,order_id,seller_gstin,seller_legal_name,seller_address,seller_state_code,seller_pincode,
    customer_state_code,place_of_supply,taxable_amount,cgst_amount,sgst_amount,igst_amount,invoice_total,invoice_data
  ) values (
    v_invoice_number,p_order_id,p_seller_gstin,trim(p_seller_legal_name),trim(p_seller_address),p_seller_state_code,p_seller_pincode,
    p_customer_state_code,p_customer_state_code,v_taxable_total,v_cgst,v_sgst,v_igst,v_invoice_total,
    jsonb_build_object(
      'invoice_number',v_invoice_number,'invoice_date',now(),'currency','INR',
      'seller',jsonb_build_object('gstin',p_seller_gstin,'legal_name',trim(p_seller_legal_name),'address',trim(p_seller_address),'state_code',p_seller_state_code,'pincode',p_seller_pincode),
      'buyer',jsonb_build_object('name',v_order.customer_name,'email',v_order.email,'phone',v_order.phone,'address',v_order.address,'city',v_order.city,'state',v_order.state,'pincode',v_order.pincode,'state_code',p_customer_state_code),
      'place_of_supply',p_customer_state_code,'supply_type',case when v_same_state then 'Intra-state' else 'Inter-state' end,
      'lines',v_lines,'taxable_amount',v_taxable_total,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst,'invoice_total',v_invoice_total,
      'order_id',v_order.id,'payment_method',v_order.payment_method,'payment_status',v_order.payment_status
    )
  ) returning * into v_existing;
  return to_jsonb(v_existing);
end;
$function$;

revoke all on function public.create_gst_invoice(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_gst_invoice(uuid,text,text,text,text,text,text) to service_role;
 or v_rate is null then
      raise exception 'Order snapshot is missing verified HSN code or GST rate; do not derive tax from current product settings';
    end if;
    if v_rate < 0 or v_rate > 100 then raise exception 'Product GST rate is invalid'; end if;
    v_gross := round(coalesce((v_item->>'sale_price')::numeric,0) * v_qty,2);
    if v_gross <= 0 then raise exception 'Invoice line amount is invalid'; end if;
    -- Store prices are treated as GST-inclusive; tax is backed out of the discounted line value.
    v_share := case when coalesce(v_order.total_amount,0) + v_discount > 0
      then round(v_discount * v_gross / (coalesce((select sum((x->>'sale_price')::numeric * (x->>'quantity')::integer)
        from jsonb_array_elements(coalesce(v_order.items,'[]'::jsonb)) as e(x)),0)),2)
      else 0 end;
    v_gross := greatest(v_gross - v_share,0);
    v_taxable := case when v_rate = 0 then v_gross else round(v_gross * 100 / (100 + v_rate),2) end;
    v_tax := round(v_gross - v_taxable,2);
    if v_same_state then
      v_cgst := v_cgst + round(v_tax / 2,2);
      v_sgst := v_sgst + (v_tax - round(v_tax / 2,2));
    else
      v_igst := v_igst + v_tax;
    end if;
    v_taxable_total := v_taxable_total + v_taxable;
    v_invoice_total := v_invoice_total + v_gross;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,'description',coalesce(v_item->>'name','Product'),
      'hsn_code',v_hsn,'gst_rate',v_rate,'size',coalesce(v_item->>'size',''),
      'quantity',v_qty,'unit_price',round(coalesce((v_item->>'sale_price')::numeric,0),2),
      'taxable_value',v_taxable,'cgst',case when v_same_state then round(v_tax/2,2) else 0 end,
      'sgst',case when v_same_state then v_tax-round(v_tax/2,2) else 0 end,
      'igst',case when not v_same_state then v_tax else 0 end,'line_total',v_gross
    ));
  end loop;

  if abs(v_invoice_total - coalesce(v_order.total_amount,0)) > 0.05 then
    raise exception 'GST invoice total does not reconcile with the paid order total';
  end if;

  v_fy_start := case when extract(month from current_date) >= 4 then extract(year from current_date)::integer else extract(year from current_date)::integer - 1 end;
  v_fy_label := v_fy_start::text || '-' || right((v_fy_start + 1)::text,2);
  v_invoice_number := 'LL/' || v_fy_label || '/' || lpad(nextval('public.looper_leap_invoice_seq')::text,6,'0');

  insert into public.invoices(
    invoice_number,order_id,seller_gstin,seller_legal_name,seller_address,seller_state_code,seller_pincode,
    customer_state_code,place_of_supply,taxable_amount,cgst_amount,sgst_amount,igst_amount,invoice_total,invoice_data
  ) values (
    v_invoice_number,p_order_id,p_seller_gstin,trim(p_seller_legal_name),trim(p_seller_address),p_seller_state_code,p_seller_pincode,
    p_customer_state_code,p_customer_state_code,v_taxable_total,v_cgst,v_sgst,v_igst,v_invoice_total,
    jsonb_build_object(
      'invoice_number',v_invoice_number,'invoice_date',now(),'currency','INR',
      'seller',jsonb_build_object('gstin',p_seller_gstin,'legal_name',trim(p_seller_legal_name),'address',trim(p_seller_address),'state_code',p_seller_state_code,'pincode',p_seller_pincode),
      'buyer',jsonb_build_object('name',v_order.customer_name,'email',v_order.email,'phone',v_order.phone,'address',v_order.address,'city',v_order.city,'state',v_order.state,'pincode',v_order.pincode,'state_code',p_customer_state_code),
      'place_of_supply',p_customer_state_code,'supply_type',case when v_same_state then 'Intra-state' else 'Inter-state' end,
      'lines',v_lines,'taxable_amount',v_taxable_total,'cgst',v_cgst,'sgst',v_sgst,'igst',v_igst,'invoice_total',v_invoice_total,
      'order_id',v_order.id,'payment_method',v_order.payment_method,'payment_status',v_order.payment_status
    )
  ) returning * into v_existing;
  return to_jsonb(v_existing);
end;
$function$;

revoke all on function public.create_gst_invoice(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_gst_invoice(uuid,text,text,text,text,text,text) to service_role;
