import {useEffect,useState} from 'react';
import api from '../api/client';
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(v||0));
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export default function PeriodSummary({vendors}){
 const [period,setPeriod]=useState('daily'),[year,setYear]=useState(String(new Date().getFullYear())),[from,setFrom]=useState(today),[to,setTo]=useState(today),[vendor,setVendor]=useState(''),[request,setRequest]=useState({period:'daily'}),[data,setData]=useState(null),[error,setError]=useState('');
 function apply(e){e?.preventDefault();setRequest({period,year,from,to,vendor_id:vendor});}
 function choose(p){setPeriod(p);if(!['year','custom'].includes(p))setRequest({period:p,vendor_id:vendor});}
 useEffect(()=>{let active=true;setData(null);setError('');api.get('/summary',{params:request}).then(r=>{if(active)setData(r.data)}).catch(e=>{if(active)setError(e.response?.data?.error||'Could not load sales report. Check migration and backend.')});return()=>{active=false}},[request]);
 const max=Math.max(1,...(data?.monthly||[]).map(m=>Number(m.revenue)));
 return <section className="rw-panel rw-period"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">SALES INTELLIGENCE</span><h2>Business performance</h2><p>Explore historical sales by date, year or vendor.</p></div></div>
 <div className="rw-period-tabs">{[['daily','Today'],['weekly','This week'],['monthly','This month'],['yearly','This year'],['year','Select year'],['custom','Date range']].map(([p,label])=><button key={p} type="button" aria-pressed={p===period} onClick={()=>choose(p)}>{label}</button>)}</div>
 <form className="rw-report-filters" onSubmit={apply}>
 {period==='year'&&<label className="rw-field"><span>Calendar year</span><input type="number" min="1000" max="9998" required value={year} onChange={e=>setYear(e.target.value)}/></label>}
 {period==='custom'&&<><label className="rw-field"><span>From</span><input type="date" required value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="rw-field"><span>To (inclusive)</span><input type="date" required min={from} value={to} onChange={e=>setTo(e.target.value)}/></label></>}
 {vendors&&<label className="rw-field"><span>Vendor</span><select value={vendor} onChange={e=>setVendor(e.target.value)}><option value="">All vendors</option>{vendors.map(v=><option key={v.id} value={v.id}>{v.business_name}</option>)}</select></label>}
 <button className="rw-btn rw-btn-primary">Apply filters</button>
 </form>
 {error?<p className="rw-alert rw-alert-error">{error}</p>:!data?<p>Loading report…</p>:<>
 <p className="rw-period-dates">{data.start} — {data.end} · {request.vendor_id?vendors?.find(v=>String(v.id)===request.vendor_id)?.business_name||'Selected vendor':'All accessible sales'}</p>
 <div className="rw-period-grid">{[['Orders placed',data.orders],['Paid orders',data.paid_orders],['Units sold',data.units_sold],['Paid merchandise value',money(data.paid_order_value)],['Pre-order requests',data.preorders],['Products added',data.products],...['live','sandbox','test','unknown'].map(mode=>['Order sales · '+mode,money(data.paymentModes.find(i=>i.mode===mode)?.amount)]),...['live','sandbox','test'].map(mode=>['Pre-order receipts · '+mode,money(data.installments.find(i=>i.mode===mode)?.amount)])].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
 <div className="rw-report-detail"><div><h3>Monthly sales</h3>{data.monthly.length?data.monthly.map(m=><div key={m.month} className="rw-report-bar"><span>{m.month}</span><div><i style={{width:Math.max(1,Number(m.revenue)/max*100)+'%'}}/></div><strong>{money(m.revenue)}</strong></div>):<p>No paid sales for this period.</p>}</div><div><h3>Product sales</h3>{data.sales.length?<div className="rw-table-wrap rw-report-table"><table className="rw-table"><thead><tr><th>Product</th><th>Units</th><th>Value</th></tr></thead><tbody>{data.sales.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.units}</td><td>{money(p.revenue)}</td></tr>)}</tbody></table></div>:<p>No paid products in this period.</p>}</div></div>
 <p className="rw-period-dates">Paid merchandise value excludes shipping and reflects currently paid orders by order date. Pre-order receipts are grouped by payment date. Test and sandbox amounts are not real revenue. Product table shows up to 100 leaders.</p>
 </>}</section>
}
