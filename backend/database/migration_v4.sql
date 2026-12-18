-- Riwaayat migration v4: pre-order delivery tracking timeline.
-- Non-destructive and safe to re-run. The API also applies this automatically
-- at start-up (see utils/ensureSchema.js), so existing databases keep working.
USE riwaayat;

CREATE TABLE IF NOT EXISTS pre_order_history (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pre_order_id  INT UNSIGNED NOT NULL,
  status        VARCHAR(32) NOT NULL,
  expected_date DATE NULL,
  note          VARCHAR(500) NULL,
  changed_by    INT UNSIGNED NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_poh_pre_order FOREIGN KEY (pre_order_id) REFERENCES pre_orders(id) ON DELETE CASCADE,
  INDEX idx_poh_pre_order (pre_order_id)
) ENGINE=InnoDB;
