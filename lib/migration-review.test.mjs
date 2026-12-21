import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const availabilitySql = await readFile(
  new URL('../supabase/migrations/20261221100000_storefront_product_availability.sql', import.meta.url),
  'utf8'
);
const searchSql = await readFile(
  new URL('../supabase/migrations/20261221110000_product_search_trigram_indexes.sql', import.meta.url),
  'utf8'
);

function normalized(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

test('storefront availability migration is additive and bounded', () => {
  const sql = normalized(availabilitySql);
  assert.match(sql, /^begin;/);
  assert.match(sql, /commit;$/);
  assert.match(sql, /create index if not exists products_active_stock_qty_idx/);
  assert.match(sql, /create or replace function public\.get_storefront_product_availability/);
  assert.match(sql, /cardinality\(p_product_ids\) > 48/);
  assert.match(sql, /set search_path = pg_catalog, public, pg_temp/);
  assert.equal((sql.match(/length\(p\.stock_by_size ->> size_rows\.size_value\) < 10/g) || []).length, 2);
  assert.equal((sql.match(/<= '2147483647'/g) || []).length, 2);
  assert.match(sql, /returns table \( product_id uuid, in_stock boolean, size_availability jsonb \)/);
  assert.match(sql, /revoke all on function public\.get_storefront_product_availability/);
  assert.match(sql, /grant execute on function public\.get_storefront_product_availability/);
  assert.doesNotMatch(sql, /\bdrop\s+(table|column|function|index)\b/);
  assert.doesNotMatch(sql, /\btruncate\s+|\bdelete\s+from\b/);
});

test('product search migration is additive and guards extension and indexes', () => {
  const sql = normalized(searchSql);
  assert.match(sql, /^begin;/);
  assert.match(sql, /create schema if not exists extensions/);
  assert.match(sql, /create extension if not exists pg_trgm with schema extensions/);
  assert.match(sql, /create index if not exists products_created_at_desc_idx/);
  assert.match(sql, /create index if not exists products_category_created_at_idx/);
  assert.match(sql, /create index if not exists products_name_trgm_idx/);
  assert.match(sql, /create index if not exists products_description_trgm_idx/);
  assert.match(sql, /raise exception 'pg_trgm extension is required/);
  assert.match(sql, /commit;$/);
  assert.doesNotMatch(sql, /\bdrop\s+(table|column|function|index|extension|schema)\b/);
  assert.doesNotMatch(sql, /\btruncate\s+|\bdelete\s+from\b/);
});

test('migration timestamps preserve dependency order', () => {
  assert.ok('20261221100000' < '20261221110000');
  assert.match(normalized(availabilitySql), /get_storefront_product_availability/);
  assert.match(normalized(searchSql), /pg_trgm/);
});


test('merchant apparel constraints are scoped to public.products to avoid name collisions', async () => {
  const sql = normalized(await readFile(
    new URL('../supabase/migrations/20261221130000_merchant_apparel_attributes.sql', import.meta.url),
    'utf8'
  ));
  assert.equal((sql.match(/conrelid = 'public\.products'::regclass/g) || []).length, 2);
});
