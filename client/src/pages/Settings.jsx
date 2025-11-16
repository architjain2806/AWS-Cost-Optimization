import React, { useState, useEffect } from 'react'

export default function Settings(){
  const [enableSSE, setEnableSSE] = useState(true)
  const [showAnomalies, setShowAnomalies] = useState(true)

  useEffect(()=>{
    const s = localStorage.getItem('enableSSE')
    if (s !== null) setEnableSSE(s === 'true')
    const a = localStorage.getItem('showAnomalies')
    if (a !== null) setShowAnomalies(a === 'true')
  },[])

  function save(){
    localStorage.setItem('enableSSE', String(enableSSE))
    localStorage.setItem('showAnomalies', String(showAnomalies))
    alert('Settings saved')
  }

  return (
    <div className="container">
      <div className="card" style={{maxWidth:720}}>
        <h3 style={{marginTop:0}}>Settings</h3>
        <div style={{display:'grid',gap:12}}>
          <label className="small">Enable Real-time Updates (SSE)
            <div>
              <input type="checkbox" checked={enableSSE} onChange={e=>setEnableSSE(e.target.checked)} />
            </div>
          </label>

          <label className="small">Show Anomalies
            <div>
              <input type="checkbox" checked={showAnomalies} onChange={e=>setShowAnomalies(e.target.checked)} />
            </div>
          </label>

          <div style={{display:'flex',gap:8}}>
            <button className="btn primary" onClick={save}>Save</button>
          </div>
        </div>
      </div>
    </div>
  )
}
