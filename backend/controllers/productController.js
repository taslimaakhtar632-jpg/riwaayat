/**
 * Product controller — public reads + vendor/admin writes.
 * Admin product photos are stored locally under backend/uploads/products.
 */
const Product = require('../models/Product');
const db = require('../config/db');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {admins,announce}=require('../utils/commerceAlerts');

const slugify = (value = '') => String(value)
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 200);

async function uniqueSlug(value, excludeId = null) {
  const base = slugify(value) || `product-${Date.now()}`;
  let candidate = base;
  let suffix = 2;
  while (true) {
    const sql = excludeId
      ? 'SELECT id FROM products WHERE slug = ? AND id <> ? LIMIT 1'
      : 'SELECT id FROM products WHERE slug = ? LIMIT 1';
    const params = excludeId ? [candidate, excludeId] : [candidate];
    const [[match]] = await db.query(sql, params);
    if (!match) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

const validCategories = new Set(['pakistani', 'jamdani']);
const validStockStatuses = new Set(['in-stock', 'pre-order', 'sold-out']);

exports.list = async (req, res, next) => {
  try {
    const data = await Product.list(req.query);
    res.json(data);
  } catch (e) { next(e); }
};

exports.featured = async (_req, res, next) => {
  try {
    const data = await Product.list({ featured: true, limit: 8 });
    res.json(data);
  } catch (e) { next(e); }
};

exports.getOne = async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p || !p.is_active) return next({ status: 404, message: 'Product not found' });
    res.json({ product: p });
  } catch (e) { next(e); }
};

exports.create = async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const category = String(body.category || '').toLowerCase();
    const price = Number(body.price_usd);
    const stockQty = Number(body.stock_qty ?? 0);

    if (!name) return next({ status: 422, message: 'Product name is required.' });
    if (!validCategories.has(category)) return next({ status: 422, message: 'Choose a valid product collection.' });
    if (!Number.isFinite(price) || price < 0) return next({ status: 422, message: 'Enter a valid product price.' });
    if (!Number.isSafeInteger(stockQty) || stockQty < 0) return next({ status: 422, message: 'Stock quantity must be a whole number of zero or more.' });
    if (body.stock_status && !validStockStatuses.has(body.stock_status)) return next({ status: 422, message: 'Choose a valid stock status.' });
    const effectiveStockStatus = body.stock_status || (stockQty > 0 ? 'in-stock' : 'pre-order');
    if ((effectiveStockStatus === 'in-stock' && stockQty < 1) || (effectiveStockStatus !== 'in-stock' && stockQty > 0)) {
      return next({ status: 422, message: 'In-stock products need a positive quantity; pre-order and sold-out products must have zero stock.' });
    }

    let vendor_id = body.vendor_id;
    if (req.user.role === 'vendor') {
      const [[v]] = await db.query('SELECT id FROM vendors WHERE user_id = ?', [req.user.id]);
      if (!v) return next({ status: 403, message: 'No vendor profile is linked to this account.' });
      vendor_id = v.id;
    } else {
      vendor_id = Number(vendor_id);
      if (!Number.isSafeInteger(vendor_id) || vendor_id <= 0) return next({ status: 422, message: 'Choose a vendor for this product.' });
      const [[vendor]] = await db.query('SELECT id FROM vendors WHERE id = ? LIMIT 1', [vendor_id]);
      if (!vendor) return next({ status: 422, message: 'The selected vendor could not be found.' });
    }

    const conn=await db.getConnection();let product;try{await conn.beginTransaction();
    product = await Product.create({
      ...body,
      name,
      category,
      vendor_id,
      slug: await uniqueSlug(body.slug || name),
      price_usd: price,
      stock_qty: stockQty,
      stock_status: effectiveStockStatus,
      sizes: Array.isArray(body.sizes) ? body.sizes : [],
      is_featured: req.user.role === 'admin' && body.is_featured ? 1 : 0,
      is_active: req.user.role==='admin'?1:0,
    },conn);
    if(req.user.role==='vendor'){
      await conn.query("INSERT INTO product_reviews(product_id,decision) VALUES (?,'pending')",[product.id]);
      await admins(conn,'Product awaiting approval',product.name+' has been submitted for review.');
    }else{await conn.query("INSERT INTO product_reviews(product_id,decision,reviewed_by) VALUES (?,'approved',?)",[product.id,req.user.id]);await announce(conn,product);}
    await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
    res.status(201).json({ product });
  } catch (e) { next(e); }
};

