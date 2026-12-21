#!/usr/bin/env node
/** Local-only synthetic catalogue benchmark. Never creates DBs or runs migrations. */
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const PROFILES = Object.freeze({ '1k': 1000, '10k': 10000, '100k': 100000 });
export const PREFIX_RE = /^llperf_[a-f0-9]{32}_$/;
export function parseArgs(args) {
  const out={profile:null,recoverPrefix:null,confirmRecovery:false,selfTest:false,help:false};
  for(let i=0;i<args.length;i++){
    if(args[i]==='--profile'){const v=args[++i];if(!Object.hasOwn(PROFILES,v))throw Error('--profile must be 1k, 10k, or 100k');out.profile=v;}
    else if(args[i]==='--recover-prefix'){const v=args[++i];if(!v||v.startsWith('--'))throw Error('--recover-prefix requires an exact UUID prefix.');out.recoverPrefix=v;}
    else if(args[i]==='--confirm-recovery')out.confirmRecovery=true;
    else if(args[i]==='--self-test')out.selfTest=true;
    else if(args[i]==='--help')out.help=true;
    else throw Error('Unknown argument: '+args[i]);
  }
  if(out.recoverPrefix && (out.profile||out.selfTest))throw Error('Recovery cannot be combined with benchmark options.');
  if(out.confirmRecovery&&!out.recoverPrefix)throw Error('--confirm-recovery requires --recover-prefix.');
  if(out.recoverPrefix&&!out.confirmRecovery)throw Error('--recover-prefix requires --confirm-recovery.');
  if(out.recoverPrefix&&!PREFIX_RE.test(out.recoverPrefix))throw Error('Recovery prefix must be an exact llperf_ UUID prefix.');
  return out;
}
export function cleanupSql(prefix) {
  if(!PREFIX_RE.test(prefix))throw Error('Unsafe cleanup prefix.');
  return "delete from public.products where left(slug,"+prefix.length+")='"+prefix+"'";
}
export async function cleanupAndVerify(prefix, run) {
 await run(cleanupSql(prefix));
 const remaining=Number(await run(countSql(prefix)));
 if(!Number.isSafeInteger(remaining)||remaining!==0)throw Error('Cleanup verification failed: '+remaining+' records remain.');
 return remaining;
}
export async function recoverPrefix(prefix, run) {
  const before=Number(await run(countSql(prefix)));
  if(!Number.isSafeInteger(before)||before<0)throw Error('Could not verify recovery row count.');
  await run(cleanupSql(prefix));
  const after=Number(await run(countSql(prefix)));
  if(!Number.isSafeInteger(after)||after!==0)throw Error('Recovery incomplete: '+after+' matching records remain.');
  return {deleted:before,remaining:after};
}
export function countSql(prefix) {
  if(!PREFIX_RE.test(prefix))throw Error('Unsafe count prefix.');
  return "select count(*) from public.products where left(slug,"+prefix.length+")='"+prefix+"'";
}
export const percentile=(v,p)=>{const a=[...v].sort((x,y)=>x-y);return Number(a[Math.max(0,Math.ceil(p*a.length)-1)].toFixed(2));};
export const summarize=v=>v.length?({samples:v.length,p50_ms:percentile(v,.5),p95_ms:percentile(v,.95),p99_ms:percentile(v,.99),min_ms:Number(Math.min(...v).toFixed(2)),max_ms:Number(Math.max(...v).toFixed(2))}):({samples:0,p50_ms:null,p95_ms:null,p99_ms:null,min_ms:null,max_ms:null});

