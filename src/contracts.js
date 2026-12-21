// Contract templates: purchase agreement (seller -> you) and assignment (you -> cash buyer),
// with state add-ons picked from the property's state. Output is a printable HTML page.
// These are starting templates, not legal advice — have a local real estate attorney approve them before use.
import { money } from './leadModel'

export const COMPANY_DEFAULT = 'Coleman Home Buyers'
export const DE_FORM_URL = 'https://dprfiles.delaware.gov/realestate/DPR_Disclousre_for%20_Wholesale_Transaction_2026.pdf'

const esc = v => String(v==null?'':v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const blank = (v, w=160) => v!==undefined && v!==null && String(v).trim()!=='' ? '<b>'+esc(v)+'</b>' : '<span class="blank" style="min-width:'+w+'px"></span>'
const cash = v => Number(v) ? money(Number(v)) : ''
const day = v => { if(!v) return ''; const d = new Date(v+'T12:00:00'); return isNaN(d) ? v : d.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) }

// What each state adds. `required` add-ons are always on; the others are suggestions you can turn off.
export function stateRules(state, yearBuilt){
  const st = String(state||'').toUpperCase()
  const out = []
  if(st==='FL'){
    out.push({ k:'fl_radon', l:'Radon gas notice (Fla. Stat. 404.056)', required:true })
    out.push({ k:'fl_tax', l:'Property tax disclosure summary (Fla. Stat. 689.261)', required:true })
    out.push({ k:'fl_flood', l:'Seller flood disclosure (Fla. Stat. 689.302)', required:true })
    out.push({ k:'fl_hoa', l:'Property is in an HOA — attach the HOA disclosure (Fla. Stat. 720.401)', required:false, off:true })
  }
  if(st==='NJ') out.push({ k:'nj_review', l:'3-business-day attorney review clause (customary in NJ, not required for you as an unlicensed buyer)', required:false, off:true })
  if(st==='DE') out.push({ k:'de_wholesale', l:'Delaware wholesale rules: official Commission disclosure form + 21-day seller cancellation', required:true })
  if(st==='MD') out.push({ k:'md_assign', l:'Maryland notice of intent to assign (Real Prop. 10-715, owner-occupied homes)', required:true })
  if(st==='OH') out.push({ k:'oh_wholesale', l:'Ohio separate wholesaler disclosure, signed before the contract (Ohio Rev. Code 5301.95)', required:true })
  const yb = Number(yearBuilt)
  out.push({ k:'lead', l:'Lead-based paint disclosure (federal law, homes built before 1978)'+(yb?' — built '+yb:''), required: yb>0 && yb<1978, off: yb>=1978 })
  return out
}

// Plain-English warnings shown in the CRM before you send anything.
export function stateWarnings(state){
  const st = String(state||'').toUpperCase()
  if(st==='DE') return ['Delaware now regulates wholesaling. Since Aug 30, 2026 every wholesale contract must include the Real Estate Commission\'s "Disclosure for Wholesale Transaction" form, and the seller can cancel for any reason for 21 days. The form asks for the wholesaler\'s Delaware license number, and a license requirement is phasing in — talk to a Delaware real estate attorney about working through a licensee before your next DE contract.']
  if(st==='OH') return ['Ohio (since March 2, 2026) requires a separate, signed disclosure given before the contract. If it\'s missing, the seller can cancel any time before closing. Have an Ohio attorney confirm the exact wording below.']
  if(st==='MD') return ['Maryland (since Oct 1, 2025): for owner-occupied homes you must disclose in writing, before the contract, that you may assign it — or the seller can rescind before closing.']
  if(st==='NJ') return ['New Jersey has no wholesaling statute in effect yet, but bill A4278 (introduced Feb 2026) would require a real estate license for wholesale deals. Keep an eye on it.']
  if(st==='FL') return ['Florida requires the radon, property-tax and flood disclosures at or before signing. They are included below; the seller fills in the flood checkboxes.']
  return []
}