exports.update = async (req, res, next) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return next({ status: 404, message: 'Product not found' });

    if (req.user.role === 'vendor') {
      const [[v]] = await db.query('SELECT id FROM vendors WHERE user_id = ?', [req.user.id]);
      if (!v || Number(v.id) !== Number(existing.vendor_id)) {
        return next({ status: 403, message: 'You can only edit products belonging to your vendor account.' });
      }
    }

    const body = { ...req.body };
    if (body.name !== undefined) {
      body.name = String(body.name).trim();
      if (!body.name) return next({ status: 422, message: 'Product name cannot be empty.' });
      if (!body.slug) body.slug = await uniqueSlug(body.name, req.params.id);
    } else if (body.slug !== undefined) {
      body.slug = await uniqueSlug(body.slug, req.params.id);
    }
    if (body.category !== undefined && !validCategories.has(String(body.category).toLowerCase())) {
      return next({ status: 422, message: 'Choose a valid product collection.' });
    }
    if (body.price_usd !== undefined) {
      body.price_usd = Number(body.price_usd);
      if (!Number.isFinite(body.price_usd) || body.price_usd < 0) return next({ status: 422, message: 'Enter a valid product price.' });
    }
    if (body.stock_qty !== undefined) {
      body.stock_qty = Number(body.stock_qty);
      if (!Number.isSafeInteger(body.stock_qty) || body.stock_qty < 0) return next({ status: 422, message: 'Stock quantity must be a whole number of zero or more.' });
    }
    if (body.stock_status !== undefined && !validStockStatuses.has(body.stock_status)) {
      return next({ status: 422, message: 'Choose a valid stock status.' });
    }
    const effectiveQty = body.stock_qty !== undefined ? body.stock_qty : Number(existing.stock_qty);
    const effectiveStatus = body.stock_status || (body.stock_qty !== undefined && effectiveQty === 0 ? 'pre-order' : body.stock_qty !== undefined ? 'in-stock' : existing.stock_status);
    if ((effectiveStatus === 'in-stock' && effectiveQty < 1) || (effectiveStatus !== 'in-stock' && effectiveQty > 0)) {
      return next({ status: 422, message: 'In-stock products need a positive quantity; pre-order and sold-out products must have zero stock.' });
    }
    body.stock_status = effectiveStatus;
    if (body.sizes !== undefined && !Array.isArray(body.sizes)) {
      return next({ status: 422, message: 'Product sizes must be supplied as a list.' });
    }

    if (req.user.role === 'vendor') {
      delete body.vendor_id;
      delete body.is_active;
      delete body.is_featured;
    } else if (body.vendor_id !== undefined) {
      body.vendor_id = Number(body.vendor_id);
      if (!Number.isSafeInteger(body.vendor_id) || body.vendor_id <= 0) return next({ status: 422, message: 'Choose a valid vendor.' });
      const [[vendor]] = await db.query('SELECT id FROM vendors WHERE id = ? LIMIT 1', [body.vendor_id]);
      if (!vendor) return next({ status: 422, message: 'The selected vendor could not be found.' });
    }

    const conn=await db.getConnection();let product;try{await conn.beginTransaction();
    const [[locked]]=await conn.query('SELECT vendor_id,is_active FROM products WHERE id=? FOR UPDATE',[req.params.id]);
    if(!locked||Number(locked.vendor_id)!==Number(existing.vendor_id))throw Object.assign(new Error('Product changed; reload and retry.'),{status:409});
    if(req.user.role==='vendor'){
      body.is_active=0;
      if(locked.is_active)await conn.query('INSERT IGNORE INTO product_announcements(product_id) VALUES (?)',[req.params.id]);
      await conn.query("INSERT INTO product_reviews(product_id,decision) VALUES (?,'pending') ON DUPLICATE KEY UPDATE decision='pending',reason=NULL,reviewed_by=NULL",[req.params.id]);
    }else{
      // Only the dedicated approval endpoint can publish a moderated submission.
      const [[review]]=await conn.query('SELECT decision FROM product_reviews WHERE product_id=?',[req.params.id]);
      if(review && review.decision!=='approved')delete body.is_active;
    }
    product=await Product.update(req.params.id,body,conn);
    if(req.user.role==='vendor')await admins(conn,'Updated product awaiting approval',product.name+' has been resubmitted.');
    await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
    res.json({ product });
  } catch (e) { next(e); }
};

