import {supabaseAdmin} from './supabase';

const isKnitwear = (product) => {
  const searchable = [
    product.material, product.fabric, product.product_type, product.type,
    product.category, product.name, product.description,
    Array.isArray(product.tags) ? product.tags.join(' ') : product.tags,
  ].filter(Boolean).join(' ').toLowerCase();
  return /\bknit(?:ted|wear|ting)?\b|\bcardigan\b|\bsweater\b|\bpullover\b|\bjersey knit\b/.test(searchable);
};

const demo = [
  {id:'demo1',name:'SOFT COTTON KNIT BABY SET',slug:'soft-cotton-knit-baby-set',category:'Baby',material:'Cotton knit',description:'Soft cotton knitted everyday set for little ones.',mrp:799,sale_price:599,stock_qty:20,sizes:['0-3M','3-6M','6-9M'],is_featured:true},
  {id:'demo2',name:'PLAYFUL KNIT KIDS SET',slug:'playful-knit-kids-set',category:'Kids',material:'Cotton knit',description:'Comfortable knitted playwear set for growing kids.',mrp:999,sale_price:749,stock_qty:15,sizes:['2-3Y','3-4Y','4-5Y'],is_featured:true}
];

const allowedDepartments = ['Baby', 'Boys', 'Girls', 'Maternity'];

export async function getProducts(){
  if(supabaseAdmin){
    const {data,error}=await supabaseAdmin.from('products').select('*').eq('is_active',true).order('created_at',{ascending:false});
    if(!error&&data)return data.filter(isKnitwear).filter(product => allowedDepartments.includes(product.category));
  }
  return demo.filter(isKnitwear).filter(product => allowedDepartments.includes(product.category));
}
export async function getProduct(slug){return (await getProducts()).find(p=>p.slug===slug)||null;}
