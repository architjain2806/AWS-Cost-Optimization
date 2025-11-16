import React from 'react'

export default function Reports(){
  return (
    <div className="container">
      <div className="card" style={{maxWidth:1000}}>
        <h3 style={{marginTop:0}}>Reports</h3>
        <p className="small">Generate CSV export of current data or view pre-built reports.</p>
        <div style={{display:'flex',gap:12,marginTop:12}}>
          <button className="btn">Export CSV</button>
          <button className="btn">Monthly Report</button>
          <button className="btn">Cost By Service</button>
        </div>
      </div>
    </div>
  )
}