export function defaultsFor(lead){
  const d = (lead && lead.details) || {}, deal = d.deal || {}, dispo = d.dispo || {}
  return {
    company: COMPANY_DEFAULT, signer:'', seller:lead?.name||'', seller2:'',
    address:lead?.address||'', city:lead?.city||'', state:lead?.state||'', zip:d.zip||'', county:d.county||'', parcel:d.parcel||d.apn||'',
    price: deal.contract_price||'', emd: deal.emd||'', emd_days:'3', title_co: deal.title_co||'', inspect_days:'10',
    closing: deal.closing_date||'', costs:'buyer', occupied: d.occupancy==='Owner occupied',
    contract_date: deal.contract_date||'', buyer: deal.buyer||'', buyer_emd: dispo.emd||'', assign_price: deal.assign_price||dispo.asking||'',
    year_built: d.year_built||'', notes:'',
  }
}

const CSS = `
  @page { size: letter; margin: 0.8in; }
  body{font-family:Georgia,'Times New Roman',serif;color:#111;font-size:11.5pt;line-height:1.5;max-width:7.2in;margin:24px auto;padding:0 16px}
  h1{font-size:17pt;text-align:center;margin:0 0 4px;letter-spacing:.5px}
  h2{font-size:12pt;margin:20px 0 6px;text-transform:uppercase;letter-spacing:.4px}
  .sub{text-align:center;color:#444;font-size:10pt;margin-bottom:18px}
  .blank{display:inline-block;border-bottom:1px solid #111;height:1em;vertical-align:baseline}
  ol{padding-left:20px} li{margin:6px 0}
  .box{border:1.5px solid #111;padding:10px 12px;margin:12px 0}
  .caps{text-transform:uppercase;font-weight:bold}
  .big{font-size:12.5pt;font-weight:bold}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:28px 36px;margin-top:26px}
  .sig div{border-top:1px solid #111;padding-top:4px;font-size:10pt}
  .page{page-break-before:always}
  .draft{border:1px dashed #b45309;background:#fffbeb;color:#92400e;font:10pt Arial,sans-serif;padding:8px 10px;margin-bottom:16px}
  .cb{display:inline-block;width:11px;height:11px;border:1px solid #111;margin:0 4px -1px 0}
  @media print{ .draft{display:none} body{margin:0;max-width:none} }`

function sigBlock(left, right){
  return '<div class="sig">'+[...left,...right].map(x=>'<div>'+x+'</div>').join('')+'</div>'
}
const sellerSigs = f => [ 'Seller: '+esc(f.seller)+'&nbsp;&nbsp;&nbsp;Date', ...(f.seller2?['Seller: '+esc(f.seller2)+'&nbsp;&nbsp;&nbsp;Date']:['Seller (all owners of record / spouse if homestead)&nbsp;&nbsp;&nbsp;Date']) ]
const buyerSig = f => [ 'Buyer: '+esc(f.company)+(f.signer?', by '+esc(f.signer):'')+'&nbsp;&nbsp;&nbsp;Date' ]

