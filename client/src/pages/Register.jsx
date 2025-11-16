import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerUser, login } from '../api'

export default function Register() {
  const [name,setName] = useState('')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [loading,setLoading] = useState(false)
  const [err,setErr] = useState('')
  const nav = useNavigate()

  async function onSubmit(e){
    e.preventDefault()
    setLoading(true); setErr('')
    try{
      await registerUser(name,email,password)
      const { token } = await login(email,password)
      localStorage.setItem('token', token)
      nav('/dashboard')
    }catch(e){ setErr(e.message) }
    finally{ setLoading(false) }
  }

  return (
    <div className="hero">
      <div className="card">
        <div className="badge">Create account</div>
        <h2 style={{margin:'10px 0 6px'}}>Register</h2>
        <form className="form" onSubmit={onSubmit}>
          <input className="input" placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} />
          <input className="input" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
          <input className="input" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
          {err && <div className="helper" style={{color:'var(--danger)'}}>{err}</div>}
          <button className="btn primary" disabled={loading}>{loading?'Creating...':'Register'}</button>
        </form>
        <p className="helper" style={{marginTop:12}}>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  )
}
