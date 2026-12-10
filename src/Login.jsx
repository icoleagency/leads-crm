import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { fetchAccess, sendLink, signOut, authErr } from './auth'
import App from './App.jsx'

const C = { ink:'#081019', navy:'#0b1826', panel:'#102434', line:'#1d3a4a', cream:'#f4f1ea', orange:'#ff6b1a', muted:'#88a0b4', green:'#3fd08a', red:'#e5573f', amber:'#f5b942' }
const page = { minHeight:'100vh', background:C.navy, color:C.cream, fontFamily:'Helvetica Neue,Arial,sans-serif', display:'flex', alignItems:'center', justifyContent:'center', padding:16, boxSizing:'border-box' }
const box = { width:'100%', maxWidth:380, background:C.panel, border:'1px solid '+C.line, borderRadius:18, padding:'28px 24px' }
const inp = { display:'block', width:'100%', boxSizing:'border-box', background:C.ink, border:'1px solid '+C.line, borderRadius:10, padding:'11px 12px', color:C.cream, fontSize:15, outline:'none', marginTop:5, fontFamily:'inherit' }
const lab = { display:'block', color:C.muted, fontSize:12.5, marginTop:12 }
const btn = { width:'100%', marginTop:18, background:C.orange, color:C.ink, border:'none', borderRadius:10, padding:'12px', fontSize:15, fontWeight:800, cursor:'pointer' }
const link = { display:'block', margin:'14px auto 0', background:'none', border:'none', color:C.muted, fontSize:12.5, cursor:'pointer', padding:0, textDecoration:'underline' }
const Logo = () => (
  <div style={{textAlign:'center',marginBottom:18}}>
    <div style={{fontFamily:'Georgia,serif',fontSize:24,fontWeight:800}}>WHOLESALE<span style={{color:C.orange}}>OS</span></div>
    <div style={{color:C.muted,fontSize:9.5,letterSpacing:2,textTransform:'uppercase',marginTop:4}}>by Icole Agency</div>
  </div>
)

// Wraps the whole CRM: nothing loads until someone with access signs in.
export default function AuthGate(){
  const [session,setSession] = useState(undefined)   // undefined = still checking
  const [access,setAccess] = useState(null)
  const [err,setErr] = useState('')

  useEffect(()=>{
    supabase.auth.getSession().then(({ data })=>setSession(data.session||null))
    const { data:{ subscription } } = supabase.auth.onAuthStateChange((event, s)=>setSession(s||null))
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{
    if(!session){ setAccess(null); return }
    let live = true
    setAccess(null); setErr('')
    fetchAccess(session.user).then(a=>{ if(live) setAccess(a) }).catch(e=>{ if(live) setErr(authErr(e)) })
    return ()=>{ live = false }
  },[session && session.user && session.user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if(session===undefined) return <div style={page}><div style={{color:C.muted}}>Loading…</div></div>
  if(!session) return <SignIn/>
  if(err) return (
    <div style={page}><div style={box}><Logo/>
      <div style={{color:C.red,fontSize:14,lineHeight:1.5}}>{err}</div>
      <button onClick={()=>window.location.reload()} style={btn}>Try again</button>
      <button onClick={signOut} style={link}>Sign out</button>
    </div></div>
  )
  if(!access) return <div style={page}><div style={{color:C.muted}}>Checking your access…</div></div>
  if(access.state==='none') return (
    <div style={page}><div style={box}><Logo/>
      <div style={{fontSize:16,fontWeight:700}}>No access yet</div>
      <div style={{color:C.muted,fontSize:13.5,lineHeight:1.55,marginTop:8}}>You're signed in as <b style={{color:C.cream}}>{session.user.email}</b>, but this login hasn't been given access to WholesaleOS. Ask the owner to add you under VA Workspace → Manage team → Logins.</div>
      <button onClick={signOut} style={btn}>Sign out</button>
    </div></div>
  )
  return <App access={{ ...access, email:session.user.email }} onSignOut={signOut}/>
}

// A sign-in link that failed comes back as #error=…&error_description=… in the address bar.
function linkError(){
  const h = new URLSearchParams(window.location.hash.slice(1)), q = new URLSearchParams(window.location.search)
  const e = h.get('error_code') || h.get('error_description') || q.get('error_description')
  if(!e) return null
  window.history.replaceState(null, '', window.location.pathname)
  return authErr(e)
}

function SignIn(){
  const [email,setEmail] = useState('')
  const [busy,setBusy] = useState(false)
  const [sent,setSent] = useState(false)
  const [msg,setMsg] = useState(()=>{ const e = linkError(); return e ? {ok:false,t:e} : null })
  async function submit(e){
    e.preventDefault(); setMsg(null)
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setMsg({ok:false,t:'Enter your email.'})
    setBusy(true)
    try{
      const { error } = await sendLink(email)
      // An email with no login gets the same answer, so nobody can test which emails have access.
      if(error && !/signups? not allowed|user not found|otp_disabled/i.test(error.message+' '+(error.code||''))) throw error
      setSent(true)
    }catch(er){ setMsg({ok:false,t:authErr(er)}) }
    setBusy(false)
  }
  if(sent) return (
    <div style={page}><div style={box}><Logo/>
      <div style={{fontSize:16,fontWeight:700}}>Check your email</div>
      <div style={{color:C.muted,fontSize:13.5,lineHeight:1.55,marginTop:8}}>If <b style={{color:C.cream}}>{email.trim()}</b> has access, a sign-in link is on its way. Tap it <b style={{color:C.cream}}>on this device</b> and you're in — you'll stay signed in here until you sign out.</div>
      <div style={{color:C.muted,fontSize:12.5,lineHeight:1.5,marginTop:10}}>Nothing after a few minutes? Check spam, or ask the owner for a sign-in link.</div>
      <button onClick={()=>{ setSent(false); setMsg(null) }} style={btn}>Use a different email</button>
    </div></div>
  )
  return (
    <div style={page}>
      <form onSubmit={submit} style={box}>
        <Logo/>
        <div style={{fontSize:16,fontWeight:700}}>Sign in</div>
        <div style={{color:C.muted,fontSize:13,marginTop:4,lineHeight:1.5}}>No password — we'll email you a sign-in link.</div>
        <label style={lab}>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={inp} autoFocus/></label>
        {msg && <div style={{color:msg.ok?C.green:C.red,fontSize:13,marginTop:12,lineHeight:1.45}}>{msg.t}</div>}
        <button type="submit" disabled={busy} style={{...btn,opacity:busy?0.7:1}}>{busy?'Sending…':'Email me a sign-in link'}</button>
      </form>
    </div>
  )
}
