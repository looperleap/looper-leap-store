import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMerchantItems, escapeXml, renderMerchantRss, validateMerchantApparel } from './merchant-center.mjs';
const base={id:'p1',name:'Baby Set',description:'Cotton & soft',slug:'baby-set',image_url:'https://cdn.example.test/p1.jpg',sale_price:599,mrp:799,sizes:['6-9M','9-12M'],size_availability:{'6-9M':true,'9-12M':false},color:'Navy',gender:'unisex',age_group:'infant',product_type:'Apparel > Baby & Toddler > Baby Clothing',item_group_id:'style-001'};
const config={siteUrl:'https://www.looperleap.com',shippingService:'India Standard',shippingPrice:'50.00 INR'};
test('valid infant, toddler and kids apparel data is accepted with exact enums',()=>{
 for(const age_group of ['infant','toddler','kids']) assert.equal(validateMerchantApparel({...base,age_group}).valid,true);
 for(const gender of ['male','female','unisex']) assert.equal(validateMerchantApparel({...base,gender}).valid,true);
});
test('creates size variants with explicit colour, gender, age and stable item group',()=>{
 const r=buildMerchantItems([base],config); assert.equal(r.items.length,2);
 assert.equal(r.items[0].availability,'in_stock'); assert.equal(r.items[1].availability,'out_of_stock');
 assert.equal(r.items[0].price,'599.00 INR'); assert.equal(r.items[0].groupId,'style-001');
 assert.equal(r.items[0].color,'navy'); assert.equal(r.items[0].gender,'unisex');
});
test('multiple colours remain separate products while sharing explicit group id',()=>{
 const r=buildMerchantItems([{...base,id:'p-blue',color:'Blue'},{...base,id:'p-red',color:'Red'}],config);
 assert.equal(r.items.length,4); assert.equal(new Set(r.items.map(x=>x.groupId)).size,1);
 assert.deepEqual([...new Set(r.items.map(x=>x.color))].sort(),['blue','red']);
});
test('rejects missing and invalid apparel fields without publishing offers',()=>{
 for(const patch of [{color:''},{gender:'unknown'},{age_group:'teen'},{sizes:[]},{product_type:''}]) {
  const r=buildMerchantItems([{...base,...patch}],config); assert.equal(r.items.length,0); assert.ok(r.skipped.length);
 }
});
test('withholds feed when shipping config or HTTPS site URL is missing',()=>{
 assert.match(buildMerchantItems([base],{...config,shippingPrice:''}).error,/shipping/);
 assert.match(buildMerchantItems([base],{...config,siteUrl:'http://bad.test'}).error,/HTTPS/);
});
test('skips products without verified stock, required images or valid prices',()=>{
 assert.equal(buildMerchantItems([{...base,size_availability:null}],config).items.length,0);
 assert.equal(buildMerchantItems([{...base,image_url:'http://unsafe.test/x.jpg'}],config).items.length,0);
 assert.equal(buildMerchantItems([{...base,sale_price:'bad',mrp:'bad'}],config).items.length,0);
});
test('does not invent availability for missing individual size',()=>{
 const r=buildMerchantItems([{...base,size_availability:{'6-9M':true}}],config);
 assert.equal(r.items.length,1); assert.equal(r.skipped[0].reason,'incomplete_size_availability');
});
test('deduplicates variants and escapes XML control characters',()=>{
 const r=buildMerchantItems([{...base,sizes:['6-9M','6 9M'],size_availability:{'6-9M':true,'6 9M':true}}],config);
 assert.equal(r.items.length,1); assert.equal(r.skipped[0].reason,'duplicate_variant_id');
 assert.equal(escapeXml('A\u0001B & C'),'AB &amp; C');
});
test('RSS includes apparel fields, India shipping and XML escaping',()=>{
 const xml=renderMerchantRss(buildMerchantItems([{...base,name:'Baby & Kids'}],config).items,config.siteUrl);
 for(const tag of ['item_group_id','color','gender','age_group','size','product_type','shipping']) assert.match(xml,new RegExp('<g:'+tag+'>'));
 assert.match(xml,/Baby &amp; Kids/); assert.match(xml,/<g:country>IN<\/g:country>/);
});
test('builds 10K and 100K product feed projections without duplicate IDs',()=>{
 for(const count of [10000,100000]) {
  const products=Array.from({length:count},(_,i)=>({...base,id:'p'+i}));
  const r=buildMerchantItems(products,config); assert.equal(r.items.length,count*2);
  assert.equal(new Set(r.items.map(x=>x.id)).size,count*2);
 }
});
