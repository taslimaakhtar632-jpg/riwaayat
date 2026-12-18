-- Riwaayat migration v6: anonymous User Acceptance Testing survey responses.
-- Stores no names, email addresses, phone numbers, passwords, payment data or IP addresses.
USE riwaayat;

CREATE TABLE IF NOT EXISTS uat_survey_responses (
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
) ENGINE=InnoDB;
