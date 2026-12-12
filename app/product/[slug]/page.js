import {getProduct} from '@/lib/data';
import AddToCart from '@/components/AddToCart';

export const dynamic='force-dynamic';

export default async function Product({params}) {
  const p=await getProduct(params.slug);

  if(!p) return <section className="section"><h1>Product not found</h1><a href="/shop">Shop</a></section>;

  return <main>
    <header><a className="logo" href="/">LOOPER <i>LEAP</i></a><a href="/cart">Bag</a></header>
    <section className="detail">
      <div className="detail-img">
        {p.image_url?<img src={p.image_url} alt={p.name}/>:<div className="placeholder">LOOPER LEAP</div>}
      </div>
      <div>
        <small>{p.category}</small>
        <h1>{p.name}</h1>
        <h2>₹{p.sale_price||p.mrp}</h2>
        <p>{p.description}</p>
        <p>Stock: {p.stock_qty}</p>
        <AddToCart product={p}/>
      </div>
    </section>
  </main>;
}
