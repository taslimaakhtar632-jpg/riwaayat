/**
 * Applies small, non-destructive schema additions when the API starts, so a
 * database created before a feature was added keeps working without a manual
 * migration step. Every statement here must be idempotent (IF NOT EXISTS).
 */
const db = require('../config/db');

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS pre_order_history (
     id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
     pre_order_id  INT UNSIGNED NOT NULL,
     status        VARCHAR(32) NOT NULL,
     expected_date DATE NULL,
     note          VARCHAR(500) NULL,
     changed_by    INT UNSIGNED NULL,
     created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     CONSTRAINT fk_poh_pre_order FOREIGN KEY (pre_order_id) REFERENCES pre_orders(id) ON DELETE CASCADE,
     INDEX idx_poh_pre_order (pre_order_id)
   ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS uat_survey_responses (
     id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
     form_version        VARCHAR(20) NOT NULL DEFAULT 'v1',
     age_confirmed       TINYINT(1) NOT NULL DEFAULT 1,
     consent_confirmed   TINYINT(1) NOT NULL DEFAULT 1,
     device              ENUM('smartphone','desktop','tablet') NOT NULL,
     shopping_frequency  ENUM('never','rarely','sometimes','often','very_often') NOT NULL,
     first_visit         TINYINT(1) NOT NULL DEFAULT 1,
     task_results        JSON NOT NULL,
     ratings             JSON NOT NULL,
     overall_rating      ENUM('very_poor','poor','fair','good','excellent') NOT NULL,
     useful_features     JSON NOT NULL,
     problem_description TEXT NULL,
     improvement         TEXT NULL,
     other_comments      TEXT NULL,
     created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX idx_uat_created_at (created_at)
   ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS payment_transactions (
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
   ) ENGINE=InnoDB`,
];

async function ensureSchema() {
  const upgrade = require("fs").readFileSync(require("path").join(__dirname, "../database/migration_v7.sql"), "utf8");
  for (const sql of [...STATEMENTS, ...upgrade.split(";").map(x => x.trim()).filter(Boolean)]) {
    try { await db.query(sql); }
    catch (error) { console.error('[schema] could not apply start-up schema update:', error.message); }
  }
}

module.exports = ensureSchema;
