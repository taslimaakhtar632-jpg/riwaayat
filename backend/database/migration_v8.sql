-- Additive moderation and email preferences. Existing products retain visibility.
CREATE TABLE IF NOT EXISTS product_reviews (
 product_id INT UNSIGNED PRIMARY KEY,
 decision ENUM('pending','approved','rejected') NOT NULL,
 reason VARCHAR(500) NULL,
 reviewed_by INT UNSIGNED NULL,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS product_announcements (
 product_id INT UNSIGNED PRIMARY KEY,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS customer_email_preferences (
 user_id INT UNSIGNED PRIMARY KEY,
 product_updates TINYINT(1) NOT NULL DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS email_details (
 outbox_id BIGINT UNSIGNED PRIMARY KEY,
 subject VARCHAR(180) NOT NULL,
 message TEXT NOT NULL,
 reply_to VARCHAR(190) NULL,
 marketing TINYINT(1) NOT NULL DEFAULT 0,
 FOREIGN KEY(outbox_id) REFERENCES message_email_outbox(id) ON DELETE CASCADE
) ENGINE=InnoDB;
ALTER TABLE orders MODIFY COLUMN status ENUM('pending','processing','ready','shipped','delivered','cancelled','refunded') NOT NULL DEFAULT 'pending';
