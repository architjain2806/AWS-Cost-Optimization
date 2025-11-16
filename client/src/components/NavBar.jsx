import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'

export default function NavBar({ children }) {
  const nav = useNavigate()
  const token = localStorage.getItem('token')
  const logout = () => { localStorage.removeItem('token'); nav('/login') }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">AWS Cloud<br/>Cost-Optimization</div>
        <nav>
          <NavLink to="/dashboard" className={({isActive}) => isActive ? 'active' : ''}>Dashboard</NavLink>
          <NavLink to="/upload" className={({isActive}) => isActive ? 'active' : ''}>Uploads</NavLink>
          <NavLink to="/reports" className={({isActive}) => isActive ? 'active' : ''}>Reports</NavLink>
          <NavLink to="/settings" className={({isActive}) => isActive ? 'active' : ''}>Settings</NavLink>
        </nav>
        <div style={{flex:1}} />
        <div style={{display:'flex',gap:8,alignItems:'center'}}>
          <div style={{flex:1}} className="small">{token ? 'Signed in' : ''}</div>
          {token ? <button className="btn danger" onClick={logout}>Logout</button> : <NavLink to="/login">Login</NavLink>}
        </div>
      </aside>
      <main className="app-main">
        <div className="topbar">
          <div className="date">{new Date().toLocaleDateString()}</div>
          <div style={{display:'flex',gap:12,alignItems:'center'}}>
            <div className="avatar">U</div>
          </div>
        </div>

        {children}

      </main>
    </div>
  )
}
