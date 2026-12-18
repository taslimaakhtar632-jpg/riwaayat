-- =====================================================
-- Riwaayat — Migration v2
-- Adds: notifications, messaging, behavior tracking
-- Non-destructive (CREATE TABLE IF NOT EXISTS)
-- Run: npm run db:migrate
-- =====================================================
USE riwaayat;

-- ---------- NOTIFICATIONS ----------
CREATE TABLE IF NOT EXISTS notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        ENUM('order','shipping','delivery','payment','message','system') DEFAULT 'system',
  title       VARCHAR(180) NOT NULL,
  body        VARCHAR(600),
  link        VARCHAR(255),
  is_read     TINYINT(1) DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB;

-- ---------- CONVERSATIONS (customer <-> vendor) ----------
CREATE TABLE IF NOT EXISTS conversations (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id     INT UNSIGNED NOT NULL,   -- users.id (customer)
  vendor_id       INT UNSIGNED NOT NULL,   -- vendors.id
  product_id      INT UNSIGNED,
  subject         VARCHAR(220),
  last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conv_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_conv_vendor   FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE,
  INDEX idx_conv_customer (customer_id),
  INDEX idx_conv_vendor (vendor_id)
) ENGINE=InnoDB;

-- ---------- MESSAGES ----------
CREATE TABLE IF NOT EXISTS messages (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT UNSIGNED NOT NULL,
  sender_id       INT UNSIGNED NOT NULL,   -- users.id
  sender_role     ENUM('customer','vendor','admin') NOT NULL,
  body            TEXT NOT NULL,
  is_read         TINYINT(1) DEFAULT 0,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_msg_conv (conversation_id)
) ENGINE=InnoDB;

-- ---------- PRODUCT VIEWS (AI behavior analysis) ----------
CREATE TABLE IF NOT EXISTS product_views (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id  INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED,
  category    VARCHAR(32),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pv_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_pv_user (user_id),
  INDEX idx_pv_product (product_id)
) ENGINE=InnoDB;
