'use client';

import Link from 'next/link';
import {useEffect, useState} from 'react';

export default function Cart() {
  const [items,setItems] = useState([]);

  useEffect(() => {
    setItems(JSON.parse(localStorage.getItem('looper-cart') || '[]'));
  }, []);

  const total = items.reduce((sum,p) => sum + Number(p.sale_price || p.mrp) * p.quantity,0);

  return <main>
    <header><Link className="logo" href="/">LOOPER LEAP</Link></header>
    <section className="section">
      <h1>Shopping Bag</h1>
      {items.length === 0 ? <p>Your bag is empty.</p> :
        items.map((p,i) => <p key={i}>{p.name} — ₹{p.sale_price || p.mrp} × {p.quantity}</p>)
      }
      <h2>Total: ₹{total}</h2>
      <Link className="button" href="/checkout">Proceed to Checkout</Link>
    </section>
  </main>;
}