// ---------- state add-on pages ----------
function addendum(k, f){
  const prop = esc([f.address, f.city, f.state, f.zip].filter(Boolean).join(', '))
  if(k==='fl_radon') return `<h2>Radon Gas</h2><p class="box">RADON GAS: Radon is a naturally occurring radioactive gas that, when it has accumulated in a building in sufficient quantities, may present health risks to persons who are exposed to it over time. Levels of radon that exceed federal and state guidelines have been found in buildings in Florida. Additional information regarding radon and radon testing may be obtained from your county health department.</p>`
  if(k==='fl_tax') return `<h2>Property Tax Disclosure Summary</h2><p class="box caps">Buyer should not rely on the seller's current property taxes as the amount of property taxes that the buyer may be obligated to pay in years subsequent to purchase. A change of ownership or property improvements triggers reassessments of the property that could result in higher property taxes. If you have any questions concerning valuation, contact the county property appraiser's office for information.</p>`
  if(k==='fl_flood') return `<h2>Flood Disclosure (Seller to complete)</h2><div class="box"><p><b>Flood Insurance:</b> Homeowners' insurance policies do not include coverage for damage resulting from floods. Buyer is encouraged to discuss the need to purchase separate flood insurance coverage with Buyer's insurance agent.</p>
    <p>(1) Seller has <span class="cb"></span> has no <span class="cb"></span> knowledge of any flooding that has damaged the Property during Seller's ownership of the Property.</p>
    <p>(2) Seller has <span class="cb"></span> has not <span class="cb"></span> filed a claim with an insurance provider relating to flood damage on the Property, including, but not limited to, a claim with the National Flood Insurance Program.</p>
    <p>(3) Seller has <span class="cb"></span> has not <span class="cb"></span> received assistance for flood damage to the Property, including, but not limited to, assistance from the Federal Emergency Management Agency.</p>
    <p style="font-size:10pt">For purposes of this disclosure, "flooding" means a general or temporary condition of partial or complete inundation of the Property caused by the overflow of inland or tidal waters; the unusual and rapid accumulation of runoff or surface waters from any established water source, such as a river, stream, or drainage ditch; or sustained periods of standing water resulting from rainfall.</p>
    ${sigBlock(['Seller&nbsp;&nbsp;&nbsp;Date'],['Seller&nbsp;&nbsp;&nbsp;Date'])}</div>`
  if(k==='fl_hoa') return `<h2>Homeowners' Association</h2><p>The Property is subject to a homeowners' association. The HOA disclosure summary required by Florida Statutes section 720.401 is attached and incorporated into this Agreement. IF THE DISCLOSURE SUMMARY REQUIRED BY SECTION 720.401, FLORIDA STATUTES, HAS NOT BEEN PROVIDED TO THE PROSPECTIVE PURCHASER BEFORE EXECUTING THIS CONTRACT FOR SALE, THIS CONTRACT IS VOIDABLE BY BUYER BY DELIVERING TO SELLER OR SELLER'S AGENT OR REPRESENTATIVE WRITTEN NOTICE OF THE BUYER'S INTENTION TO CANCEL WITHIN 3 DAYS AFTER RECEIPT OF THE DISCLOSURE SUMMARY OR PRIOR TO CLOSING, WHICHEVER OCCURS FIRST.</p>`
  if(k==='nj_review') return `<h2>Attorney Review</h2><p>Either party may have this Agreement reviewed by an attorney. This Agreement will be legally binding at the end of a three-business-day period unless an attorney for Buyer or Seller reviews and disapproves of the Agreement. The three-day period begins on the date a fully signed copy is delivered to both parties; Saturdays, Sundays and legal holidays are not counted. An attorney may disapprove by written notice delivered by email, overnight mail, fax, or personal delivery to the other party within the three-day period.</p>`
  if(k==='de_wholesale') return `<h2>Delaware Wholesale Transaction</h2><div class="box"><p class="big">This is a wholesale transaction.</p>
    <p>Buyer intends to assign or transfer its interest in this Agreement to another person for compensation, and may receive a substantial amount of money for doing so without any additional money to Seller.</p>
    <p>The Delaware Real Estate Commission's <b>Disclosure for Wholesale Transaction</b> form is attached to and made part of this Agreement. Seller may obtain an appraisal, consult a real estate licensee not affiliated with Buyer, or consult a Delaware attorney before signing.</p>
    <p><b>Seller's right to cancel:</b> Seller may cancel this Agreement for any reason until midnight of the twenty-first (21st) calendar day after the date this Agreement is signed by all parties, or until conveyance, whichever occurs first, by certified mail (return receipt) or other delivery, including electronic or personal delivery, for which Seller keeps proof of sending. Within ten (10) business days after receiving a notice of cancellation, Buyer will refund all payments of any kind made by Seller.</p>
    <p>Last day to cancel: ${blank('',200)}</p></div>
    <p style="font-size:10pt">Attach the official Commission form: ${esc(DE_FORM_URL)}</p>`
  if(k==='md_assign') return `<div class="page"></div><h1>Notice of Intent to Assign</h1><div class="sub">Given to Seller before signing the contract of sale · Md. Code, Real Property § 10-715</div>
    <p>Property: ${prop}</p>
    <div class="box"><p class="big">${esc(f.company)} is a wholesale buyer.</p><p>${esc(f.company)} is entering into a contract to buy your property in order to assign the contract to another person for a fee. ${esc(f.company)} may not close on the purchase itself. You may wish to consult an attorney or a licensed real estate professional before signing. If this notice is not given to you in writing before you sign the contract, you may have the right to rescind the contract before closing.</p></div>
    ${sigBlock(sellerSigs(f), buyerSig(f))}`
  if(k==='oh_wholesale') return `<div class="page"></div><h1 style="font-size:20pt">Wholesaler Disclosure</h1><div class="sub">Separate disclosure required before the purchase contract · Ohio Rev. Code § 5301.95 · confirm exact wording with an Ohio attorney</div>
    <div style="font-size:12.5pt;font-weight:bold;line-height:1.6"><p>Property: ${prop}</p>
    <p>${esc(f.company)} IS A WHOLESALER UNDER OHIO LAW.</p>
    <p>${esc(f.company)} INTENDS TO SELL OR ASSIGN ITS INTEREST IN YOUR PURCHASE CONTRACT TO ANOTHER BUYER FOR A PROFIT, OR MAY NOT BUY YOUR PROPERTY ITSELF.</p>
    <p>THE PRICE IN YOUR CONTRACT MAY BE LESS THAN THE PROPERTY'S MARKET VALUE. YOU MAY WISH TO GET AN APPRAISAL OR CONSULT A REAL ESTATE LICENSEE OR ATTORNEY BEFORE SIGNING.</p>
    <p>IF YOU DID NOT RECEIVE AND SIGN THIS DISCLOSURE BEFORE SIGNING THE PURCHASE CONTRACT, YOU MAY CANCEL THE CONTRACT AT ANY TIME BEFORE CLOSING.</p></div>
    ${sigBlock(sellerSigs(f), buyerSig(f))}`
  if(k==='lead') return `<div class="page"></div><h1>Lead-Based Paint Disclosure</h1><div class="sub">Housing built before 1978 · 42 U.S.C. 4852d / 24 CFR Part 35 · Property: ${prop}</div>
    <p class="box"><b>Lead Warning Statement.</b> Every purchaser of any interest in residential real property on which a residential dwelling was built prior to 1978 is notified that such property may present exposure to lead from lead-based paint that may place young children at risk of developing lead poisoning. Lead poisoning in young children may produce permanent neurological damage, including learning disabilities, reduced intelligence quotient, behavioral problems, and impaired memory. Lead poisoning also poses a particular risk to pregnant women. The seller of any interest in residential real property is required to provide the buyer with any information on lead-based paint hazards from risk assessments or inspections in the seller's possession and notify the buyer of any known lead-based paint hazards. A risk assessment or inspection for possible lead-based paint hazards is recommended prior to purchase.</p>
    <p><b>Seller's disclosure</b><br>(a) <span class="cb"></span> Known lead-based paint and/or hazards are present (explain): ${blank('',260)}<br>&nbsp;&nbsp;&nbsp;&nbsp;<span class="cb"></span> Seller has no knowledge of lead-based paint and/or hazards in the housing.<br>
    (b) <span class="cb"></span> Seller has provided Buyer with all available records and reports (list): ${blank('',220)}<br>&nbsp;&nbsp;&nbsp;&nbsp;<span class="cb"></span> Seller has no reports or records pertaining to lead-based paint and/or hazards in the housing.</p>
    <p><b>Buyer's acknowledgment</b><br>(c) ____ Buyer has received copies of all information listed above. (d) ____ Buyer has received the pamphlet <i>Protect Your Family from Lead in Your Home</i>.<br>
    (e) Buyer has <span class="cb"></span> received a 10-day opportunity (or mutually agreed period) to conduct a risk assessment or inspection, or <span class="cb"></span> waived the opportunity.</p>
    <p style="font-size:10pt">Certification: the parties have reviewed the information above and certify, to the best of their knowledge, that it is true and accurate.</p>
    ${sigBlock(sellerSigs(f), buyerSig(f))}`
  return ''
}

