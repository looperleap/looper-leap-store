'use client';

import {useState} from 'react';
import Link from 'next/link';

export default function Checkout() {
  const [form,setForm] = useState({
    name:'',
    phone:'',
    email:'',
    address:'',
    city:'',
    state:'',
    pincode:''
  });

  const [message,setMessage] = useState('');

  function update(e) {
    setForm({...form,[e.target.name]:e.target.value});
  }

  async function placeOrder(e) {
    e.preventDefault();

    const items = JSON.parse(localStorage.getItem('looper-cart') || '[]');

    if(!items.length) {
      setMessage('Your cart is empty.');
      return;
    }

    const total = items.reduce(
      (sum,p)=>sum+Number(p.sale_price || p.mrp)*p.quantity,0
    );

    const response = await fetch('/api/orders',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...form,items,total_amount:total})
    });

    const result = await response.json();

    if(response.ok) {
      localStorage.removeItem('looper-cart');
      setMessage('Order placed successfully! Order ID: '+result.id);
    } else {
      setMessage(result.error || 'Order failed. Please try again.');
    }
  }

  return (
    <main>
      <header>
        <Link className="logo" href="/">LOOPER LEAP</Link>
      </header>

      <section className="section">
        <h1>Checkout</h1>

        <form onSubmit={placeOrder}>
          {Object.keys(form).map(field=>(
            <p key={field}>
              <input
                name={field}
                placeholder={field.toUpperCase()}
                value={form[field]}
                onChange={update}
                required={field!=='email'}
              />
            </p>
          ))}

          <button className="button" type="submit">
            Place COD Order
          </button>
        </form>

        <p>{message}</p>
      </section>
    </main>
  );
                          }
