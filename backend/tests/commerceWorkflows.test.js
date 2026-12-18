const test=require('node:test'),assert=require('node:assert/strict');
const calls=[];
let current='pending';
const conn={
 beginTransaction:async()=>calls.push('begin'),commit:async()=>calls.push('commit'),rollback:async()=>calls.push('rollback'),release:()=>calls.push('release'),
 query:async(sql,params)=>{
  calls.push([sql,params]);
  if(sql.includes('SELECT * FROM products'))return [[{id:5,vendor_id:7,name:'Test dress'}]];
  if(sql.includes('SELECT decision'))return [[{decision:current}]];
  if(sql.includes('SELECT user_id FROM vendors'))return [[{user_id:23}]];
  return [{affectedRows:1}];
 }
};
function inject(path,exports){const id=require.resolve(path);require.cache[id]={id,filename:id,loaded:true,exports};}
inject('../config/db',{getConnection:async()=>conn});
inject('../models/Product',{});
inject('../utils/commerceAlerts',{admins:async()=>{},alert:async(...args)=>calls.push(['alert',args[0]]),announce:async(...args)=>calls.push(['announce',args[1].id])});
const c=require('../controllers/productController');
async function review(decision,reason){let response,error;const res={status(code){response={code};return this},json(body){response={...response,body};return this}};await c.review({body:{decision,reason},params:{id:5},user:{id:1,role:'admin'}},res,e=>error=e);return {response,error};}
test('approve publishes the pending product and announces it in the transaction',async()=>{calls.length=0;current='pending';const r=await review('approved');assert.equal(r.response.body.ok,true);assert(calls.some(x=>Array.isArray(x)&&x[0].includes('UPDATE products SET is_active')&&x[1][0]===1));assert(calls.some(x=>x[0]==='announce'));assert(calls.includes('commit'));});
test('reject requires a reason and keeps the submission unpublished',async()=>{calls.length=0;current='pending';assert.equal((await review('rejected','')).response.code,422);const r=await review('rejected','Missing photo');assert.equal(r.response.body.decision,'rejected');assert(calls.some(x=>Array.isArray(x)&&x[0].includes('UPDATE products SET is_active')&&x[1][0]===0));assert(!calls.some(x=>x[0]==='announce'));});
test('an already reviewed submission cannot be approved again',async()=>{calls.length=0;current='approved';const r=await review('approved');assert.equal(r.error.status,409);assert(calls.includes('rollback'));assert(!calls.includes('commit'));});
