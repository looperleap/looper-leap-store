import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { parseArgs, cleanupSql, countSql, cleanupAndVerify, recoverPrefix, PREFIX_RE, summarize, validateConnection, createChildTracker, attachSignalHandlers, runWithCleanup } from './local-catalogue-perf.mjs';
const prefix='llperf_0123456789abcdef0123456789abcdef_';
test('profile selection is independent and rejects invalid profiles',()=>{for(const p of ['1k','10k','100k'])assert.equal(parseArgs(['--profile',p]).profile,p);assert.throws(()=>parseArgs(['--profile','all']));});
test('database validation accepts only loopback looper_perf databases',()=>{
 assert.equal(validateConnection('postgresql://tester:pw@127.0.0.1:55432/looper_perf_local_01').PGDATABASE,'looper_perf_local_01');
 assert.equal(validateConnection('postgresql://tester:pw@[::1]:5432/looper_perf_local_01').PGHOST,'::1');
 assert.throws(()=>validateConnection('postgresql://tester:pw@db.example.com/looper_perf_local_01'),/non-loopback/);
 assert.throws(()=>validateConnection('postgresql://tester:pw@127.0.0.1/postgres'),/looper_perf_/);
 assert.throws(()=>validateConnection('https://tester:pw@127.0.0.1/looper_perf_local_01'),/PostgreSQL/);
});
test('recovery requires exact UUID prefix and explicit confirmation',()=>{
 assert.throws(()=>parseArgs(['--recover-prefix']));
 assert.throws(()=>parseArgs(['--recover-prefix','--confirm-recovery']));
 assert.throws(()=>parseArgs(['--recover-prefix',prefix]));
 assert.equal(parseArgs(['--recover-prefix',prefix,'--confirm-recovery']).recoverPrefix,prefix);
 assert.throws(()=>parseArgs(['--recover-prefix','llperf_%_','--confirm-recovery']));
 assert.throws(()=>parseArgs(['--recover-prefix',prefix,'--confirm-recovery','--profile','1k']));
});
test('cleanup and count SQL target only exact run prefix',()=>{
 assert.match(cleanupSql(prefix),/left\(slug,40\)='llperf_0123456789abcdef0123456789abcdef_'/);
 assert.match(countSql(prefix),/left\(slug,40\)='llperf_0123456789abcdef0123456789abcdef_'/);
 assert.throws(()=>cleanupSql('llperf_%'));assert.equal(PREFIX_RE.test(prefix),true);
});
test('normal cleanup verifies zero matching rows',async()=>{
 let rows=3;const seen=[];const run=async sql=>{seen.push(sql);if(sql.startsWith('delete')){rows=0;return '';}return String(rows);};
 assert.equal(await cleanupAndVerify(prefix,run),0);assert.equal(seen.length,2);
});
test('partial insertion followed by benchmark failure runs cleanup and preserves original failure',async()=>{
 let rows=2;const original=Error('simulated query failure');
 await assert.rejects(()=>runWithCleanup(async()=>{throw original;},async()=>{await cleanupAndVerify(prefix,async sql=>{if(sql.startsWith('delete')){rows=0;return '';}return String(rows);});}),error=>error===original);
 assert.equal(rows,0);
});
test('cleanup failure is reported alongside original benchmark failure',async()=>{
 const original=Error('query failed'),cleanupError=Error('cleanup connection failed');
 await assert.rejects(()=>runWithCleanup(async()=>{throw original;},async()=>{throw cleanupError;}),error=>error instanceof AggregateError&&error.errors[0]===original&&error.errors[1]===cleanupError);
});
test('recovery deletes only the exact UUID prefix and verifies zero rows',async()=>{
 let rows=4;const statements=[];
 const result=await recoverPrefix(prefix,async sql=>{statements.push(sql);if(sql.startsWith('delete')){rows=0;return '';}return String(rows);});
 assert.deepEqual(result,{deleted:4,remaining:0});assert.equal(rows,0);assert.equal(statements.length,3);
 assert.ok(statements.every(sql=>sql.includes("left(slug,40)='llperf_0123456789abcdef0123456789abcdef_'")));
});
test('normal benchmark failure still runs scoped cleanup',async()=>{
 let cleanupCalled=false;
 await assert.rejects(()=>runWithCleanup(async()=>{throw Error('simulated pre-insert failure');},async()=>{cleanupCalled=true;}),/simulated pre-insert failure/);
 assert.equal(cleanupCalled,true);
});
test('cleanup verification reports residual rows instead of false success',async()=>{
 await assert.rejects(()=>cleanupAndVerify(prefix,async sql=>sql.startsWith('delete')?'':'1'),/Cleanup verification failed/);
});
test('interruption terminates active psql child and waits for close',async()=>{
 const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.exitCode=null;child.signalCode=null;const signals=[];
 child.kill=signal=>{signals.push(signal);if(signal==='SIGKILL'){child.signalCode='SIGKILL';queueMicrotask(()=>child.emit('close',null,'SIGKILL'));}return true;};
 const tracker=createChildTracker({spawnImpl:()=>child,getEnv:()=>({}),graceMs:5});
 const running=tracker.run('select 1').catch(error=>error);await new Promise(resolve=>setImmediate(resolve));
 await tracker.stop();await running;assert.deepEqual(signals,['SIGTERM','SIGKILL']);assert.equal(tracker.active.size,0);
});
test('signal handlers route SIGINT and SIGTERM and can detach',()=>{
 const emitter=new EventEmitter(),seen=[];const detach=attachSignalHandlers(emitter,s=>seen.push(s));
 emitter.emit('SIGINT');emitter.emit('SIGTERM');detach();emitter.emit('SIGINT');assert.deepEqual(seen,['SIGINT','SIGTERM']);
});
test('percentile summary remains stable',()=>{
 const result=summarize([1,2,3,4,5,6,7,8,9,10]);assert.equal(result.p50_ms,5);assert.equal(result.p95_ms,10);assert.equal(result.p99_ms,10);
});
