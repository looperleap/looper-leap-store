'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function Checkout() {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: ''
  });

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  function update(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  async function placeOrder(e) {
    e.preventDefault();

    setMessage('');
    setLoading(true);

    try {
      const items = JSON.parse(
        localStorage.getItem('looper-cart') || '[]'
      );

      if (!items.length) {
        setMessage('Your shopping bag is empty.');
        setLoading(false);
        return;
      }

      const total = items.reduce(
        (sum, p) =>
          sum + Number(p.sale_price || p.mrp) * Number(p.quantity),
        0
      );

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          customer_name: form.name,
          phone: form.phone,
          email: form.email,
          address: form.address,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
          items: items,
          total_amount: total,
          payment_method: 'COD'
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Order failed.');
      }

      localStorage.removeItem('looper-cart');

      setMessage(
        'Order placed successfully! Order ID: ' +
        (result.order?.id || 'Confirmed')
      );

      setForm({
        name: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: ''
      });

    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    }

    setLoading(false);
  }

  return (
    <main>
      <header>
        <Link className="logo" href="/">
          LOOPER <i>LEAP</i>
        </Link>

        <Link href="/cart">Shopping Bag</Link>
      </header>

      <section className="section">
        <h1>Checkout</h1>

        <p>Enter your delivery details below.</p>

        <form onSubmit={placeOrder}>

          <p>
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={form.name}
              onChange={update}
              required
            />
          </p>

          <p>
            <input
              type="tel"
              name="phone"
              placeholder="Mobile Number"
              value={form.phone}
              onChange={update}
              required
              pattern="[0-9]{10}"
              maxLength="10"
            />
          </p>

          <p>
            <input
              type="email"
              name="email"
              placeholder="Email Address"
              value={form.email}
              onChange={update}
            />
          </p>

          <p>
            <textarea
              name="address"
              placeholder="Full Delivery Address"
              value={form.address}
              onChange={update}
              required
            />
          </p>

          <p>
            <input
              type="text"
              name="city"
              placeholder="City"
              value={form.city}
              onChange={update}
              required
            />
          </p>

          <p>
            <input
              type="text"
              name="state"
              placeholder="State"
              value={form.state}
              onChange={update}
              required
            />
          </p>

          <p>
            <input
              type="text"
              name="pincode"
              placeholder="PIN Code"
              value={form.pincode}
              onChange={update}
              required
              pattern="[0-9]{6}"
              maxLength="6"
            />
          </p>

          <h3>Payment Method</h3>

          <p>Cash on Delivery (COD)</p>

          <button
            className="button"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Placing Order...' : 'Place Order'}
          </button>

        </form>

        {message && <p>{message}</p>}

      </section>
    </main>
  );
        }
