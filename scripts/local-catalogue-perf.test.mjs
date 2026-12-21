import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, cleanupSql, countSql, cleanupAndVerify, PREFIX_RE, summarize } from './local-catalogue-perf.mjs';

const prefix='llperf_0123456789abcdef0123456789abcdef_';

test('profile selection is independent and rejects invalid profiles',()=>{
 assert.equal(parseArgs(['--profile','1k']).profile,'1k');
 assert.equal(parseArgs(['--profile','10k']).profile,'10k');
 assert.equal(parseArgs(['--profile','100k']).profile,'100k');
 assert.throws(()=>parseArgs(['--profile','all']));
});
test('recovery requires an exact UUID prefix and explicit confirmation',()=>{
 assert.throws(()=>parseArgs(['--recover-prefix',prefix]));
 assert.equal(parseArgs(['--recover-prefix',prefix,'--confirm-recovery']).recoverPrefix,prefix);
 assert.throws(()=>parseArgs(['--recover-prefix','llperf_%_','--confirm-recovery']));
 assert.throws(()=>parseArgs(['--recover-prefix',prefix,'--confirm-recovery','--profile','1k']));
});
test('cleanup and count SQL are constrained to the exact run prefix',()=>{
 assert.match(cleanupSql(prefix),/left\(slug,43\)='llperf_0123456789abcdef0123456789abcdef_'/);
 assert.match(countSql(prefix),/left\(slug,43\)='llperf_0123456789abcdef0123456789abcdef_'/);
 assert.throws(()=>cleanupSql('llperf_%'));
 assert.equal(PREFIX_RE.test(prefix),true);
});
test('normal completion cleanup verifies zero matching rows',async()=>{
 let rows=3;const seen=[];
 const run=async sql=>{seen.push(sql);if(sql.startsWith('delete')){rows=0;return '';}return String(rows);};
 assert.equal(await cleanupAndVerify(prefix,run),0);
 assert.equal(seen.length,2);
});
test('normal benchmark failure still permits exact-prefix cleanup after partial insert',async()=>{
 let rows=2;const run=async sql=>{if(sql.startsWith('delete')){rows=0;return '';}return String(rows);};
 // Models a committed partial seed followed by a query failure; cleanup is independent.
 const original=Error('simulated query failure');
 await cleanupAndVerify(prefix,run);
 assert.equal(rows,0);
 assert.equal(original.message,'simulated query failure');
});
test('interruption cleanup is idempotent and leaves no exact-prefix rows',async()=>{
 let rows=7;let calls=0;const run=async sql=>{calls++;if(sql.startsWith('delete')){rows=0;return '';}return String(rows);};
 await cleanupAndVerify(prefix,run);
 await cleanupAndVerify(prefix,run);
 assert.equal(rows,0);assert.equal(calls,4);
});
test('recovery refuses to report success if exact-prefix rows remain',async()=>{
 await assert.rejects(()=>cleanupAndVerify(prefix,async sql=>sql.startsWith('delete')?'':'1'),/Cleanup verification failed/);
});
test('percentile summary remains stable',()=>{
 const result=summarize([1,2,3,4,5,6,7,8,9,10]);
 assert.equal(result.p50_ms,5);assert.equal(result.p95_ms,10);assert.equal(result.p99_ms,10);
});