// ---------- purchase agreement ----------
export function purchaseHtml(f, on){
  const prop = [f.address, f.city, f.state, f.zip].filter(Boolean).join(', ')
  const costs = f.costs==='buyer' ? 'Buyer will pay all of the closing costs for this transaction, including Seller\'s customary costs, except that Seller will pay any liens, judgments, unpaid taxes, utilities, municipal charges, HOA dues, and payoffs owed on the Property, which will be paid from Seller\'s proceeds at closing.'
    : 'Closing costs will be paid as customary in the county where the Property is located. Seller will pay any liens, judgments, unpaid taxes, utilities, municipal charges, HOA dues, and payoffs owed on the Property from Seller\'s proceeds at closing.'
  const deed = String(f.state).toUpperCase()==='NJ' ? 'a bargain and sale deed with covenants against grantor\'s acts' : 'a general warranty deed (or other deed customary in the state that conveys marketable title)'
  const add = on.filter(k=>!['md_assign','oh_wholesale','lead'].includes(k))
  const pages = on.filter(k=>['md_assign','oh_wholesale','lead'].includes(k))
  return `<!doctype html><html><head><meta charset="utf-8"><title>Purchase Agreement – ${esc(f.address)}</title><style>${CSS}</style></head><body>
  <div class="draft">TEMPLATE — have a local real estate attorney approve this form before using it. Print or save as PDF with Ctrl+P / ⌘P.</div>
  <h1>Real Estate Purchase and Sale Agreement</h1><div class="sub">As-is cash purchase</div>
  <ol>
  <li><b>Parties.</b> ${blank(f.seller,220)}${f.seller2?' and '+blank(f.seller2):''} ("Seller") agrees to sell, and ${blank(f.company)} and/or assigns ("Buyer") agrees to buy, the Property below on these terms.</li>
  <li><b>Property.</b> ${blank(prop,320)}, ${blank(f.county,110)} County, Parcel/Tax ID ${blank(f.parcel,120)}, with all improvements and fixtures (the "Property"). The legal description will be as shown in Seller's vesting deed and the title commitment.</li>
  <li><b>Purchase price.</b> ${blank(cash(f.price),120)}, paid in cash or certified funds at closing. No financing contingency.</li>
  <li><b>Earnest money.</b> Buyer will deposit ${blank(cash(f.emd),90)} with ${blank(f.title_co,200)} ("Title Company") within ${blank(f.emd_days,30)} business days after this Agreement is signed by all parties. It will be credited to Buyer at closing.</li>
  <li><b>Condition; inspection period.</b> Seller is selling the Property <b>as-is</b>, and Buyer is not asking Seller for repairs. Buyer has ${blank(f.inspect_days,30)} days after the date this Agreement is signed by all parties to inspect the Property. During that period Buyer may cancel this Agreement for any reason by written notice to Seller, and the earnest money will be returned to Buyer. Seller will provide reasonable access to the Property, with notice, for Buyer and Buyer's inspectors, contractors, lenders, and partners.</li>
  <li><b>Title.</b> Seller will convey marketable title by ${deed}, free of liens and encumbrances except standard utility easements and recorded restrictions that do not affect use as a residence. If title is not marketable, Seller may cure within 30 days; if not cured, Buyer may cancel and receive its earnest money back or accept title as it is.</li>
  <li><b>Closing.</b> Closing will take place at the Title Company on or before ${blank(day(f.closing),150)}, or sooner by agreement. ${costs}</li>
  <li><b>Possession.</b> Seller will deliver possession at closing, with the Property vacant${f.occupied?'':' (unless otherwise agreed in writing for existing tenants)'}, broom clean, and with all keys. Personal property left after closing is considered abandoned.</li>
  <li><b>Assignment; Buyer's role.</b> Buyer may assign this Agreement without Seller's consent. <b>Seller understands that Buyer is a real estate investor who may assign this Agreement to another buyer and receive a fee for doing so, or may not close on the purchase itself.</b> Buyer is not acting as Seller's real estate agent or broker and does not represent Seller. Seller has been advised that Seller may consult an attorney, appraiser, or real estate licensee before signing.</li>
  <li><b>No brokers.</b> Neither party has used a real estate broker for this transaction, and no commission is owed by Seller.</li>
  <li><b>Risk of loss.</b> Seller keeps the risk of loss until closing. If the Property is materially damaged before closing, Buyer may cancel and receive its earnest money back, or close and receive any insurance proceeds.</li>
  <li><b>Default.</b> If Buyer fails to perform, Seller's sole remedy is to keep the earnest money as liquidated damages. If Seller fails to perform, Buyer may seek specific performance or the return of its earnest money.</li>
  <li><b>Seller's statements.</b> Seller states that Seller has the authority to sell the Property, that all owners of record (and any spouse with a homestead or marital interest) will sign the deed, and that Seller has disclosed all known material defects and any notices of code violations, liens, or foreclosure.</li>
  ${f.notes?'<li><b>Additional terms.</b> '+esc(f.notes)+'</li>':''}
  <li><b>General.</b> This Agreement is the entire agreement between the parties and may be changed only in writing. It is governed by the laws of the state where the Property is located. Time is of the essence. Signatures may be electronic and in counterparts.${add.length?' The addenda below are part of this Agreement.':''}</li>
  </ol>
  ${add.map(k=>addendum(k,f)).join('')}
  ${sigBlock(sellerSigs(f), buyerSig(f))}
  ${pages.map(k=>addendum(k,f)).join('')}
  </body></html>`
}

