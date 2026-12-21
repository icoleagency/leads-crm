import { useState } from 'react'
import { Modal } from './DealTools'
import { patchLead } from './leadModel'
import { getCaller } from './activity'
import { stateRules, stateWarnings, defaultsFor, purchaseHtml, assignmentHtml, missing, DE_FORM_URL } from './contracts'

const C = {
  ink:'#081019', panel:'#102434', line:'#1d3a4a', cream:'#f4f1ea', orange:'#ff6b1a', muted:'#88a0b4',
  green:'#3fd08a', amber:'#f5b942', red:'#e5573f', blue:'#4aa8ff'
}
const useIsMobile = () => typeof window!=='undefined' && window.innerWidth < 760
const KINDS = { purchase:'Purchase agreement', assign:'Assignment contract' }
const inp = { background:C.ink, border:'1px solid '+C.line, borderRadius:8, color:C.cream, padding:'8px 10px', fontSize:13, width:'100%', boxSizing:'border-box', fontFamily:'inherit', outline:'none' }
const lab = { fontSize:11, color:C.muted, textTransform:'uppercase', letterSpacing:0.6, display:'block' }
const btn = (primary) => ({ background:primary?C.orange:'transparent', color:primary?C.ink:C.cream, border:'1px solid '+(primary?C.orange:C.line), borderRadius:9, padding:'8px 13px', fontSize:13, fontWeight:700, cursor:'pointer' })

// On a deal: buttons to fill a contract, plus a log of what was made.
export function ContractsSection({lead, onSaved}){
  const [kind,setKind] = useState(null)
  const docs = (lead.details && lead.details.docs) || []
  return (
    <div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button onClick={()=>setKind('purchase')} style={btn(false)}>Purchase agreement</button>
        <button onClick={()=>setKind('assign')} style={btn(false)}>Assignment contract</button>
      </div>
      {docs.length>0 && <div style={{marginTop:8,fontSize:12,color:C.muted,lineHeight:1.6}}>
        {docs.slice(0,4).map((x,i)=><div key={i}>{KINDS[x.kind]||x.kind} · {x.price?'$'+Number(x.price).toLocaleString():''} · {new Date(x.at).toLocaleDateString([], {month:'short',day:'numeric'})}{x.by?' · '+x.by:''}</div>)}
      </div>}
      {kind && <ContractBuilder lead={lead} kind={kind} onClose={()=>setKind(null)} onSaved={onSaved}/>}
    </div>
  )
}

