-- Riwaayat migration v3: phone authentication and secure PayPal checkout sessions.
-- Safe to re-run. Back up the database before applying to a client environment.
USE riwaayat;

-- Email is optional when a customer registers with a phone number.
ALTER TABLE users MODIFY COLUMN email VARCHAR(190) NULL;

-- Enforce uniqueness for supplied phone numbers (MySQL permits multiple NULL values).
SET @has_phone_unique = (
  SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = DATABASE()
     AND table_name = 'users'
     AND index_name = 'uq_users_phone'
);
SET @phone_sql = IF(@has_phone_unique = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_users_phone (phone)',
  'SELECT 1');
PREPARE phone_stmt FROM @phone_sql;
EXECUTE phone_stmt;
DEALLOCATE PREPARE phone_stmt;

-- Server-owned checkout snapshot. A paid order can only be created from a
-- PayPal order that matches this session and has a completed capture.
CREATE TABLE IF NOT EXISTS checkout_sessions (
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
