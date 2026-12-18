const db=require('../config/db');
const {enqueue}=require('./emailAlerts');
async function alert(userId,title,body,link,conn=db,type='system',email=true,options={}){
 await conn.query('INSERT INTO notifications(user_id,type,title,body,link) VALUES (?,?,?,?,?)',[userId,type,title,String(body).slice(0,600),link]);
 if(email)await enqueue(userId,link,conn,{subject:title,message:body,...options});
}
async function admins(conn,title,body,link='/admin/dashboard'){
 const [rows]=await conn.query("SELECT id FROM users WHERE role='admin' AND is_active=1");
 for(const u of rows)await alert(u.id,title,body,link,conn);
}
async function announce(conn,product){
 const [insert]=await conn.query('INSERT IGNORE INTO product_announcements(product_id) VALUES (?)',[product.id]);if(!insert.affectedRows)return;
 const link='/product/'+product.id,title='New product on Riwaayat',body=product.name+' is now available in the catalogue.';
 await conn.query("INSERT INTO notifications(user_id,type,title,body,link) SELECT id,'system',?,?,? FROM users WHERE role='customer' AND is_active=1",[title,body,link]);
 const [rows]=await conn.query("SELECT u.id FROM users u JOIN customer_email_preferences pref ON pref.user_id=u.id AND pref.product_updates=1 WHERE u.role='customer' AND u.is_active=1 AND u.email IS NOT NULL");
 for(const u of rows)await enqueue(u.id,link,conn,{subject:title,message:body,marketing:true});
}
module.exports={alert,admins,announce};
