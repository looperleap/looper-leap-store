'use client';

import {useState} from 'react';

export default function Admin() {
  const [password,setPassword] = useState('');
  const [loggedIn,setLoggedIn] = useState(false);
  const [message,setMessage] = useState('');

  const [product,setProduct] = useState({
    name:'',
    slug:'',
    category:'Baby',
    description:'',
    mrp:'',
    sale_price:'',
    stock_qty:'',
    sizes:'',
    image_url:'',
    is_featured:false
  });

  function update(e) {
    const {name,value,type,checked} = e.target;
    setProduct({
      ...product,
      [name]:type==='checkbox'?checked:value
    });
  }

  async function saveProduct(e) {
    e.preventDefault();

    const response = await fetch('/api/admin/products',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'x-admin-password':password
      },
      body:JSON.stringify({
        ...product,
        sizes:product.sizes.split(',').map(x=>x.trim())
      })
    });

    const result = await response.json();
    setMessage(response.ok?'Product saved successfully!':result.error || 'Save failed');
  }

  if(!loggedIn) {
    return (
      <main className="section">
        <h1>LOOPER LEAP Admin</h1>
        <input
          type="password"
          placeholder="Admin Password"
          value={password}
          onChange={e=>setPassword(e.target.value)}
        />
        <button className="button" onClick={()=>setLoggedIn(true)}>
          Login
        </button>
      </main>
    );
  }

  return (
    <main className="section">
      <h1>LOOPER LEAP — Product Manager</h1>

      <form onSubmit={saveProduct}>
        {Object.keys(product).filter(x=>x!=='is_featured').map(field=>(
          <p key={field}>
            <input
              name={field}
              placeholder={field.toUpperCase()}
              value={product[field]}
              onChange={update}
              required={['name','slug','mrp','sale_price','stock_qty'].includes(field)}
            />
          </p>
        ))}

        <label>
          <input
            type="checkbox"
            name="is_featured"
            checked={product.is_featured}
            onChange={update}
          />
          Featured Product
        </label>

        <p>
          <button className="button" type="submit">
            Save Product
          </button>
        </p>
      </form>

      <p>{message}</p>
    </main>
  );
    }
