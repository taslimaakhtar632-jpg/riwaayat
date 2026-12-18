const db = require('../config/db');
// Customer messages use link-only emails; staff-to-staff emails may include the message and a reply address.
async function enqueue(recipientId, link, connection = db, details = null) {
  const [r]=await connection.query('INSERT INTO message_email_outbox (recipient_id,link) VALUES (?,?)',[recipientId,link]);
  if(details)await connection.query("INSERT INTO email_details(outbox_id,subject,message,reply_to,marketing) VALUES (?,?,?,?,?)",[r.insertId,details.subject,details.message,details.reply_to||null,details.marketing?1:0]);
}
let running = false;
async function deliver() {
  if (running || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.PUBLIC_WEB_URL) return;
  running = true;
  try {
    const [rows] = await db.query(`SELECT q.*,u.email,u.is_active,d.subject,d.message,d.reply_to,d.marketing,COALESCE(p.product_updates,0) AS subscribed FROM message_email_outbox q JOIN users u ON u.id=q.recipient_id LEFT JOIN email_details d ON d.outbox_id=q.id LEFT JOIN customer_email_preferences p ON p.user_id=u.id WHERE q.state='pending' AND q.attempts<5 ORDER BY q.id LIMIT 20`);
    for (const row of rows) {
      if (!row.email || !row.is_active || (row.marketing && !row.subscribed)) { await db.query("UPDATE message_email_outbox SET state='no_email' WHERE id=?",[row.id]); continue; }
      try {
        const url = new URL(row.link,process.env.PUBLIC_WEB_URL).href;
        const r = await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`riwaayat-msg-${row.id}`},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[row.email],subject:row.subject||'New message on Riwaayat',text:`${row.message||'You have a new message or update.'}\nOpen Riwaayat: ${url}${row.marketing?'\nManage email preferences: '+new URL('/account?tab=profile',process.env.PUBLIC_WEB_URL).href:''}`,...(row.reply_to?{reply_to:row.reply_to}:{})}),signal:AbortSignal.timeout(10000)});
        if (!r.ok) throw new Error(`Email provider HTTP ${r.status}`);
        await db.query("UPDATE message_email_outbox SET state='sent',attempts=attempts+1,last_error=NULL WHERE id=?",[row.id]);
      } catch(e) { await db.query("UPDATE message_email_outbox SET state=IF(attempts>=4,'failed','pending'),attempts=attempts+1,last_error=? WHERE id=?",[String(e.message).slice(0,250),row.id]); }
    }
  } catch(e) { console.error('[email queue]',e.message); } finally { running=false; }
}
module.exports={enqueue,deliver};
