import { supabase } from './supabaseClient'

// Who is signed in and what they're allowed to do.
// state: 'ok' (in crm_access) | 'none' (signed in but not given access) | 'setup' (lock-down SQL not run yet)
export async function fetchAccess(user){
  const { data, error } = await supabase.from('crm_access').select('role,member_id,email').eq('user_id', user.id).maybeSingle()
  if(error){
    if(/crm_access|schema cache|does not exist|relation/i.test(error.message)) return { state:'setup', role:'owner', member_id:null }
    throw error
  }
  if(!data) return { state:'none' }
  return { state:'ok', role:data.role, member_id:data.member_id }
}

// No passwords: we email a one-time sign-in link. shouldCreateUser:false means only people
// the owner already added can get a link — typing a new email never creates an account.
export const sendLink = email => supabase.auth.signInWithOtp({ email:email.trim().toLowerCase(), options:{ shouldCreateUser:false, emailRedirectTo:window.location.origin } })
export const signOut = () => supabase.auth.signOut()

export function authErr(e){
  const m = String((e && e.message) || e || '')
  if(/not authorized/i.test(m)) return 'Supabase won\'t email that address yet. Ask the owner for a sign-in link instead (VA Workspace → Manage team → Logins → Sign-in link).'
  if(/otp_expired|expired|invalid.*(link|token)/i.test(m)) return 'That sign-in link expired or was already used. Request a new one.'
  if(/email not confirmed/i.test(m)) return 'This login hasn\'t been confirmed yet. In Supabase → Authentication → Users, confirm the user (or re-create it with "Auto Confirm User").'
  if(/rate limit|too many|security purposes/i.test(m)) return 'Too many links sent for now — wait a bit and try again, or ask the owner for a sign-in link.'
  if(/failed to fetch|network|load failed/i.test(m)) return 'Can\'t reach the database (Supabase). If your internet is fine, open your Supabase dashboard — if the project says Paused, click Restore and try again in a few minutes. (Detail: '+m+')'
  if(m==='{}' || (e && e.name==='AuthRetryableFetchError')) return 'Supabase had a problem sending the email (status '+((e&&e.status)||'?')+'). Check Supabase → Authentication → Logs for the reason.'
  return m || 'Something went wrong.'
}

// Owner-only: create / link / remove team logins and make sign-in links through the team-access server function.
export async function teamAccess(action, payload={}){
  const { data:{ session } } = await supabase.auth.getSession()
  if(!session) throw new Error('Please sign in again.')
  const r = await fetch('/.netlify/functions/team-access', { method:'POST',
    headers:{ 'content-type':'application/json', authorization:'Bearer '+session.access_token },
    body:JSON.stringify({ action, ...payload }) })
  const j = await r.json().catch(()=>({ ok:false, error:'The server returned an unexpected answer.' }))
  if(!j.ok) throw new Error(j.error||'Something went wrong')
  return j
}
export async function listAccess(){
  const { data, error } = await supabase.from('crm_access').select('*').order('role').order('email')
  if(error) throw error
  return data||[]
}
