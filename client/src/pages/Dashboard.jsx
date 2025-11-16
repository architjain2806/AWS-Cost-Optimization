import React, { useEffect, useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { getSummary, subscribeEvents, getItems } from '../api'
import { authHeaders } from '../api'
import CostChart from '../components/CostChart'
import StatCard from '../components/StatCard'

export default function Dashboard() {
  const [loading,setLoading]=useState(true)
  const [err,setErr]=useState('')
  const [summary,setSummary]=useState(null)
  const [notif, setNotif] = useState('')
  const notifTimeoutRef = useRef(null)
  const nav = useNavigate()

  // fetch helper so we can call it from event listener and button
  const fetchSummary = async (opts = { silent: false }) => {
    if (!opts.silent) setLoading(true)
    try{
      const data = await getSummary()
      setSummary(data)
      setErr('')
    }catch(e){
      setErr(e.message || 'Auth required')
      if (e.message?.toLowerCase().includes('auth')) { nav('/login') }
    }finally{ if (!opts.silent) setLoading(false) }
  }

  // helper to refresh items list
  const refreshItems = async () => {
    try{
      const body = await getItems(200)
      setItems(body.items || [])
    }catch(e){ console.error('Failed to fetch items', e) }
  }

  useEffect(()=>{
    // initial load
    fetchSummary()

    // listen for uploads or explicit triggers from other pages
    const handler = (evt) => {
      // read uploadId if provided so we can surface it and avoid races
      const uploadId = evt?.detail?.uploadId
      setNotif(uploadId ? `Upload ${uploadId} received — updating…` : 'Updates received — refreshing…')
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current)
      notifTimeoutRef.current = setTimeout(()=>setNotif(''), 4000)
      fetchSummary({ silent: true })
      refreshItems()
    }
    window.addEventListener('costs:updated', handler)

    // SSE subscription (kept in scope so we can close it on cleanup)
    const es = subscribeEvents((ev)=>{
      if (ev && ev.type === 'upload_completed') {
        setNotif('Upload completed on server — updating…')
        if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current)
        notifTimeoutRef.current = setTimeout(()=>setNotif(''), 4000)
        fetchSummary({ silent: true })
        refreshItems()
      }
    })

    return () => {
      window.removeEventListener('costs:updated', handler)
      try { es && es.close() } catch(e){}
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current)
    }
  },[])

  // load recent line items for detailed table
  const [items, setItems] = React.useState([])
  useEffect(()=>{
    (async ()=>{
      try{
        const body = await getItems(200)
        setItems(body.items || [])
      }catch(e){ console.error('Failed to fetch items', e) }
    })()
  },[])

  if (loading) return <div className="container"><div className="card">Loading dashboard…</div></div>
  if (err) return <div className="container"><div className="card" style={{color:'var(--danger)'}}>{err}</div></div>
  if (!summary) return null

  // prefer computing monthly trend from the detailed line items (reflects CSV rows)
  let chartSeries
  if (items && items.length > 0) {
    const agg = items.reduce((acc, it) => {
      try {
        const d = new Date(it.usageStartDate || it.createdAt)
        const month = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
        acc[month] = (acc[month] || 0) + (Number(it.cost) || 0)
      } catch (e) { }
      return acc
    }, {})
    const months = Object.keys(agg).sort()
    chartSeries = months.map(m => ({ label: m, value: agg[m] }))
  } else {
    chartSeries = (summary.monthly || []).map(m => ({ label: m.month, value: m.total }))
  }
  const recentUploads = summary.recentUploads || []

  // compute topService from items if server didn't provide it
  let computedTop = summary.topService
  // If we have line items, prefer the single highest-cost line item as the top cost driver
  if (items && items.length > 0) {
    const maxItem = items.reduce((max, it) => ((it.cost || 0) > (max.cost || 0) ? it : max), items[0] || { cost: 0, service: '-' })
    computedTop = { service: maxItem.service || (computedTop?.service || '-'), cost: maxItem.cost || (computedTop?.cost || 0) }
  } else if ((!computedTop || !computedTop.service) && items && items.length>0) {
    // fallback: aggregate by service if needed
    const byService = items.reduce((acc,it)=>{ acc[it.service] = (acc[it.service]||0)+(it.cost||0); return acc }, {})
    const best = Object.entries(byService).sort((a,b)=>b[1]-a[1])[0]
    if (best) computedTop = { service: best[0], cost: best[1] }
  }
  const topServiceToShow = computedTop

  return (
    <div className="container">
      {notif && <div style={{marginBottom:12}} className="helper">{notif}</div>}
      <div className="grid-4">
        <StatCard label="Total Cost" value={`$${(summary.totalCost||0).toFixed(2)}`} hint="Total across months" good={true} />
        <StatCard label="Avg. Daily Cost" value={`$${(summary.avgDaily||0).toFixed(2)}`} hint="Avg over last 30 days" />
        <StatCard label="Anomalies" value={summary.anomalies||0} hint="Detected this month" />
        <StatCard label="Top Cost Driver" value={topServiceToShow?.service || '-'} hint={`$${(topServiceToShow?.cost||0).toFixed(2)}`} />
      </div>

      <div style={{display:'grid',gridTemplateColumns:'3fr 1fr',gap:18,marginTop:18}}>
        <div className="card huge full-height">
          <h3 style={{marginTop:0}}>Monthly Trend</h3>
          <CostChart series={chartSeries} />
        </div>

        <div className="card full-height">
          <h3 style={{marginTop:0}}>Recent Uploads</h3>
          <table className="table recent">
            <thead>
              <tr><th>Filename</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {recentUploads.length===0 && <tr className="row"><td colSpan={3} style={{padding:16}}>No uploads yet</td></tr>}
              {(summary.recentUploads||[]).map((u,idx)=> (
                <tr key={idx} className="row"><td>{u.filename}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td>{u.status}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{marginTop:18}} className="card">
        <h3 style={{marginTop:0}}>Top Services — Line Items</h3>
        <table className="table recent">
          <thead><tr><th>Service</th><th>Usage Type</th><th>Region</th><th>Cost</th></tr></thead>
          <tbody>
            {items.length===0 && <tr className="row"><td colSpan={4} style={{padding:16}}>No line items yet</td></tr>}
            {items.slice(0,50).map((it,idx)=> (
              <tr className="row" key={idx}><td>{it.service}</td><td>{it.usageType}</td><td>{it.region}</td><td>${(it.cost||0).toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  )
}
