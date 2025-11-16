import React, { useState, useEffect } from 'react'
import { uploadCsv, listUploads } from '../api'
import { useNavigate } from 'react-router-dom'

export default function Upload(){
  const [file,setFile] = useState(null)
  const [msg,setMsg] = useState('')
  const [loading,setLoading] = useState(false)
  const [progress,setProgress] = useState(0)
  const [history,setHistory] = useState([])
  const nav = useNavigate()

  useEffect(()=>{ (async ()=>{ try{ const r = await listUploads(); setHistory(r.items || []) }catch(e){} })() }, [])

  async function onUpload(e){
    e.preventDefault()
    if(!file) return setMsg('Choose a CSV file first')
    setLoading(true); setMsg('')
    try{
      const r = await uploadCsv(file, (p)=>setProgress(p))
      // debug: show server response so we can verify uploadId and status in console
      try { console.debug('uploadCsv response', r) } catch(e){}
      setMsg('Upload successful. Parsing started.')
      // refresh local upload history, then notify and navigate
      try{
        const h = await listUploads()
        setHistory(h.items || [])
      }catch(e){}
      try {
        // include uploadId so listeners can target updates and avoid races
        const uploadId = r?.uploadId || null
        // wait for server to finish processing this upload (poll listUploads)
        let finalStatus = null
        if (uploadId) {
          setMsg('Upload received. Waiting for server to finish parsing...')
          const start = Date.now()
          const timeoutMs = 30000 // 30s
          try {
            while (Date.now() - start < timeoutMs) {
              try {
                const h2 = await listUploads()
                setHistory(h2.items || [])
                const found = (h2.items || []).find(it => it._id === uploadId)
                if (found && found.status && found.status !== 'processing') { finalStatus = found.status; break }
              } catch (e) { /* ignore transient errors */ }
              await new Promise(res => setTimeout(res, 1000))
            }
          } catch (e) { console.debug('Polling error', e) }
        }

        const ev = new CustomEvent('costs:updated', { detail: { uploadId, status: finalStatus } })
        console.debug('dispatching costs:updated', ev)
        window.dispatchEvent(ev)
      } catch(e){}
      nav('/dashboard')
    }catch(e){
      setMsg(e.message || 'Upload failed')
    }finally{
      setLoading(false)
      setProgress(0)
      try{ const r = await listUploads(); setHistory(r.items || []) }catch(e){}
    }
  }

  return (
    <div className="container">
      <div className="card" style={{maxWidth:800,margin:'0 auto'}}>
        <h3 style={{marginTop:0}}>Upload AWS Billing CSV</h3>
        <p className="helper">Only CSV is supported. Field name should match your backend parser.</p>
        <form className="form" onSubmit={onUpload}>
          <input type="file" accept=".csv,text/csv" className="input"
                 onChange={e=>setFile(e.target.files?.[0] || null)} />
          {progress>0 && <div className="helper">Uploading: {progress}%</div>}
          {msg && <div className="helper" style={{color: msg.includes('success')?'var(--accent-2)':'var(--danger)'}}>{msg}</div>}
          <div style={{display:'flex',gap:10}}>
            <button className="btn" type="button" onClick={()=>nav('/dashboard')}>Back</button>
            <button className="btn primary" disabled={loading}>{loading?'Uploading…':'Upload'}</button>
          </div>
        </form>

        {history.length>0 && (
          <div style={{marginTop:20}}>
            <h4>Previous uploads</h4>
            <div style={{display:'flex',justifyContent:'flex-end',marginBottom:8}}>
              <button className="btn" onClick={async ()=>{ try{ const r = await listUploads(); setHistory(r.items||[]); window.dispatchEvent(new CustomEvent('costs:updated', { detail: { source: 'manual' } })) }catch(e){} }}>Refresh</button>
            </div>
            <ul>
              {history.map(u=> (
                <li key={u._id}>{u.filename} — {u.rowCount || 0} rows — {u.status} — {new Date(u.createdAt).toLocaleString()}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
