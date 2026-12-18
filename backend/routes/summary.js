const router=require('express').Router(),db=require('../config/db');
const {requireAuth,requireRole}=require('../middleware/auth');
const {range}=require('../utils/reportRange');
router.get('/',requireAuth,requireRole('admin','vendor'),async(req,res,next)=>{try{
let selected;try{selected=range(req.query)}catch(e){return res.status(422).json({error:e.message})}
let {start,end}=selected;if(selected.sql){const [[d]]=await db.query(`SELECT DATE(${selected.sql}) AS start_date,CURRENT_DATE() AS end_date`);start=d.start_date;end=d.end_date;}
let vendorId=null;
if(req.user.role==='vendor'){const [[v]]=await db.query('SELECT id FROM vendors WHERE user_id=?',[req.user.id]);if(!v)return res.status(403).json({error:'No vendor profile'});vendorId=v.id;}
else if(req.query.vendor_id){vendorId=Number(req.query.vendor_id);if(!Number.isSafeInteger(vendorId)||vendorId<1)return res.status(422).json({error:'Invalid vendor'});}
const scope=vendorId?' AND p.vendor_id=?':'',args=[start,end,...(vendorId?[vendorId]:[])];
const between=col=>`${col}>=? AND ${col}<DATE_ADD(?,INTERVAL 1 DAY)`;
const [[orders]]=await db.query(`SELECT COUNT(DISTINCT o.id) AS orders,COUNT(DISTINCT CASE WHEN o.payment_status='paid' THEN o.id END) AS paid_orders,COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN oi.qty ELSE 0 END),0) AS units_sold,COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN oi.qty*oi.unit_price_usd ELSE 0 END),0) AS paid_order_value FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id WHERE ${between('o.created_at')}${scope}`,args);
const [[pre]]=await db.query(`SELECT COUNT(*) AS preorders FROM pre_orders po JOIN products p ON p.id=po.product_id WHERE ${between('po.created_at')}${scope}`,args);
const [installments]=await db.query(`SELECT i.mode,COUNT(*) AS count,SUM(i.amount_cents)/100 AS amount FROM pre_order_installments i JOIN pre_orders po ON po.id=i.pre_order_id JOIN products p ON p.id=po.product_id WHERE ${between('i.paid_at')}${scope} GROUP BY i.mode`,args);
const [[products]]=await db.query(`SELECT COUNT(*) AS products FROM products p WHERE ${between('p.created_at')}${scope}`,args);
const [sales]=await db.query(`SELECT p.id,p.name,COALESCE(SUM(oi.qty),0) AS units,SUM(oi.qty*oi.unit_price_usd) AS revenue FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id WHERE o.payment_status='paid' AND ${between('o.created_at')}${scope} GROUP BY p.id,p.name ORDER BY revenue DESC,p.id LIMIT 100`,args);
const [monthly]=await db.query(`SELECT DATE_FORMAT(o.created_at,'%Y-%m') AS month,SUM(oi.qty) AS units,SUM(oi.qty*oi.unit_price_usd) AS revenue FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id WHERE o.payment_status='paid' AND ${between('o.created_at')}${scope} GROUP BY DATE_FORMAT(o.created_at,'%Y-%m') ORDER BY month`,args);
const [paymentModes]=await db.query(`SELECT COALESCE(pt.mode,'unknown') AS mode,SUM(oi.qty*oi.unit_price_usd) AS amount FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id LEFT JOIN (SELECT order_id,CASE WHEN COUNT(DISTINCT mode)=1 THEN MIN(mode) ELSE 'unknown' END AS mode FROM payment_transactions WHERE status='completed' GROUP BY order_id) pt ON pt.order_id=o.id WHERE o.payment_status='paid' AND ${between('o.created_at')}${scope} GROUP BY COALESCE(pt.mode,'unknown')`,args);
res.json({period:selected.period,start,end,...orders,...pre,...products,installments,sales,monthly,paymentModes});
}catch(e){next(e)}});module.exports=router;
