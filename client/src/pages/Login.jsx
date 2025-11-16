import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login } from '../api'

export default function Login() {
  const [email,setEmail] = useState('demo@demo.com')
  const [password,setPassword] = useState('password')
  const [loading,setLoading] = useState(false)
  const [err,setErr] = useState('')
  const nav = useNavigate()

  async function onSubmit(e){
    e.preventDefault()
    setLoading(true); setErr('')
    try{
      const { token } = await login(email,password)
      localStorage.setItem('token', token)
      nav('/dashboard')
    }catch(e){ setErr(e.message) }
    finally{ setLoading(false) }
  }

  return (
    <div className="hero">
      <div className="card">
        <div className="badge">Welcome back</div>
        <h2 style={{margin:'10px 0 6px'}}>Login</h2>
        <p className="helper">Use your credentials to continue.</p>
        <form className="form" onSubmit={onSubmit}>
          <input className="input" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
          <input className="input" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
          {err && <div className="helper" style={{color:'var(--danger)'}}>{err}</div>}
          <button className="btn primary" disabled={loading}>{loading?'Logging in...':'Login'}</button>
        </form>
        <p className="helper" style={{marginTop:12}}>
          No account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  )
}
