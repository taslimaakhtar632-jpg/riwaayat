const router=require('express').Router(),db=require('../config/db');const {requireAuth,requireRole}=require('../middleware/auth');
router.use(requireAuth,requireRole('customer'));
router.get('/',async(req,res,next)=>{try{const [[p]]=await db.query('SELECT product_updates FROM customer_email_preferences WHERE user_id=?',[req.user.id]);res.json({product_updates:!!p?.product_updates})}catch(e){next(e)}});
router.put('/',async(req,res,next)=>{try{if(typeof req.body?.product_updates!=='boolean')return res.status(422).json({error:'Expected true or false'});await db.query('INSERT INTO customer_email_preferences(user_id,product_updates) VALUES (?,?) ON DUPLICATE KEY UPDATE product_updates=VALUES(product_updates)',[req.user.id,req.body.product_updates?1:0]);res.json({product_updates:req.body.product_updates})}catch(e){next(e)}});
module.exports=router;
