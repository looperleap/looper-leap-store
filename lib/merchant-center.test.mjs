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
test('withholds feed when shipping configuration is missing',()=>{
 assert.match(buildMerchantItems([base],{...config,shippingPrice:''}).error,/shipping/);
});
test('skips products without verified stock or required images',()=>{
 assert.equal(buildMerchantItems([{...base,size_availability:null}],config).items.length,0);
 assert.equal(buildMerchantItems([{...base,image_url:'http://unsafe.test/x.jpg'}],config).items.length,0);
});
test('does not invent availability for missing individual size',()=>{
 const result=buildMerchantItems([{...base,size_availability:{'6-9M':true}}],config);
 assert.equal(result.items.length,1);
 assert.equal(result.skipped[0].reason,'incomplete_size_availability');
});
test('escapes XML content and emits Google RSS fields',()=>{
 const xml=renderMerchantRss(buildMerchantItems([base],config).items);
 assert.match(xml,/Cotton &amp; soft/);
 assert.match(xml,/<g:country>IN<\/g:country>/);
 assert.match(xml,/<g:availability>in_stock<\/g:availability>/);
 assert.equal(escapeXml('<x>'), '&lt;x&gt;');
});
