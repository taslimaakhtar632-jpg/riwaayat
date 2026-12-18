const router=require('express').Router();
const db=require('../config/db');
const {requireAuth}=require('../middleware/auth');
const {enqueue}=require('../utils/emailAlerts');
router.use(requireAuth);
const {allowed}=require('../utils/messageRules');
router.get('/contacts',async(req,res,next)=>{try{
 const roles=req.user.role==='customer'?['vendor','admin']:req.user.role==='vendor'?['customer','admin']:['customer','vendor','admin'];
 // Staff may contact customers with an existing order, pre-order or message relationship.
 const own=req.user.id;
 const [contacts]=await db.query(`SELECT u.id,u.full_name,u.role,v.business_name,CASE WHEN ? IN ('admin','vendor') AND u.role IN ('admin','vendor') THEN u.email ELSE NULL END AS staff_email FROM users u LEFT JOIN vendors v ON v.user_id=u.id WHERE u.is_active=1 AND u.id<>? AND u.role IN (?) AND (u.role<>'customer' OR ?='admin' OR EXISTS(SELECT 1 FROM direct_messages d WHERE (d.sender_id=u.id AND d.recipient_id=?) OR (d.recipient_id=u.id AND d.sender_id=?)) OR EXISTS(SELECT 1 FROM pre_orders po JOIN products p ON p.id=po.product_id JOIN vendors x ON x.id=p.vendor_id WHERE po.user_id=u.id AND x.user_id=?) OR EXISTS(SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id JOIN vendors x ON x.id=p.vendor_id WHERE o.user_id=u.id AND x.user_id=?)) ORDER BY u.role,u.full_name LIMIT 500`,[req.user.role,own,roles,req.user.role,own,own,own,own]);
 res.json({contacts});
}catch(e){next(e);}});
router.get('/:id',async(req,res,next)=>{try{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1||id===Number(req.user.id)) return res.status(400).json({error:'Invalid contact.'});const [messages]=await db.query('SELECT * FROM (SELECT id,sender_id,recipient_id,body,created_at FROM direct_messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?) ORDER BY id DESC LIMIT 200) recent ORDER BY id',[req.user.id,id,id,req.user.id]);await db.query('UPDATE direct_messages SET read_at=NOW() WHERE sender_id=? AND recipient_id=? AND read_at IS NULL',[id,req.user.id]);res.json({messages});}catch(e){next(e);}});
router.post('/:id',async(req,res,next)=>{let conn;try{
 const id=Number(req.params.id), own=Number(req.user.id), body=String(req.body?.body||'').trim();
 if(!Number.isSafeInteger(id)||id<1||id===own||!body||body.length>4000) return res.status(422).json({error:'Choose a contact and enter 1–4000 characters.'});
 const [[target]]=await db.query('SELECT id,role FROM users WHERE id=? AND is_active=1',[id]);
 if(!target||!allowed(req.user.role,target.role)) return res.status(403).json({error:'Contact unavailable.'});
 if(req.user.role==='vendor'&&target.role==='customer'){
  const [[r]]=await db.query(`SELECT (EXISTS(SELECT 1 FROM direct_messages WHERE sender_id=? AND recipient_id=?) OR EXISTS(SELECT 1 FROM pre_orders po JOIN products p ON p.id=po.product_id JOIN vendors v ON v.id=p.vendor_id WHERE po.user_id=? AND v.user_id=?) OR EXISTS(SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id JOIN vendors v ON v.id=p.vendor_id WHERE o.user_id=? AND v.user_id=?)) AS permitted`,[id,own,id,own,id,own]);
  if(!r.permitted)return res.status(403).json({error:'No existing customer relationship.'});
 }
 conn=await db.getConnection();await conn.beginTransaction();
 const [r]=await conn.query('INSERT INTO direct_messages(sender_id,recipient_id,body) VALUES (?,?,?)',[own,id,body]);
 const link=`/support?contact=${own}`;
 await conn.query("INSERT INTO notifications(user_id,type,title,body,link) VALUES (?,'message','New direct message','Open your Riwaayat inbox to reply.',?)",[id,link]);
 const staff=['admin','vendor'].includes(req.user.role)&&['admin','vendor'].includes(target.role);
 if(staff){const [[sender]]=await conn.query('SELECT email,full_name FROM users WHERE id=?',[own]);await enqueue(id,link,conn,{subject:'Riwaayat staff message',message:sender.full_name+' wrote:\n'+body,reply_to:sender.email});}else await enqueue(id,link,conn);await conn.commit();res.status(201).json({id:r.insertId});
}catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}});
module.exports=router;