exports.remove = async (req, res, next) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return next({ status: 404, message: 'Product not found.' });
    if (req.user.role === 'vendor') {
      const [[vendor]] = await db.query('SELECT id FROM vendors WHERE user_id = ? LIMIT 1', [req.user.id]);
      if (!vendor || Number(vendor.id) !== Number(existing.vendor_id)) {
        return next({ status: 403, message: 'You can only archive products belonging to your vendor account.' });
      }
    }
    await Product.remove(req.params.id);
    res.json({ ok: true, archived: true });
  } catch (e) { next(e); }
};

exports.deletePermanently = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return next({ status: 400, message: 'A valid product ID is required.' });
    }

    const result = await Product.deletePermanently(id);
    if (result.notFound) return next({ status: 404, message: 'Product not found.' });
    if (!result.deleted) {
      const { orders, preOrders } = result.references;
      return next({
        status: 409,
        message: `This product is linked to ${orders} order item(s) and ${preOrders} pre-order request(s). It cannot be permanently deleted because customer history must be retained. Archive it instead.`,
        details: result.references,
      });
    }

    res.json({ ok: true, deleted: true });
  } catch (e) { next(e); }
};

exports.uploadImage = async (req, res, next) => {
  try {
    const dataUrl = String(req.body?.image || '');
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) return next({ status: 400, message: 'Upload a JPG, PNG or WebP image.' });

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    const maxBytes = 5 * 1024 * 1024;
    if (!buffer.length || buffer.length > maxBytes) {
      return next({ status: 413, message: 'Product images must be 5 MB or smaller.' });
    }

    // Check the file signature as well as the supplied MIME type.
    const isJpeg = mime === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng = mime === 'image/png' && buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isWebp = mime === 'image/webp' && buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) return next({ status: 400, message: 'The uploaded file is not a valid JPG, PNG or WebP image.' });

    const extension = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp';
    const directory = path.join(__dirname, '..', 'uploads', 'products');
    fs.mkdirSync(directory, { recursive: true });
    const filename = `${crypto.randomUUID()}.${extension}`;
    fs.writeFileSync(path.join(directory, filename), buffer, { flag: 'wx' });

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    res.status(201).json({ url: `${baseUrl}/uploads/products/${filename}` });
  } catch (e) { next(e); }
};

exports.reviewList=async(req,res,next)=>{try{
 const [items]=await db.query(`SELECT p.*,v.business_name AS vendor_name,CASE WHEN r.decision='pending' THEN 'pending' WHEN r.decision='rejected' THEN 'rejected' WHEN p.is_active=1 THEN 'approved' ELSE 'archived' END AS approval_status,r.reason AS rejection_reason FROM products p JOIN vendors v ON v.id=p.vendor_id LEFT JOIN product_reviews r ON r.product_id=p.id ORDER BY p.created_at DESC,p.id DESC`);
 res.json({items});
}catch(e){next(e)}};
exports.review=async(req,res,next)=>{let conn;try{
 const decision=req.body?.decision, reason=String(req.body?.reason||'').trim().slice(0,500);
 if(!['approved','rejected'].includes(decision)||decision==='rejected'&&!reason)return res.status(422).json({error:'Choose approval or provide a rejection reason.'});
 conn=await db.getConnection();await conn.beginTransaction();
 const [[p]]=await conn.query('SELECT * FROM products WHERE id=? FOR UPDATE',[req.params.id]);if(!p)throw Object.assign(new Error('Product not found'),{status:404});
 const [[r]]=await conn.query('SELECT decision FROM product_reviews WHERE product_id=?',[p.id]);if(r?.decision!=='pending')throw Object.assign(new Error('Only pending submissions can be reviewed. Refresh the catalogue.'),{status:409});
 await conn.query('UPDATE product_reviews SET decision=?,reason=?,reviewed_by=? WHERE product_id=?',[decision,decision==='rejected'?reason:null,req.user.id,p.id]);
 await conn.query('UPDATE products SET is_active=? WHERE id=?',[decision==='approved'?1:0,p.id]);
 const [[vendor]]=await conn.query('SELECT user_id FROM vendors WHERE id=?',[p.vendor_id]);
 const {alert,announce}=require('../utils/commerceAlerts');
 await alert(vendor.user_id,'Product '+decision,p.name+(reason?' — '+reason:''),'/vendor/dashboard',conn);
 if(decision==='approved')await announce(conn,p);
 await conn.commit();res.json({ok:true,decision});
}catch(e){if(conn)await conn.rollback();next(e)}finally{conn?.release()}};
