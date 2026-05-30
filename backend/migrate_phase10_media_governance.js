/**
 * Phase 10 Migration - Media Gallery Governance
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
    console.log('Starting Phase 10 media governance migration...');

    await safeAddColumn('media_assets', 'file_type', "VARCHAR(100) NULL AFTER asset_type");
    await safeAddColumn('media_assets', 'media_type', "VARCHAR(100) NULL AFTER file_type");
    await safeAddColumn('media_assets', 'description', 'TEXT NULL AFTER title');
    await safeAddColumn('media_assets', 'tags', 'JSON NULL AFTER description');
    await safeAddColumn('media_assets', 'published_by', 'INT NULL AFTER status');
    await safeAddColumn('media_assets', 'published_at', 'TIMESTAMP NULL AFTER published_by');
    await safeAddColumn('media_assets', 'updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at');

    await db.query(`
      CREATE TABLE IF NOT EXISTS media_drafts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        media_id INT NULL,
        request_id INT NULL,
        uploaded_by INT NOT NULL,
        submitted_by INT NULL,
        assigned_trustee_id INT NULL,
        file_url TEXT NOT NULL,
        file_type VARCHAR(100) NULL,
        media_type VARCHAR(100) DEFAULT 'GALLERY_PHOTO',
        title VARCHAR(255) NULL,
        description TEXT NULL,
        tags JSON NULL,
        status ENUM('DRAFT','SUBMITTED','WITHDRAWN','REJECTED','APPROVED','RESUBMITTED') DEFAULT 'DRAFT',
        trustee_notes TEXT NULL,
        rejection_reason TEXT NULL,
        submitted_at TIMESTAMP NULL,
        withdrawn_at TIMESTAMP NULL,
        reviewed_at TIMESTAMP NULL,
        approved_at TIMESTAMP NULL,
        resubmitted_from_draft_id INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_media_drafts_temple (temple_id),
        INDEX idx_media_drafts_media (media_id),
        INDEX idx_media_drafts_request (request_id),
        INDEX idx_media_drafts_status (status),
        CONSTRAINT fk_media_drafts_temple FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_media_drafts_media FOREIGN KEY (media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
        CONSTRAINT fk_media_drafts_request FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_media_drafts_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_media_drafts_submitted_by FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_media_drafts_trustee FOREIGN KEY (assigned_trustee_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS media_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        media_id INT NOT NULL,
        draft_id INT NULL,
        request_id INT NULL,
        temple_id INT NOT NULL,
        version_number INT NOT NULL,
        snapshot_json JSON NOT NULL,
        approved_by INT NOT NULL,
        approved_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_media_versions_media (media_id, version_number),
        INDEX idx_media_versions_temple (temple_id),
        CONSTRAINT fk_media_versions_media FOREIGN KEY (media_id) REFERENCES media_assets(id) ON DELETE CASCADE,
        CONSTRAINT fk_media_versions_draft FOREIGN KEY (draft_id) REFERENCES media_drafts(id) ON DELETE SET NULL,
        CONSTRAINT fk_media_versions_request FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_media_versions_temple FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_media_versions_approved_by FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_media_version (media_id, version_number)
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
        'EVENT_GOVERNANCE_UPDATE',
        'MEDIA_GOVERNANCE_UPDATE'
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
        'EVENT_REJECTED',
        'MEDIA_DRAFT_CREATED',
        'MEDIA_UPDATED',
        'MEDIA_SUBMITTED',
        'MEDIA_WITHDRAWN',
        'MEDIA_RESUBMITTED',
        'MEDIA_APPROVED',
        'MEDIA_REJECTED',
        'MEDIA_PUBLISHED'
      ) NOT NULL
    `);

    console.log('Phase 10 media governance migration completed.');
    process.exit(0);
  } catch (err) {
    console.error('Phase 10 media governance migration failed:', err);
    process.exit(1);
  }
}

migrate();