function ContractBuilder({lead, kind, onClose, onSaved}){
  const isMobile = useIsMobile()
  const [f,setF] = useState(()=>defaultsFor(lead))
  const rules = stateRules(f.state, f.year_built)
  const [on,setOn] = useState(()=>Object.fromEntries(rules.map(r=>[r.k, !r.off])))
  const [deAttached,setDeAttached] = useState(false)
  const [msg,setMsg] = useState(null)
  const set = (k,v) => setF(x=>({...x,[k]:v}))
  const warns = stateWarnings(f.state)
  const miss = missing(kind, f)
  const isDE = String(f.state).toUpperCase()==='DE' && kind==='purchase'
  const picked = rules.filter(r=>r.required || on[r.k]).map(r=>r.k)
  const html = () => kind==='assign' ? assignmentHtml(f) : purchaseHtml(f, picked)

  async function log(how){
    const d = lead.details || {}
    const deal = { ...(d.deal||{}) }
    if(kind==='purchase'){ if(Number(f.emd)) deal.emd = Number(f.emd); if(f.title_co) deal.title_co = f.title_co }
    const docs = [{ kind, how, price: kind==='assign' ? Number(f.assign_price)||null : Number(f.price)||null, state:f.state, addons:kind==='purchase'?picked:[], by:getCaller()||null, at:new Date().toISOString() }, ...(d.docs||[])].slice(0,20)
    try{ await patchLead(lead, { deal, docs }); onSaved && onSaved() }catch{ /* the document still opened; logging is best-effort */ }
  }
  function check(){
    if(miss.length){ setMsg('Fill in: '+miss.join(', ')+'.'); return false }
    if(isDE && !deAttached){ setMsg('Delaware: download the official Commission form and confirm it will be attached.'); return false }
    setMsg(null); return true
  }
  function openPrint(){
    if(!check()) return
    const url = URL.createObjectURL(new Blob([html()], {type:'text/html'}))
    const w = window.open(url, '_blank')
    if(!w){ setMsg('Your browser blocked the new tab — allow pop-ups for this site and try again.'); return }
    w.addEventListener('load', ()=>{ try{ w.focus(); w.print() }catch{ /* user can press Ctrl+P */ } })
    setTimeout(()=>URL.revokeObjectURL(url), 60000)
    log('print')
  }
  function downloadWord(){
    if(!check()) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff'+html()], {type:'application/msword'}))
    a.download = (kind==='assign'?'Assignment':'Purchase Agreement')+' - '+(f.address||'property')+'.doc'
    document.body.appendChild(a); a.click(); a.remove()
    log('word')
  }

  const F = (k, l, type='text', span=1) => (
    <label key={k} style={{gridColumn:isMobile?'auto':'span '+span}}><span style={lab}>{l}</span>
      <input type={type} value={f[k]} onChange={e=>set(k,e.target.value)} style={{...inp,marginTop:4}}/></label>)
  const grid = { display:'grid', gridTemplateColumns:isMobile?'1fr':'1fr 1fr 1fr', gap:10, marginTop:10 }

  return (
    <Modal title={KINDS[kind]} sub={(lead.address||'')+(lead.city?', '+lead.city:'')} onClose={onClose} width={720}>
      <div style={{background:C.amber+'18',border:'1px solid '+C.amber+'55',borderRadius:10,padding:'9px 12px',fontSize:12.5,lineHeight:1.5,color:C.cream}}>
        Starting template, not legal advice. Have a real estate attorney in each state approve it once before you use it with sellers.
      </div>
      {warns.map((w,i)=><div key={i} style={{marginTop:8,background:(String(f.state).toUpperCase()==='DE'?C.red:C.blue)+'14',border:'1px solid '+(String(f.state).toUpperCase()==='DE'?C.red:C.blue)+'55',borderRadius:10,padding:'9px 12px',fontSize:12.5,lineHeight:1.5}}>{w}</div>)}

      <div style={grid}>
        {F('company','Your company (buyer)')}
        {F('signer','Signed by (your name)')}
        {kind==='assign' ? F('buyer','Cash buyer (assignee)') : F('seller','Seller name(s)')}
        {kind==='purchase' && F('seller2','Second seller (optional)')}
        {F('address','Property address', 'text', kind==='purchase'?2:1)}
        {F('city','City')}
        <label><span style={lab}>State</span><select value={f.state} onChange={e=>{ const st=e.target.value; set('state',st); const r = stateRules(st, f.year_built); setOn(Object.fromEntries(r.map(x=>[x.k,!x.off]))) }} style={{...inp,marginTop:4}}>
          <option value="">—</option>{['NJ','FL','DE','MD','OH','PA'].map(s=><option key={s}>{s}</option>)}</select></label>
        {F('zip','ZIP')}
        {F('county','County')}
        {kind==='purchase' && F('parcel','Parcel / tax ID')}
        {F('price','Your contract price $','number')}
        {kind==='purchase' ? <>{F('emd','Earnest money $','number')}{F('emd_days','EMD due (business days)','number')}{F('inspect_days','Inspection period (days)','number')}</>
          : <>{F('assign_price','Buyer\'s price $','number')}{F('buyer_emd','Buyer\'s deposit $','number')}{F('contract_date','Purchase agreement date','date')}</>}
        {F('title_co','Title company')}
        {F('closing','Close on or before','date')}
        {kind==='purchase' && <label><span style={lab}>Closing costs</span><select value={f.costs} onChange={e=>set('costs',e.target.value)} style={{...inp,marginTop:4}}>
          <option value="buyer">Buyer pays all closing costs</option><option value="custom">Split as customary in county</option></select></label>}
        {kind==='purchase' && F('year_built','Year built','number')}
      </div>
      {kind==='assign' && Number(f.assign_price)>0 && Number(f.price)>0 && <div style={{marginTop:10,fontSize:13}}>Your fee: <b style={{color:Number(f.assign_price)-Number(f.price)>0?C.green:C.red}}>${(Number(f.assign_price)-Number(f.price)).toLocaleString()}</b></div>}
      <label style={{display:'block',marginTop:10}}><span style={lab}>Additional terms (optional)</span>
        <textarea value={f.notes} onChange={e=>set('notes',e.target.value)} rows={2} style={{...inp,marginTop:4,resize:'vertical'}}/></label>

      {kind==='purchase' && <div style={{marginTop:14}}>
        <div style={{fontWeight:700,fontSize:13.5,marginBottom:6}}>State &amp; federal add-ons {f.state?'· '+f.state:''}</div>
        {!f.state && <div style={{fontSize:12.5,color:C.amber}}>Pick the state to load its required disclosures.</div>}
        {rules.map(r=><label key={r.k} style={{display:'flex',gap:8,alignItems:'flex-start',fontSize:12.5,padding:'4px 0',color:r.required?C.cream:C.muted}}>
          <input type="checkbox" checked={r.required||!!on[r.k]} disabled={r.required} onChange={e=>setOn({...on,[r.k]:e.target.checked})} style={{marginTop:2}}/>
          <span>{r.l}{r.required && <b style={{color:C.orange}}> · required</b>}</span></label>)}
        {isDE && <div style={{marginTop:8,fontSize:12.5,lineHeight:1.5}}>
          <a href={DE_FORM_URL} target="_blank" rel="noopener noreferrer" style={{color:C.orange,fontWeight:700}}>Download the official Delaware form ↗</a>
          <label style={{display:'flex',gap:8,marginTop:6}}><input type="checkbox" checked={deAttached} onChange={e=>setDeAttached(e.target.checked)}/>I'll fill out and attach the official form to this contract</label></div>}
      </div>}

      {msg && <div style={{marginTop:12,color:C.red,fontSize:13}}>{msg}</div>}
      <div style={{display:'flex',gap:8,marginTop:16,flexWrap:'wrap'}}>
        <button onClick={openPrint} style={btn(true)}>Open &amp; print / save PDF</button>
        <button onClick={downloadWord} style={btn(false)}>Download for Word</button>
        <button onClick={onClose} style={btn(false)}>Close</button>
      </div>
      <div style={{fontSize:11.5,color:C.muted,marginTop:8,lineHeight:1.5}}>Print it to sign in person, or save as PDF and upload it to DocuSign / Dropbox Sign. "Download for Word" lets you or your attorney edit the wording.</div>
    </Modal>
  )
}
