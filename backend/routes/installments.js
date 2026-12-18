const router=require('express').Router();const db=require('../config/db');const crypto=require('crypto');const {requireAuth,requireRole}=require('../middleware/auth');const paypal=require('../config/paypal');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const {alert}=require('../utils/commerceAlerts');
const {split,phaseFor}=require('../utils/installmentRules');
const usd=c=>(Number(c)/100).toFixed(2);
router.use(requireAuth,requireRole('customer'));
// Serialize each pre-order's payment operations using the pre-order row lock.
async function locked(req,fn){const conn=await db.getConnection();try{await conn.beginTransaction();const [[po]]=await conn.query('SELECT * FROM pre_orders WHERE id=? AND user_id=? FOR UPDATE',[req.params.id,req.user.id]);if(!po)throw fail(404,'Pre-order not found.');const [[bill]]=await conn.query('SELECT * FROM pre_order_billing WHERE pre_order_id=?',[po.id]);if(!bill)throw fail(409,'Legacy request: contact support to confirm the original price before paying.');const [rows]=await conn.query('SELECT * FROM pre_order_installments WHERE pre_order_id=?',[po.id]);const result=await fn(conn,po,bill,rows);await conn.commit();return result;}catch(e){await conn.rollback();throw e;}finally{conn.release();}}
function modeFor(requested){if(requested==='test'&&paypal.testModeEnabled())return 'test';if(requested==='paypal'&&paypal.isConfigured()&&['sandbox','live'].includes(paypal.mode())){if(paypal.mode()==='live'&&process.env.PREORDER_LIVE_ENABLED!=='true')throw fail(503,'Live pre-order payments disabled until sandbox validation.');return paypal.mode();}throw fail(503,'Selected payment method is unavailable.');}
function unitMatches(order,p,uid){const u=order.purchase_units?.[0];return u&&order.id===p.provider_order_id&&u.invoice_id===p.invoice_id&&u.custom_id===String(uid)&&u.amount?.currency_code==='USD'&&u.amount.value===usd(p.amount_cents);}
router.post('/:id/start',async(req,res,next)=>{try{const result=await locked(req,async(conn,po,bill,rows)=>{
 const phase=phaseFor(po,rows),mode=modeFor(req.body?.method);if(rows.some(x=>x.mode!==mode))throw fail(409,'Use the same payment environment for both installments.');
 let p=rows.find(x=>x.phase===phase);if(!p){const cents=split(Number(bill.total_cents))[phase];if(cents<1)throw fail(422,'Invalid installment amount.');const invoice=`RWPO-${crypto.randomUUID()}`;const [r]=await conn.query('INSERT INTO pre_order_installments(pre_order_id,phase,amount_cents,mode,invoice_id) VALUES (?,?,?,?,?)',[po.id,phase,cents,mode,invoice]);p={id:r.insertId,amount_cents:cents,invoice_id:invoice,mode};}
 if(mode==='test'){const order=p.provider_order_id||`TEST-${p.invoice_id}`;await conn.query('UPDATE pre_order_installments SET provider_order_id=? WHERE id=?',[order,p.id]);return {order_id:order,phase,amount:usd(p.amount_cents),test:true};}
 // Commit stable local invoice before any external create. Retried create uses the same idempotency key.
 return {external:true,phase,p,uid:po.user_id};
 });if(!result.external)return res.json(result);
 const {p,phase,uid}=result;let order;
 if(p.provider_order_id){order=(await paypal.client().execute(new paypal.sdk.orders.OrdersGetRequest(p.provider_order_id))).result;}else{
 const base=new URL(process.env.PUBLIC_WEB_URL||'http://localhost:5173');const returnUrl=new URL(`/account?tab=preorders&po=${req.params.id}`,base).href;
 const request=new paypal.sdk.orders.OrdersCreateRequest();request.headers['PayPal-Request-Id']=p.invoice_id;request.prefer('return=representation');request.requestBody({intent:'CAPTURE',purchase_units:[{invoice_id:p.invoice_id,custom_id:String(uid),amount:{currency_code:'USD',value:usd(p.amount_cents)}}],application_context:{return_url:returnUrl,cancel_url:new URL('/account?tab=preorders',base).href,shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW'}});order=(await paypal.client().execute(request)).result;await db.query('UPDATE pre_order_installments SET provider_order_id=? WHERE id=? AND provider_order_id IS NULL',[order.id,p.id]);}
 const approval=order.links?.find(l=>l.rel==='approve'||l.rel==='payer-action')?.href;res.json({order_id:order.id,phase,amount:usd(p.amount_cents),approval_url:approval||null,approved:['APPROVED','COMPLETED'].includes(order.status)});
}catch(e){next(e);}});
router.post('/:id/capture',async(req,res,next)=>{try{const result=await locked(req,async(conn,po,bill,rows)=>{
 const p=rows.find(x=>x.provider_order_id===req.body?.order_id);if(!p)throw fail(404,'Payment session not found.');if(p.paid_at)return {ok:true,already_paid:true};if(phaseFor(po,rows)!==p.phase)throw fail(409,'Payment phase is not available.');let captureId;
 if(p.mode==='test'){if(!paypal.testModeEnabled())throw fail(403,'Test payments disabled.');captureId=`TESTCAP-${p.invoice_id}`;}else{
 if(!paypal.isConfigured()||paypal.mode()!==p.mode)throw fail(503,'Payment environment changed; contact support.');let order=(await paypal.client().execute(new paypal.sdk.orders.OrdersGetRequest(p.provider_order_id))).result;if(!unitMatches(order,p,po.user_id))throw fail(409,'Payment does not match this installment.');if(order.status!=='COMPLETED'){if(order.status!=='APPROVED')throw fail(409,'Approve the payment first.');const request=new paypal.sdk.orders.OrdersCaptureRequest(p.provider_order_id);request.headers['PayPal-Request-Id']=`cap-${p.invoice_id}`;request.requestBody({});order=(await paypal.client().execute(request)).result;}
 const capture=order.purchase_units?.[0]?.payments?.captures?.find(x=>x.status==='COMPLETED');if(order.status!=='COMPLETED'||!capture?.id||capture.amount?.currency_code!=='USD'||capture.amount.value!==usd(p.amount_cents))throw fail(409,'Capture was not confirmed.');captureId=capture.id;}
 await conn.query('UPDATE pre_order_installments SET capture_id=?,paid_at=NOW() WHERE id=?',[captureId,p.id]);if(p.phase==='deposit')await conn.query('UPDATE pre_orders SET deposit_paid=? WHERE id=?',[usd(p.amount_cents),po.id]);
 await conn.query("INSERT INTO pre_order_history(pre_order_id,status,note,changed_by) VALUES (?,?,?,?)",[po.id,po.status,`${p.mode==='test'?'Test ':''}${p.phase} payment recorded: USD ${usd(p.amount_cents)}`,po.user_id]);
 await alert(po.user_id,'Pre-order payment recorded',`${p.mode} ${p.phase}: USD ${usd(p.amount_cents)}`,'/account?tab=preorders&po='+po.id,conn,'payment');
 const [[vendor]]=await conn.query('SELECT v.user_id FROM vendors v JOIN products pr ON pr.vendor_id=v.id WHERE pr.id=?',[po.product_id]);
 const [admins]=await conn.query("SELECT id FROM users WHERE role='admin' AND is_active=1");
 for(const target of [...admins.map(a=>({id:a.id,link:'/admin/dashboard'})),...(vendor?[{id:vendor.user_id,link:'/vendor/dashboard'}]:[])]){await alert(target.id,'Pre-order installment received',`PO-${po.id}: ${p.mode} ${p.phase} USD ${usd(p.amount_cents)}`,target.link,conn,'payment');}
 return {ok:true,phase:p.phase,mode:p.mode};
 });res.json(result);}catch(e){next(e);}});
module.exports=router;
