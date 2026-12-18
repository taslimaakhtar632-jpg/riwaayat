/**
 * Product model — read/write for the catalog.
 * Joins vendor info so the API returns store name/origin alongside the product.
 */
const db = require('../config/db');
const smartSearch = require('../utils/smartSearch');

const baseSelect = `
  SELECT p.*, v.business_name AS vendor_name, v.origin_country AS vendor_country
  FROM products p
  JOIN vendors v ON v.id = p.vendor_id
`;

const Product = {
  async list({ category, subcategory, search, vendor_id, featured, page = 1, limit = 24, sort = 'newest' } = {}) {
    const where = ['p.is_active = 1'];
    const params = [];
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 24));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    if (category)    { where.push('p.category = ?');    params.push(category); }
    if (subcategory) { where.push('p.subcategory = ?'); params.push(subcategory); }
    if (vendor_id)   { where.push('p.vendor_id = ?');   params.push(vendor_id); }
    if (featured)    { where.push('p.is_featured = 1'); }

    const sorters = {
      'price-asc': (a, b) => a.price_usd - b.price_usd,
      'price-desc': (a, b) => b.price_usd - a.price_usd,
      popular: (a, b) => (b.total_sold - a.total_sold) || (b.rating - a.rating),
      newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    };

    if (search && String(search).trim()) {
      // AI smart search: synonyms, typo correction, natural-language price /
      // stock filters and TF-IDF relevance ranking (see utils/smartSearch.js).
      const [candidates] = await db.query(`${baseSelect} WHERE ${where.join(' AND ')}`, params);
      const { results, corrected, interpreted } = smartSearch.search(candidates, String(search).trim());
      let matched = results.map(r => r.product);
      const effectiveSort = interpreted.sort && (!sort || sort === 'relevance') ? interpreted.sort : sort;
      if (effectiveSort && effectiveSort !== 'relevance' && sorters[effectiveSort]) matched = [...matched].sort(sorters[effectiveSort]);
      return {
        items: matched.slice(offset, offset + safeLimit),
        total: matched.length,
        page: safePage,
        limit: safeLimit,
        search_meta: { corrected, interpreted },
      };
    }

    const orderBy =
      sort === 'price-asc'  ? 'p.price_usd ASC' :
      sort === 'price-desc' ? 'p.price_usd DESC' :
      sort === 'popular'    ? 'p.total_sold DESC, p.rating DESC' :
                              'p.created_at DESC';

    const [rows] = await db.query(
      `${baseSelect} WHERE ${where.join(' AND ')} ORDER BY ${orderBy}, p.id DESC LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM products p
         JOIN vendors v ON v.id = p.vendor_id
        WHERE ${where.join(' AND ')}`,
      params
    );

    return { items: rows, total, page: safePage, limit: safeLimit };
  },

  async findById(id, conn=db) {
    const [rows] = await conn.query(`${baseSelect} WHERE p.id = ? LIMIT 1`, [id]);
    return rows[0] || null;
  },

  async findBySlug(slug) {
    const [rows] = await db.query(`${baseSelect} WHERE p.slug = ? LIMIT 1`, [slug]);
    return rows[0] || null;
  },

  async create(data, conn=db) {
    const {
      vendor_id, category, subcategory, name, slug, description,
      price_usd, fabric, origin, stock_status, stock_qty,
      sizes, primary_image, is_featured = 0, is_active = 1,
    } = data;

    const [r] = await conn.query(
      `INSERT INTO products
        (vendor_id, category, subcategory, name, slug, description,
         price_usd, fabric, origin, stock_status, stock_qty, sizes, primary_image, is_featured, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS JSON), ?, ?, ?)`,
      [
        vendor_id, category, subcategory, name,
        slug || null, description || null,
        price_usd, fabric || null, origin || null,
        stock_status || 'in-stock', stock_qty || 0,
        JSON.stringify(sizes || []),
        primary_image || null, is_featured ? 1 : 0, is_active ? 1 : 0,
      ]
    );
    return this.findById(r.insertId,conn);
  },

  async update(id, data, conn=db) {
    const fields = [
      'vendor_id', 'name', 'slug', 'category', 'subcategory', 'description',
      'price_usd', 'fabric', 'origin', 'stock_status', 'stock_qty',
      'primary_image', 'is_featured', 'is_active',
    ];
    const sets = [];
    const params = [];
    for (const f of fields) {
      if (data[f] !== undefined) {
        sets.push(`${f} = ?`);
        params.push(data[f]);
      }
    }
    if (data.sizes !== undefined) {
      sets.push('sizes = CAST(? AS JSON)');
      params.push(JSON.stringify(data.sizes));
    }
    if (!sets.length) return this.findById(id,conn);

    params.push(id);
    await conn.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id,conn);
  },

  async remove(id) {
    const conn=await db.getConnection();try{await conn.beginTransaction();await conn.query('UPDATE products SET is_active = 0 WHERE id = ?', [id]);await conn.query("UPDATE product_reviews SET decision='rejected',reason='Submission withdrawn or archived' WHERE product_id=? AND decision='pending'",[id]);await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
  },

  // Permanent deletion is intentionally restricted when a product is part of
  // historical orders or pre-orders. Those records must remain auditable.
  async deletePermanently(id) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[product]] = await connection.query(
        'SELECT id FROM products WHERE id = ? FOR UPDATE', [id]
      );
      if (!product) {
        await connection.rollback();
        return { deleted: false, notFound: true };
      }

      const [[orderRefs]] = await connection.query(
        'SELECT COUNT(*) AS total FROM order_items WHERE product_id = ?', [id]
      );
      const [[preOrderRefs]] = await connection.query(
        'SELECT COUNT(*) AS total FROM pre_orders WHERE product_id = ?', [id]
      );
      const references = {
        orders: Number(orderRefs.total || 0),
        preOrders: Number(preOrderRefs.total || 0),
      };

      if (references.orders || references.preOrders) {
        await connection.rollback();
        return { deleted: false, references };
      }

      // Product images, cart items, wishlists, reviews and product-view rows
      // are removed by their declared ON DELETE CASCADE constraints.
      await connection.query('DELETE FROM products WHERE id = ?', [id]);
      await connection.commit();
      return { deleted: true, references };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async decrementStock(id, qty) {
    await db.query(
      `UPDATE products
         SET stock_qty = GREATEST(stock_qty - ?, 0),
             total_sold = total_sold + ?,
             stock_status = CASE WHEN stock_qty = 0 THEN 'sold-out' ELSE stock_status END
       WHERE id = ?`,
      [qty, qty, id]
    );
  },
};

module.exports = Product;
