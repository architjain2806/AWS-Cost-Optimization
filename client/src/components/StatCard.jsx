import React from 'react'

export default function StatCard({ label, value, hint, good=false }){
  return (
    <div className="card">
      <div className="muted">{label}</div>
      <div style={{fontSize:26,fontWeight:800,margin:'8px 0'}}>{value}</div>
      {hint && <div className="badge" style={{borderColor: good? 'rgba(52,211,153,.35)' : 'rgba(239,68,68,.35)'}}>
        {hint}
      </div>}
    </div>
  )
}

