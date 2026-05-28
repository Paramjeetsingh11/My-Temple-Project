/**
 * Phase 7 Migration - Aarti Management Completion
 * Non-destructive and safe to run repeatedly.
 */
require('dotenv').config();
const { db } = require('./config/db');

async function columnExists(table, column) {
  const [rows] = await db.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [process.env.DB_NAME, table, column]
  );
  return rows.length > 0;
}

async function safeAddColumn(table, column, definition) {
  if (await columnExists(table, column)) {
    console.log(`Skipping ${table}.${column}; already exists`);
    return;
  }
  await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  console.log(`Added ${table}.${column}`);
}

async function migrate() {
  try {
    console.log('Starting Phase 7 Aarti Management migration...');

    // 1. Extend aarti_schedules table
    await safeAddColumn('aarti_schedules', 'schedule_type', "ENUM('DAILY', 'FESTIVAL', 'RECURRING', 'ONE_TIME') DEFAULT 'DAILY' AFTER description");
    await safeAddColumn('aarti_schedules', 'recurrence_pattern', "JSON NULL AFTER schedule_type");
    await safeAddColumn('aarti_schedules', 'valid_from', "DATE NULL AFTER recurrence_pattern");
    await safeAddColumn('aarti_schedules', 'valid_until', "DATE NULL AFTER valid_from");
    await safeAddColumn('aarti_schedules', 'published_status', "ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') DEFAULT 'PUBLISHED' AFTER status");
    await safeAddColumn('aarti_schedules', 'published_by', "INT NULL AFTER published_status");
    await safeAddColumn('aarti_schedules', 'published_at', "TIMESTAMP NULL AFTER published_by");

    // 2. Create aarti_drafts table
    await db.query(`
      CREATE TABLE IF NOT EXISTS aarti_drafts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        aarti_id INT NULL, -- NULL if this draft is for a NEW Aarti, filled if editing existing
        request_id INT NULL,
        created_by INT NOT NULL,
        submitted_by INT NULL,
        assigned_trustee_id INT NULL,
        status ENUM('DRAFT','SUBMITTED','WITHDRAWN','REJECTED','APPROVED','RESUBMITTED') DEFAULT 'DRAFT',
        previous_content_json JSON NULL,
        draft_content_json JSON NOT NULL,
        trustee_notes TEXT NULL,
        rejection_reason TEXT NULL,
        submitted_at TIMESTAMP NULL,
        withdrawn_at TIMESTAMP NULL,
        reviewed_at TIMESTAMP NULL,
        approved_at TIMESTAMP NULL,
        resubmitted_from_draft_id INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_aarti_drafts_temple (temple_id),
        INDEX idx_aarti_drafts_aarti (aarti_id),
        INDEX idx_aarti_drafts_request (request_id),
        INDEX idx_aarti_drafts_status (status),
        CONSTRAINT fk_aarti_drafts_temple
          FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_drafts_aarti
          FOREIGN KEY (aarti_id) REFERENCES aarti_schedules(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_drafts_request
          FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_aarti_drafts_created_by
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_drafts_submitted_by
          FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_aarti_drafts_trustee
          FOREIGN KEY (assigned_trustee_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // 3. Create aarti_versions table
    await db.query(`
      CREATE TABLE IF NOT EXISTS aarti_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        aarti_id INT NOT NULL,
        draft_id INT NULL,
        request_id INT NULL,
        version_number INT NOT NULL,
        previous_value JSON NULL,
        new_value JSON NULL,
        changed_by INT NOT NULL,
        changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_by INT NOT NULL,
        approved_at TIMESTAMP NULL,
        INDEX idx_aarti_versions_temple (temple_id),
        INDEX idx_aarti_versions_aarti (aarti_id, version_number),
        CONSTRAINT fk_aarti_versions_temple
          FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_versions_aarti
          FOREIGN KEY (aarti_id) REFERENCES aarti_schedules(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_versions_draft
          FOREIGN KEY (draft_id) REFERENCES aarti_drafts(id) ON DELETE SET NULL,
        CONSTRAINT fk_aarti_versions_request
          FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_aarti_versions_changed_by
          FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_aarti_versions_approved_by
          FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_aarti_version (aarti_id, version_number)
      )
    `);

    // 4. Extend approval_requests.request_type with AARTI_GOVERNANCE_UPDATE
    // We must list all existing enums, then add the new one to prevent data loss.
    const [rows] = await db.query(
      `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'approval_requests' AND COLUMN_NAME = 'request_type'`,
      [process.env.DB_NAME]
    );

    if (rows.length > 0) {
      let currentType = rows[0].COLUMN_TYPE;
      if (!currentType.includes('AARTI_GOVERNANCE_UPDATE')) {
        let newType = currentType.replace(')', ",'AARTI_GOVERNANCE_UPDATE')");
        await db.query(`ALTER TABLE approval_requests MODIFY COLUMN request_type ${newType} NOT NULL`);
        console.log('Added AARTI_GOVERNANCE_UPDATE to approval_requests.request_type');
      } else {
        console.log('AARTI_GOVERNANCE_UPDATE already exists in approval_requests.request_type');
      }
    }

    console.log('Phase 7 Aarti Management migration completed.');
    process.exit(0);
  } catch (err) {
    console.error('Phase 7 Aarti Management migration failed:', err);
    process.exit(1);
  }
}

migrate();
