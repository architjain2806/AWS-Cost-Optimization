const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001'
 
export function authHeaders() {
   const token = localStorage.getItem('token')
   return token ? { Authorization: `Bearer ${token}` } : {}
 }
 
 export async function login(email, password) {
   const res = await fetch(`${API_URL}/api/auth/login`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ email, password })
   })
   if (!res.ok) {
     try { const body = await res.json(); throw new Error(body.message || 'Login failed') } catch (e) { throw new Error(res.statusText || 'Login failed') }
   }
   return res.json()
 }
 
 export async function registerUser(name, email, password) {
   const res = await fetch(`${API_URL}/api/auth/register`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ name, email, password })
   })
   if (!res.ok) {
     try { const body = await res.json(); throw new Error(body.message || 'Register failed') } catch (e) { throw new Error(res.statusText || 'Register failed') }
   }
   return res.json()
 }
 
 export async function getSummary() {
   const res = await fetch(`${API_URL}/api/costs/summary`, {
     headers: { ...authHeaders() }
   })
   if (!res.ok) {
     try { const body = await res.json(); throw new Error(body.message || 'Failed to fetch summary') } catch (e) { throw new Error(res.statusText || 'Failed to fetch summary') }
   }
   return res.json()
 }
 
 export async function uploadCsv(file, onProgress, force = false) {
   // Use XMLHttpRequest to support upload progress reporting
   return new Promise((resolve, reject) => {
     try {
       const xhr = new XMLHttpRequest()
       const url = `${API_URL}/api/costs/upload${force ? '?force=true' : ''}`
       xhr.open('POST', url)
       const token = localStorage.getItem('token')
       if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

       xhr.upload.onprogress = (e) => {
         if (e.lengthComputable && typeof onProgress === 'function') {
           onProgress(Math.round((e.loaded / e.total) * 100))
         }
       }

       xhr.onload = () => {
         if (xhr.status >= 200 && xhr.status < 300) {
           try { resolve(JSON.parse(xhr.responseText)) } catch (e) { resolve({ success: true }) }
         } else {
           try { const body = JSON.parse(xhr.responseText); reject(new Error(body.message || xhr.statusText)) } catch (e) { reject(new Error(xhr.statusText || 'Upload failed')) }
         }
       }
       xhr.onerror = () => reject(new Error('Network error'))

       const form = new FormData()
       form.append('file', file)
       xhr.send(form)
     } catch (err) {
       reject(err)
     }
   })
 }
 
 export async function listUploads() {
   const res = await fetch(`${API_URL}/api/costs/uploads`, { headers: { ...authHeaders() } })
   if (!res.ok) {
     try { const body = await res.json(); throw new Error(body.message || 'Failed to list uploads') } catch (e) { throw new Error(res.statusText || 'Failed to list uploads') }
   }
   return res.json()
 }
 
 export function subscribeEvents(onEvent){
   try{
     const es = new EventSource(`${API_URL}/api/events`)
     es.onopen = () => { console.info('SSE connection opened to', `${API_URL}/api/events`) }
     es.onmessage = (e)=>{
       try{ const data = JSON.parse(e.data); console.debug('SSE message', data); onEvent && onEvent(data) }catch(e){ console.warn('Failed to parse SSE message', e) }
     }
     es.onerror = (err)=>{ console.error('SSE error', err); /* keep connection open so browser can attempt reconnect */ }
     return es
   }catch(e){ console.error('Failed to subscribe to events', e); return null }
 }
 
 export async function getItems(limit = 200) {
   const res = await fetch(`${API_URL}/api/costs/items?limit=${encodeURIComponent(limit)}`, { headers: { ...authHeaders() } })
   if (!res.ok) {
     try { const body = await res.json(); throw new Error(body.message || 'Failed to fetch items') } catch (e) { throw new Error(res.statusText || 'Failed to fetch items') }
   }
   return res.json()
 }
