import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMerchantItems, escapeXml, renderMerchantRss } from './merchant-center.mjs';
const base={id:'p1',name:'Baby Set',description:'Cotton & soft',slug:'baby-set',image_url:'https://cdn.example.test/p1.jpg',sale_price:599,mrp:799,sizes:['6-9M','9-12M'],size_availability:{'6-9M':true,'9-12M':false}};
const config={siteUrl:'https://www.looperleap.com',shippingService:'India Standard',shippingPrice:'50.00 INR'};
test('creates one India INR feed item per verified size with accurate availability',()=>{
 const result=buildMerchantItems([base],config);
 assert.equal(result.items.length,2);
 assert.equal(result.items[0].availability,'in_stock');
 assert.equal(result.items[1].availability,'out_of_stock');
 assert.equal(result.items[0].price,'599.00 INR');
 assert.equal(result.items[0].brand,'LOOPER LEAP');
 assert.equal(result.items[0].groupId,'p1');
});
test('withholds feed when shipping configuration or HTTPS site URL is missing',()=>{
 assert.match(buildMerchantItems([base],{...config,shippingPrice:''}).error,/shipping/);
 assert.match(buildMerchantItems([base],{...config,siteUrl:'http://bad.test'}).error,/HTTPS/);
});
test('skips products without verified stock, required images or valid prices',()=>{
 assert.equal(buildMerchantItems([{...base,size_availability:null}],config).items.length,0);
 assert.equal(buildMerchantItems([{...base,image_url:'http://unsafe.test/x.jpg'}],config).items.length,0);
 assert.equal(buildMerchantItems([{...base,sale_price:'not-a-price',mrp:'bad'}],config).items.length,0);
});
test('does not invent availability for missing individual size',()=>{
 const result=buildMerchantItems([{...base,size_availability:{'6-9M':true}}],config);
 assert.equal(result.items.length,1);
 assert.equal(result.skipped[0].reason,'incomplete_size_availability');
});
test('deduplicates variants and removes XML 1.0 forbidden control characters',()=>{
 const result=buildMerchantItems([{...base,sizes:['6-9M','6 9M'],size_availability:{'6-9M':true,'6 9M':true}}],config);
 assert.equal(result.items.length,1);
 assert.equal(result.skipped[0].reason,'duplicate_variant_id');
 assert.equal(escapeXml('A\u0001B & C'),'AB &amp; C');
});
test('emits valid RSS channel link and Google fields with XML escaping',()=>{
 const xml=renderMerchantRss(buildMerchantItems([base],config).items,config.siteUrl);
 assert.match(xml,/<link>https:\/\/www\.looperleap\.com<\/link>/);
 assert.match(xml,/Cotton &amp; soft/);
 assert.match(xml,/<g:country>IN<\/g:country>/);
 assert.match(xml,/<g:availability>in_stock<\/g:availability>/);
});
test('builds a 10K product feed without duplicate variant IDs',()=>{
 const products=Array.from({length:10000},(_,i)=>({...base,id:'p'+i}));
 const result=buildMerchantItems(products,config);
 assert.equal(result.items.length,20000);
 assert.equal(new Set(result.items.map(x=>x.id)).size,20000);
});
