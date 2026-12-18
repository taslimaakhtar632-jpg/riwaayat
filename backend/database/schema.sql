-- =====================================================
-- RIWAAYAT — International E-Commerce Platform Schema
-- MySQL 8.0+
-- =====================================================

DROP DATABASE IF EXISTS riwaayat;
CREATE DATABASE riwaayat
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE riwaayat;

-- ---------- USERS ----------
CREATE TABLE users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email           VARCHAR(190) NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  full_name       VARCHAR(120) NOT NULL,
  phone           VARCHAR(32),
  role            ENUM('customer','vendor','admin') NOT NULL DEFAULT 'customer',
  country         VARCHAR(64),
  city            VARCHAR(64),
  preferred_currency CHAR(3) DEFAULT 'USD',
  is_active       TINYINT(1) DEFAULT 1,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  UNIQUE KEY uq_users_phone (phone)
) ENGINE=InnoDB;

-- ---------- VENDORS (extends users with role='vendor') ----------
CREATE TABLE vendors (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL UNIQUE,
  business_name   VARCHAR(160) NOT NULL,
  origin_country  VARCHAR(64) NOT NULL,
  description     TEXT,
  logo_url        VARCHAR(500),
  is_verified     TINYINT(1) DEFAULT 0,
  rating          DECIMAL(3,2) DEFAULT 0,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vendors_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- PRODUCTS ----------
CREATE TABLE products (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_id       INT UNSIGNED NOT NULL,
  category        ENUM('pakistani','jamdani') NOT NULL,
  subcategory     VARCHAR(64),
  name            VARCHAR(200) NOT NULL,
  slug            VARCHAR(220) UNIQUE,
  description     TEXT,
  price_usd       DECIMAL(10,2) NOT NULL,
  fabric          VARCHAR(80),
  origin          VARCHAR(64),
  stock_status    ENUM('in-stock','pre-order','sold-out') DEFAULT 'in-stock',
  stock_qty       INT UNSIGNED DEFAULT 0,
  sizes           JSON,
  primary_image   VARCHAR(500),
  rating          DECIMAL(3,2) DEFAULT 0,
  total_sold      INT UNSIGNED DEFAULT 0,
  is_featured     TINYINT(1) DEFAULT 0,
  is_active       TINYINT(1) DEFAULT 1,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_vendor FOREIGN KEY (vendor_id)
    REFERENCES vendors(id) ON DELETE CASCADE,
  INDEX idx_products_category (category, subcategory),
  INDEX idx_products_stock (stock_status),
  INDEX idx_products_active (is_active),
  FULLTEXT KEY ft_products (name, description)
) ENGINE=InnoDB;

CREATE TABLE product_images (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id  INT UNSIGNED NOT NULL,
  url         VARCHAR(500) NOT NULL,
  sort_order  INT DEFAULT 0,
  CONSTRAINT fk_pi_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- ADDRESSES ----------
CREATE TABLE addresses (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  phone       VARCHAR(32) NOT NULL,
  line1       VARCHAR(200) NOT NULL,
  line2       VARCHAR(200),
  city        VARCHAR(80) NOT NULL,
  state       VARCHAR(80),
  postal_code VARCHAR(20),
  country     VARCHAR(64) NOT NULL,
  is_default  TINYINT(1) DEFAULT 0,
  CONSTRAINT fk_addr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- CART ----------
CREATE TABLE cart_items (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  product_id  INT UNSIGNED NOT NULL,
  qty         INT UNSIGNED NOT NULL DEFAULT 1,
  size        VARCHAR(20),
  added_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_cart_user_product_size (user_id, product_id, size),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- WISHLIST ----------
CREATE TABLE wishlist_items (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  product_id  INT UNSIGNED NOT NULL,
  added_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_wish_user_product (user_id, product_id),
  CONSTRAINT fk_wish_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wish_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- ORDERS ----------
CREATE TABLE orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_number    VARCHAR(32) NOT NULL UNIQUE,
  user_id         INT UNSIGNED NOT NULL,
  subtotal_usd    DECIMAL(10,2) NOT NULL,
  shipping_usd    DECIMAL(10,2) NOT NULL DEFAULT 0,
  total_usd       DECIMAL(10,2) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'USD',
  status          ENUM('pending','processing','shipped','delivered','cancelled','refunded')
                  NOT NULL DEFAULT 'pending',
  shipping_name   VARCHAR(120) NOT NULL,
  shipping_phone  VARCHAR(32),
  shipping_line1  VARCHAR(200),
  shipping_city   VARCHAR(80),
  shipping_country VARCHAR(64),
  payment_method  ENUM('paypal','card','cod') DEFAULT 'paypal',
  payment_status  ENUM('unpaid','paid','refunded','failed') DEFAULT 'unpaid',
  paypal_order_id VARCHAR(64),
  paypal_capture_id VARCHAR(64),
  tracking_number VARCHAR(64),
  tracking_carrier VARCHAR(64),
  estimated_delivery DATE,
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_orders_status (status),
  INDEX idx_orders_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE checkout_sessions (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id             INT UNSIGNED NOT NULL,
  invoice_id          VARCHAR(127) NOT NULL UNIQUE,
  paypal_order_id     VARCHAR(64) UNIQUE,
  paypal_capture_id   VARCHAR(64) UNIQUE,
  amount_usd          DECIMAL(10,2) NOT NULL,
  currency            CHAR(3) NOT NULL DEFAULT 'USD',
  cart_snapshot       JSON NOT NULL,
  shipping_snapshot   JSON NOT NULL,
  status              ENUM('creating','created','capturing','completed','refund_pending','failed','expired') NOT NULL DEFAULT 'creating',
  order_id            INT UNSIGNED NULL,
  expires_at          DATETIME NOT NULL,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkout_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_checkout_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
  INDEX idx_checkout_user_status (user_id, status)
) ENGINE=InnoDB;

CREATE TABLE order_items (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id    INT UNSIGNED NOT NULL,
  product_id  INT UNSIGNED NOT NULL,
  product_name VARCHAR(200),
  product_image VARCHAR(500),
  size        VARCHAR(20),
  qty         INT UNSIGNED NOT NULL,
  unit_price_usd DECIMAL(10,2) NOT NULL,
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB;

-- ---------- ORDER STATUS HISTORY (real-time tracking) ----------
CREATE TABLE order_status_history (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id    INT UNSIGNED NOT NULL,
  status      VARCHAR(40) NOT NULL,
  note        VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_osh_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_osh_order (order_id)
) ENGINE=InnoDB;

-- ---------- PRE-ORDERS ----------
CREATE TABLE pre_orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL,
  product_id      INT UNSIGNED NOT NULL,
  qty             INT UNSIGNED DEFAULT 1,
  size            VARCHAR(20),
  expected_date   DATE,
  deposit_paid    DECIMAL(10,2) DEFAULT 0,
  status          ENUM('reserved','in-production','ready','converted','cancelled')
                  DEFAULT 'reserved',
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_po_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_po_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB;

-- ---------- REVIEWS ----------
CREATE TABLE reviews (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id  INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  rating      TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title       VARCHAR(160),
  body        TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rev_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_rev_user_product (user_id, product_id)
) ENGINE=InnoDB;