export function validateConnection(raw){
 if(!raw)throw Error('Set PERF_DATABASE_URL to a dedicated disposable local PostgreSQL database.');
 const u=new URL(raw);if(!['postgres:','postgresql:'].includes(u.protocol))throw Error('Only PostgreSQL URLs are accepted.');
 const host=u.hostname.toLowerCase().replace(/^\[|\]$/g,'');if(!['localhost','127.0.0.1','::1'].includes(host))throw Error('Refusing non-loopback database host.');
 const db=decodeURIComponent(u.pathname.replace(/^\/+/,''));if(!/^looper_perf_[a-z0-9_]+$/i.test(db))throw Error('Database name must start with looper_perf_.');
 if(!u.username)throw Error('A dedicated PostgreSQL username is required.');
 return {PGHOST:host,PGPORT:u.port||'5432',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:db,PGSSLMODE:'disable'};
}
export function createChildTracker({spawnImpl=spawn,getEnv=()=>process.env,graceMs=1500,isInterrupted=()=>false}={}){
 const active=new Set();
 function run(sql,cleanup=false){
  return new Promise((resolve,reject)=>{
   if(isInterrupted()&&!cleanup)return reject(Error('Interrupted'));
   let child;
   try{child=spawnImpl('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],{env:getEnv()});}catch(error){reject(error);return;}
   active.add(child);let stdout='',stderr='',settled=false;
   const finish=error=>{if(settled)return;settled=true;active.delete(child);error?reject(error):resolve(stdout.trim());};
   child.stdout?.setEncoding?.('utf8');child.stderr?.setEncoding?.('utf8');
   child.stdout?.on?.('data',x=>stdout+=x);child.stderr?.on?.('data',x=>stderr+=x);
   child.once('error',error=>finish(error));
   child.once('close',code=>code===0?finish():finish(Error((stderr||'psql exited '+code).trim())));
  });
 }
 async function stop(){
  const pending=[...active];
  await Promise.all(pending.map(child=>new Promise(resolve=>{
   if(child.exitCode!==null||child.signalCode!==null){active.delete(child);resolve();return;}
   let done=false,finalTimer;
   const finish=()=>{if(done)return;done=true;clearTimeout(timer);if(finalTimer)clearTimeout(finalTimer);active.delete(child);resolve();};
   const timer=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');finalTimer=setTimeout(finish,graceMs);},graceMs);
   child.once('close',finish);child.once('error',finish);
   child.kill('SIGTERM');
  })));
 }
 return {run,stop,active};
}
export function attachSignalHandlers(target,handler){
 const listeners=[];
 for(const signal of ['SIGINT','SIGTERM']){const listener=()=>handler(signal);target.on(signal,listener);listeners.push([signal,listener]);}
 return ()=>{for(const [signal,listener] of listeners)target.removeListener?.(signal,listener);};
}
export async function runWithCleanup(work,cleanup){
 let value,failure;
 try{value=await work();}catch(error){failure=error;}
 try{await cleanup();}catch(cleanupError){failure=failure?new AggregateError([failure,cleanupError],'Benchmark failed and cleanup also failed',{cause:failure}):cleanupError;}
 if(failure)throw failure;
 return value;
}
let env,interrupted=null;
const tracker=createChildTracker({getEnv:()=>({...process.env,...env}),isInterrupted:()=>Boolean(interrupted)});
const runSql=(sql,cleanup=false)=>tracker.run(sql,cleanup);
const stopChildren=()=>tracker.stop();
function connection(){return validateConnection(process.env.PERF_DATABASE_URL);}
function installSignals(){attachSignalHandlers(process,signal=>{if(interrupted)return;interrupted=signal;void stopChildren();});}
const scenarios={
 listing:p=>"select id,name,slug,category,mrp,sale_price,sizes,image_url,image_urls from public.storefront_products where left(slug,length('"+p+"'))='"+p+"' and is_active order by created_at desc limit 24",
 category:p=>"select id,name,slug,category from public.storefront_products where left(slug,length('"+p+"'))='"+p+"' and category='Baby' and is_active limit 24",
 search:p=>"select id,name,slug from public.storefront_products where left(slug,length('"+p+"'))='"+p+"' and name ilike '%infant cotton%' and is_active limit 24",
 detail:p=>"select id,name,slug,description,mrp,sale_price,sizes,image_url,image_urls,color,gender,age_group from public.storefront_products where slug='"+p+"000001' and is_active limit 1",
 inventory:p=>"select id,stock_qty,stock_by_size from public.products where left(slug,length('"+p+"'))='"+p+"' and is_active limit 24",
 mock_checkout_read:p=>"select id,slug,stock_qty,stock_by_size from public.products where slug='"+p+"000001' and is_active limit 1"
};
async function main(){
 const args=parseArgs(process.argv.slice(2));
 if(args.help){console.log('Use --profile 1k|10k|100k. Recovery: --recover-prefix llperf_<32 hex>_ --confirm-recovery. Loopback looper_perf_* database only.');return;}
 if(args.selfTest){const z=summarize([1,2,3,4,5,6,7,8,9,10]);if(z.p50_ms!==5||z.p95_ms!==10||z.p99_ms!==10)throw Error('Percentile test failed');console.log('PASS harness self-test');return;}
 env=connection();
 installSignals();
 if(args.recoverPrefix){
  if(!args.confirmRecovery)throw Error('Recovery requires explicit --confirm-recovery confirmation.');
  const result=await recoverPrefix(args.recoverPrefix,sql=>runSql(sql));
  console.log(JSON.stringify({recovery:'verified',database:env.PGDATABASE,prefix:args.recoverPrefix,...result}));
  return;
 }
 const required=await runSql("select (case when to_regclass('public.products') is not null then '1' else '0' end)||(case when to_regclass('public.storefront_products') is not null then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='stock_by_size') then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='image_urls') then '1' else '0' end)||(case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='color') then '1' else '0' end)");
 if(required!=='11111')throw Error('Required schema is incomplete.');
 const prefix='llperf_'+randomUUID().replaceAll('-','')+'_';
 console.error('RUN DATABASE='+env.PGDATABASE+' EXACT_RECOVERY_PREFIX='+prefix);
 if(await runSql(countSql(prefix))!=='0')throw Error('UUID prefix collision; refusing to insert.');
 const selected=args.profile?[PROFILES[args.profile]]:[1000,10000,100000];
 const report={database:env.PGDATABASE,host:env.PGHOST,generated_at:new Date().toISOString(),seed_prefix:prefix,profiles:[]};
 await runWithCleanup(async()=>{
  for(const count of selected){
   if(interrupted)throw Error('Interrupted by '+interrupted);
   const p=prefix+count+'_', t=performance.now();
   await runSql("insert into public.products (name,slug,category,description,mrp,sale_price,stock_qty,sizes,stock_by_size,image_url,image_urls,is_active,color,gender,age_group,item_group_id,product_type,google_product_category) select 'Perf infant cotton product '||lpad(g::text,6,'0'),'"+p+"'||lpad(g::text,6,'0'),(array['Baby','Boys','Girls','Maternity'])[((g-1)%4)+1],'Synthetic combed cotton infant apparel product',899,699,24,array['6-9M','9-12M','12-18M','18-24M'],'{\"6-9M\":6,\"9-12M\":6,\"12-18M\":6,\"18-24M\":6}'::jsonb,'https://example.invalid/perf/'||g||'.jpg',array['https://example.invalid/perf/'||g||'-1.jpg','https://example.invalid/perf/'||g||'-2.jpg'],true,'Green','unisex','infant','PERF-GROUP-'||g,'Infant clothing','Apparel & Accessories > Clothing' from generate_series(1,"+count+") g on conflict(slug) do nothing");
   const importMs=performance.now()-t;await runSql('analyze public.products');const measured={};
   for(const [name,make] of Object.entries(scenarios)){if(interrupted)throw Error('Interrupted by '+interrupted);const q=make(p),samples=[];let plan=null,errors=0;
    for(let i=0;i<10;i++){try{if(i===0)plan=JSON.parse(await runSql('explain (analyze,buffers,format json) '+q));const st=performance.now();await runSql(q);samples.push(performance.now()-st);}catch(e){errors++;if(interrupted)throw e;}}
    measured[name]={...summarize(samples),errors,error_rate_pct:errors*10,query_plan:plan};
   }
   const concurrent=await Promise.all(Array.from({length:20},async()=>{const st=performance.now();try{await runSql(scenarios.listing(p));return {ms:performance.now()-st,error:false};}catch(e){if(interrupted)throw e;return {ms:performance.now()-st,error:true};}}));
   const ok=concurrent.filter(x=>!x.error).map(x=>x.ms);
   report.profiles.push({product_count:count,import_duration_ms:Number(importMs.toFixed(2)),import_products_per_sec:Number((count/(importMs/1000)).toFixed(2)),scenarios:measured,concurrent_20_read_requests:{...summarize(ok),errors:20-ok.length}});
  }
 },async()=>{
  await stopChildren();
  const remaining=await cleanupAndVerify(prefix,sql=>runSql(sql,true));
  report.cleanup={verified:true,remaining};
 });

 console.log(JSON.stringify(report,null,2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e=>{console.error('ERROR: '+e.message);process.exitCode=interrupted?130:1;});
