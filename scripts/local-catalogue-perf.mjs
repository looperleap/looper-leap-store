#!/usr/bin/env node
/**
 * Local-only synthetic catalogue benchmark.
 * Requires a dedicated loopback PostgreSQL database named looper_perf_*.
 * Never creates a database, applies migrations, or contacts hosted Supabase.
 */
import { spawn, spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';

const PROFILES = [1000, 10000, 100000];
function fail(message) { console.error('ERROR: ' + message); process.exit(2); }
function connection() {
  const raw = process.env.PERF_DATABASE_URL;
  if (!raw) fail('Set PERF_DATABASE_URL to a dedicated disposable local PostgreSQL database.');
  let url;
  try { url = new URL(raw); } catch { fail('PERF_DATABASE_URL is invalid.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) fail('Only PostgreSQL URLs are accepted.');
  const host = (url.hostname || '').toLowerCase();
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) fail('Refusing non-loopback database host.');
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!/^looper_perf_[a-z0-9_]+$/i.test(database)) fail('Database name must start with looper_perf_ and be disposable.');
  return { PGHOST: host, PGPORT: url.port || '5432', PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: database, PGSSLMODE: 'disable' };
}
let env;
function psql(statement) {
  const result = spawnSync('psql', ['-X','-qAt','-v','ON_ERROR_STOP=1','-c',statement], {
    env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || 'psql exited ' + result.status).trim());
  return result.stdout.trim();
}
function psqlAsync(statement) {
 return new Promise((resolve,reject)=>{
  const child=spawn('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',statement],{env:{...process.env,...env}});
  let stdout='',stderr='';
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  child.stdout.on('data',chunk=>stdout+=chunk); child.stderr.on('data',chunk=>stderr+=chunk);
  child.on('error',reject); child.on('close',code=>code===0?resolve(stdout.trim()):reject(new Error((stderr||'psql exited '+code).trim())));
 });
}
const percentile = (values, p) => {
  const sorted = [...values].sort((a,b)=>a-b);
  return Number(sorted[Math.max(0, Math.ceil(p*sorted.length)-1)].toFixed(2));
};
const summarize = values => values.length ? ({ samples: values.length, p50_ms: percentile(values,.50),
  p95_ms: percentile(values,.95), p99_ms: percentile(values,.99),
  min_ms: Number(Math.min(...values).toFixed(2)), max_ms: Number(Math.max(...values).toFixed(2)) })
  : ({ samples: 0, p50_ms: null, p95_ms: null, p99_ms: null, min_ms: null, max_ms: null });
const timed = statement => { const start=performance.now(); psql(statement); return performance.now()-start; };

if (process.argv.includes('--self-test')) {
  const stats=summarize([1,2,3,4,5,6,7,8,9,10]);
  if (stats.p50_ms!==5 || stats.p95_ms!==10 || stats.p99_ms!==10) fail('Percentile self-test failed.');
  console.log('PASS: local performance harness percentile self-test');
  process.exit(0);
}
if (process.argv.includes('--help')) {
  console.log('Local-only benchmark. Requires PERF_DATABASE_URL for a disposable loopback database named looper_perf_*. The complete schema must already exist; this harness never runs migrations.');
  process.exit(0);
}
env = connection();
const required=psql("select (case when to_regclass('public.products') is not null then '1' else '0' end)||(case when to_regclass('public.storefront_products') is not null then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='stock_by_size') then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='image_urls') then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='color') then '1' else '0' end)");
if (required!=='11111') fail('Required schema is incomplete. Prepare a separate disposable database first; this harness does not run migrations.');

const prefix='llperf_'+randomUUID().replaceAll('-','')+'_';
// Refuse a generated prefix collision before inserting any synthetic rows.
if (psql("select count(*) from public.products where left(slug,"+prefix.length+")='"+prefix+"'") !== '0') fail('Generated benchmark slug prefix already exists; refusing to modify existing rows.');
const scenarios={
 listing:p=>"select id,name,slug,category,mrp,sale_price,sizes,image_url,image_urls from public.storefront_products where left(slug,length('" + p + "'))='"+p+"' and is_active order by created_at desc limit 24",
 category:p=>"select id,name,slug,category from public.storefront_products where left(slug,length('" + p + "'))='"+p+"' and category='Baby' and is_active order by created_at desc limit 24",
 search:p=>"select id,name,slug from public.storefront_products where left(slug,length('" + p + "'))='"+p+"' and name ilike '%infant cotton%' and is_active limit 24",
 detail:p=>"select id,name,slug,description,mrp,sale_price,sizes,image_url,image_urls,color,gender,age_group from public.storefront_products where slug='"+p+"000001' and is_active limit 1",
 inventory:p=>"select id,stock_qty,stock_by_size from public.products where left(slug,length('" + p + "'))='"+p+"' and is_active order by stock_qty asc limit 24",
 mock_checkout_read:p=>"select id,slug,stock_qty,stock_by_size from public.products where slug='"+p+"000001' and is_active limit 1"
};
const report={database:env.PGDATABASE,host:env.PGHOST,generated_at:new Date().toISOString(),seed_prefix:prefix,
 safety:'loopback disposable database only; synthetic records only; scoped cleanup',profiles:[]};
