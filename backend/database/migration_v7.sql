-- Non-destructive operational upgrades. Legacy pre-orders are not silently repriced.
CREATE TABLE IF NOT EXISTS pre_order_billing (
 pre_order_id INT UNSIGNED PRIMARY KEY,
 total_cents INT UNSIGNED NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (pre_order_id) REFERENCES pre_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS pre_order_installments (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 pre_order_id INT UNSIGNED NOT NULL,
 phase ENUM('deposit','balance') NOT NULL,
 amount_cents INT UNSIGNED NOT NULL,
 mode ENUM('test','sandbox','live') NOT NULL,
 invoice_id VARCHAR(64) NOT NULL UNIQUE,
 provider_order_id VARCHAR(64) UNIQUE,
 capture_id VARCHAR(64) UNIQUE,
 paid_at DATETIME NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_po_phase (pre_order_id,phase),
 FOREIGN KEY (pre_order_id) REFERENCES pre_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS direct_messages (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 sender_id INT UNSIGNED NOT NULL,
 recipient_id INT UNSIGNED NOT NULL,
 body TEXT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 read_at DATETIME NULL,
 FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
 INDEX idx_dm_recipient (recipient_id,sender_id,id),
 INDEX idx_dm_sender (sender_id,recipient_id,id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS message_email_outbox (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 recipient_id INT UNSIGNED NOT NULL,
 link VARCHAR(255) NOT NULL,
 state ENUM('pending','sent','failed','no_email') DEFAULT 'pending',
 attempts INT UNSIGNED DEFAULT 0,
 last_error VARCHAR(250) NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
