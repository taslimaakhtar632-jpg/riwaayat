-- Riwaayat migration v5: payment ledger shown in Admin Studio -> Payments.
-- Records every captured payment: real PayPal (sandbox/live) and simulated
-- test-mode payments. Non-destructive and safe to re-run; the API also applies
-- it automatically at start-up (utils/ensureSchema.js).
USE riwaayat;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id        INT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  provider        VARCHAR(20) NOT NULL DEFAULT 'paypal',
  mode            ENUM('test','sandbox','live') NOT NULL,
  payer_id        VARCHAR(190) NULL,
  transaction_id  VARCHAR(64) NOT NULL UNIQUE,
  amount_usd      DECIMAL(10,2) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'USD',
  status          ENUM('completed','refunded') NOT NULL DEFAULT 'completed',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pt_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_pt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_pt_mode (mode),
  INDEX idx_pt_created (created_at)
) ENGINE=InnoDB;