// ---------- assignment of contract ----------
export function assignmentHtml(f){
  const prop = [f.address, f.city, f.state, f.zip].filter(Boolean).join(', ')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Assignment – ${esc(f.address)}</title><style>${CSS}</style></head><body>
  <div class="draft">TEMPLATE — have a local real estate attorney approve this form before using it. Print or save as PDF with Ctrl+P / ⌘P.</div>
  <h1>Assignment of Real Estate Purchase Agreement</h1><div class="sub">Assignment of contract interest</div>
  <ol>
  <li><b>Parties.</b> ${blank(f.company)} ("Assignor") assigns to ${blank(f.buyer,220)} ("Assignee") all of Assignor's rights and obligations under the Real Estate Purchase and Sale Agreement dated ${blank(day(f.contract_date),140)} between Assignor, as buyer, and ${blank(f.seller,200)}, as seller (the "Purchase Agreement"), for the property at ${blank(prop,300)}, ${blank(f.county,100)} County (the "Property").</li>
  <li><b>Equitable interest only.</b> <b>Assignee understands that Assignor does not own the Property and holds only an equitable interest under the Purchase Agreement, and that Assignor may not be able to convey title to the Property.</b> Assignor is not acting as Assignee's real estate agent or broker.</li>
  <li><b>Assignment fee.</b> Assignee will pay Assignor ${blank(cash(f.assign_price && f.price ? Number(f.assign_price)-Number(f.price) : ''),120)} as an assignment fee, paid through the Title Company at closing. ${f.assign_price?'(Assignee\'s total price: '+esc(cash(f.assign_price))+'; Purchase Agreement price: '+esc(cash(f.price))+'.)':''}</li>
  <li><b>Deposit.</b> Assignee will deposit ${blank(cash(f.buyer_emd),90)} with ${blank(f.title_co,200)} within 2 business days after signing. This deposit is <b>non-refundable</b> to Assignee except if the seller defaults or title is not marketable, and it will be credited to Assignee at closing.</li>
  <li><b>Assumption.</b> Assignee accepts all terms of the Purchase Agreement and will close on or before ${blank(day(f.closing),150)}. Assignee pays its own closing costs unless the Purchase Agreement says otherwise.</li>
  <li><b>As-is; due diligence.</b> Assignee has had the opportunity to inspect the Property and is relying only on its own inspection, estimates, and judgment, not on any statement by Assignor about value, repairs, rents, or after-repair value.</li>
  <li><b>If the deal doesn't close.</b> If the seller fails to close for any reason, Assignor's only obligation is to return Assignee's deposit, and Assignee releases Assignor from all other claims.</li>
  ${f.notes?'<li><b>Additional terms.</b> '+esc(f.notes)+'</li>':''}
  <li><b>General.</b> This Assignment is governed by the laws of the state where the Property is located and is the entire agreement between Assignor and Assignee. Signatures may be electronic and in counterparts.</li>
  </ol>
  ${sigBlock(['Assignor: '+esc(f.company)+(f.signer?', by '+esc(f.signer):'')+'&nbsp;&nbsp;&nbsp;Date'], ['Assignee: '+esc(f.buyer)+'&nbsp;&nbsp;&nbsp;Date'])}
  </body></html>`
}

// What's missing before a contract is sendable.
export function missing(kind, f){
  const need = kind==='assign'
    ? [['buyer','cash buyer'],['price','your contract price'],['assign_price','buyer\'s price'],['contract_date','contract date'],['closing','closing date']]
    : [['seller','seller name'],['address','address'],['price','price'],['emd','earnest money'],['closing','closing date']]
  return need.filter(([k])=>!String(f[k]||'').trim()).map(x=>x[1])
}
