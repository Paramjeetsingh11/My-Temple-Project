/**
 * Phase 6 Migration - Temple Content Governance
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
    console.log('Starting Phase 6 temple content governance migration...');

    await safeAddColumn('temples', 'history', 'TEXT NULL AFTER description');
    await safeAddColumn('temples', 'facilities', 'JSON NULL AFTER timings');
    await safeAddColumn('temples', 'rules', 'TEXT NULL AFTER facilities');
    await safeAddColumn('temples', 'contact_information', 'JSON NULL AFTER rules');
    await safeAddColumn('temples', 'announcements', 'JSON NULL AFTER contact_information');
    await safeAddColumn('temples', 'images_metadata', 'JSON NULL AFTER announcements');

    await db.query(`
      CREATE TABLE IF NOT EXISTS temple_content_drafts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        request_id INT NULL,
        created_by INT NOT NULL,
        submitted_by INT NULL,
        assigned_trustee_id INT NULL,
        status ENUM('DRAFT','SUBMITTED','WITHDRAWN','REJECTED','APPROVED','RESUBMITTED') DEFAULT 'DRAFT',
        previous_content_json JSON NOT NULL,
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
        INDEX idx_temple_content_drafts_temple (temple_id),
        INDEX idx_temple_content_drafts_request (request_id),
        INDEX idx_temple_content_drafts_status (status),
        CONSTRAINT fk_temple_content_drafts_temple
          FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_temple_content_drafts_request
          FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_temple_content_drafts_created_by
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_temple_content_drafts_submitted_by
          FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_temple_content_drafts_trustee
          FOREIGN KEY (assigned_trustee_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS temple_content_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        draft_id INT NULL,
        request_id INT NULL,
        version_number INT NOT NULL,
        field_name VARCHAR(100) NOT NULL,
        previous_value JSON NULL,
        new_value JSON NULL,
        changed_by INT NOT NULL,
        changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_by INT NOT NULL,
        approved_at TIMESTAMP NULL,
        INDEX idx_temple_content_versions_temple (temple_id, version_number),
        INDEX idx_temple_content_versions_field (field_name),
        CONSTRAINT fk_temple_content_versions_temple
          FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_temple_content_versions_draft
          FOREIGN KEY (draft_id) REFERENCES temple_content_drafts(id) ON DELETE SET NULL,
        CONSTRAINT fk_temple_content_versions_request
          FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_temple_content_versions_changed_by
          FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_temple_content_versions_approved_by
          FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_temple_version_field (temple_id, version_number, field_name)
      )
    `);

    await db.query(`
      ALTER TABLE approval_requests
      MODIFY COLUMN request_type ENUM(
        'TEMPLE_UPDATE',
        'AARTI_UPDATE',
        'EVENT_UPDATE',
        'DONATION_CAMPAIGN',
        'FESTIVAL_UPDATE',
        'MEDIA_UPLOAD',
        'AARTI_ADD',
        'AARTI_EDIT',
        'AARTI_DELETE',
        'TEMPLE_CONTENT_UPDATE',
        'AARTI_GOVERNANCE_UPDATE',
        'EVENT_GOVERNANCE_UPDATE'
      ) NOT NULL
    `);

    await db.query(`
      ALTER TABLE workflow_audit_logs
      MODIFY COLUMN action ENUM(
        'SUBMIT',
        'REVIEW',
        'TRUSTEE_APPROVE',
        'TRUSTEE_PUBLISH',
        'ADMIN_APPROVE',
        'REJECT',
        'PUBLISH',
        'REQUEST_WITHDRAWN',
        'REQUEST_RESUBMITTED',
        'COMMENT_ADDED',
        'APPROVAL_NOTE_ADDED',
        'REJECTION_REASON_ADDED',
        'CONTENT_CREATED',
        'CONTENT_UPDATED',
        'CONTENT_SUBMITTED',
        'CONTENT_WITHDRAWN',
        'CONTENT_RESUBMITTED',
        'CONTENT_APPROVED',
        'CONTENT_REJECTED',
        'EVENT_SUBMITTED',
        'EVENT_WITHDRAWN',
        'EVENT_RESUBMITTED',
        'EVENT_APPROVED',
        'EVENT_REJECTED'
      ) NOT NULL
    `);

    console.log('Phase 6 temple content governance migration completed.');
    process.exit(0);
  } catch (err) {
    console.error('Phase 6 content governance migration failed:', err);
    process.exit(1);
  }
}

migrate();
