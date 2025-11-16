import React, { useState, useRef } from 'react'

export default function FileDropzone({ onFile }){
  const [drag, setDrag] = useState(false)
  const inputRef = useRef()

  const onDrop = (e) => {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFile(f)
  }
  return (
    <>
      <div
        className={`drop ${drag?'drag':''}`}
        onDragOver={e=>{e.preventDefault();setDrag(true)}}
        onDragLeave={()=>setDrag(false)}
        onDrop={onDrop}
        onClick={()=>inputRef.current?.click()}
      >
        <div className="title" style={{fontSize:18,margin:0}}>Drop AWS CSV here</div>
        <div className="muted">or click to select</div>
      </div>
      <input ref={inputRef} type="file" accept=".csv" style={{display:'none'}}
             onChange={e=>e.target.files?.[0] && onFile(e.target.files[0])}/>
    </>
  )
}