try {
 for (const count of [1000,10000,100000]) {
  const profile=prefix+count+'_';
  const importStart=performance.now();
  psql("insert into public.products (name,slug,category,description,mrp,sale_price,stock_qty,sizes,stock_by_size,image_url,image_urls,is_active,color,gender,age_group,item_group_id,product_type,google_product_category) select 'Perf infant cotton product '||lpad(g::text,6,'0'),'"+profile+"'||lpad(g::text,6,'0'),(array['Baby','Boys','Girls','Maternity'])[((g-1)%4)+1],'Synthetic combed cotton infant apparel product for catalogue search',899,699,24,array['6-9M','9-12M','12-18M','18-24M'],'{\"6-9M\":6,\"9-12M\":6,\"12-18M\":6,\"18-24M\":6}'::jsonb,'https://example.invalid/perf/'||g||'.jpg',array['https://example.invalid/perf/'||g||'-1.jpg','https://example.invalid/perf/'||g||'-2.jpg'],(g%17<>0),(array['Blue','Green','White','Pink'])[((g-1)%4)+1],'unisex','infant','PERF-GROUP-'||g,'Infant clothing','Apparel & Accessories > Clothing' from generate_series(1,"+count+") g on conflict(slug) do nothing");
  const importMs=performance.now()-importStart;
  psql('analyze public.products');
  const measured={};
  for (const [name,makeQuery] of Object.entries(scenarios)) {
   const statement=makeQuery(profile), samples=[]; let plan=null, errors=0;
   for(let i=0;i<10;i++){
    if(i===0){const raw=psql('explain (analyze,buffers,format json) '+statement);try{plan=JSON.parse(raw);}catch{plan=raw;}}
    try { samples.push(timed(statement)); } catch { errors += 1; }
   }
   const mean=samples.length ? samples.reduce((a,b)=>a+b,0)/samples.length : 0;
   measured[name]={...summarize(samples),successes:samples.length,errors,error_rate_pct:Number((errors/10*100).toFixed(2)),
    throughput_ops_sec:mean?Number((samples.length/((samples.reduce((a,b)=>a+b,0))/1000)).toFixed(2)):0,query_plan:plan};
  }
  const concurrentStart=performance.now();
  const concurrent=await Promise.all(Array.from({length:20},async()=>{const start=performance.now();try{await psqlAsync(scenarios.listing(profile));return {ms:performance.now()-start,error:false};}catch{return {ms:performance.now()-start,error:true};}}));
  const concurrentDuration=performance.now()-concurrentStart;
  const concurrentTimes=concurrent.filter(x=>!x.error).map(x=>x.ms);
  const concurrentErrors=concurrent.filter(x=>x.error).length;
  const indexSizes=psql("select coalesce(json_object_agg(indexrelname,pg_size_pretty(index_size)),'{}'::json) from (select indexrelname,pg_relation_size(indexrelid) index_size from pg_stat_user_indexes where schemaname='public' and relname='products') s");
  const dbStats=psql("select json_build_object('database_size_bytes',pg_database_size(current_database()),'active_connections',(select count(*) from pg_stat_activity where datname=current_database()),'shared_buffers_setting',(select setting from pg_settings where name='shared_buffers'),'blks_hit',blks_hit,'blks_read',blks_read,'temp_bytes',temp_bytes,'tuples_returned',tup_returned,'tuples_fetched',tup_fetched,'tuples_inserted',tup_inserted) from pg_stat_database where datname=current_database()");
  report.profiles.push({product_count:count,import_duration_ms:Number(importMs.toFixed(2)),
   import_products_per_sec:Number((count/(importMs/1000)).toFixed(2)),scenarios:measured,
   concurrent_20_read_requests:{...summarize(concurrentTimes),successes:concurrentTimes.length,errors:concurrentErrors,error_rate_pct:Number((concurrentErrors/20*100).toFixed(2)),burst_throughput_ops_sec:Number((concurrentTimes.length/(concurrentDuration/1000)).toFixed(2))},index_sizes:JSON.parse(indexSizes),database_resources:JSON.parse(dbStats),harness_process_memory_bytes:process.memoryUsage().rss});
  console.error('Completed synthetic '+count.toLocaleString('en-IN')+' product profile.');
 }
} finally {
 // Scoped cleanup only: no TRUNCATE and no deletion of non-harness records.
 psql("delete from public.products where left(slug,length('" + prefix + "'))='"+prefix+"'");
}
console.log(JSON.stringify(report,null,2));
