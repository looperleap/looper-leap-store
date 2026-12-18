-- Stage 01 security: optimistic concurrency for Admin product gallery edits.
-- Source migration only. Apply only to an isolated non-Production database after review.
create or replace function public.update_product_image_gallery(
  p_product_id uuid,
  p_expected_image_url text,
  p_expected_image_urls text[],
  p_new_image_urls text[]
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_product public.products%rowtype;
begin
  if p_product_id is null or p_new_image_urls is null
     or cardinality(p_new_image_urls) > 8
     or cardinality(p_new_image_urls) <> (
       select count(distinct u.url) from unnest(p_new_image_urls) as u(url)
     )
     or exists (
       select 1 from unnest(p_new_image_urls) as u(url)
       where u.url is null or length(trim(u.url))=0 or length(u.url)>2048
     ) then
    raise exception 'Invalid product gallery image list';
  end if;

  select * into v_product from public.products where id=p_product_id for update;
  if not found then raise exception 'Product not found'; end if;

  if v_product.image_url is distinct from p_expected_image_url
     or coalesce(v_product.image_urls, '{}'::text[]) is distinct from coalesce(p_expected_image_urls, '{}'::text[]) then
    raise exception 'PRODUCT_GALLERY_CONFLICT: Product gallery changed concurrently; refresh and retry';
  end if;

  update public.products
    set image_urls=p_new_image_urls,
        image_url=case when cardinality(p_new_image_urls)>0 then p_new_image_urls[1] else null end
    where id=p_product_id
    returning * into v_product;

  return jsonb_build_object('id',v_product.id,'slug',v_product.slug,
    'image_url',v_product.image_url,'image_urls',v_product.image_urls);
end;
$function$;

revoke all on function public.update_product_image_gallery(uuid,text,text[],text[]) from public,anon,authenticated;
grant execute on function public.update_product_image_gallery(uuid,text,text[],text[]) to service_role;
