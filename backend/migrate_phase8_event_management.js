/**
 * Phase 8 Migration - Event Management Governance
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

async function enumContains(table, column, value) {
  const [rows] = await db.query(
    `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [process.env.DB_NAME, table, column]
  );
  return rows[0]?.COLUMN_TYPE?.includes(`'${value}'`) || false;
}

async function ensureWorkflowAuditEventActions() {
  if (!(await tableExists('workflow_audit_logs'))) return;
  if (await enumContains('workflow_audit_logs', 'action', 'EVENT_APPROVED')) return;

  await db.query(`
    ALTER TABLE workflow_audit_logs
    MODIFY COLUMN action ENUM(
      'SUBMIT','REVIEW','TRUSTEE_APPROVE','TRUSTEE_PUBLISH','ADMIN_APPROVE','REJECT','PUBLISH',
      'REQUEST_WITHDRAWN','REQUEST_RESUBMITTED','COMMENT_ADDED','APPROVAL_NOTE_ADDED','REJECTION_REASON_ADDED',
      'CONTENT_CREATED','CONTENT_UPDATED','CONTENT_SUBMITTED','CONTENT_WITHDRAWN','CONTENT_RESUBMITTED','CONTENT_APPROVED','CONTENT_REJECTED',
      'EVENT_SUBMITTED','EVENT_WITHDRAWN','EVENT_RESUBMITTED','EVENT_APPROVED','EVENT_REJECTED'
    ) NOT NULL
  `);
  console.log('Extended workflow_audit_logs.action enum for event governance');
}

async function tableExists(table) {
  const [rows] = await db.query(
    `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
    [process.env.DB_NAME, table]
  );
  return rows.length > 0;
}

async function migrate() {
  try {
    console.log('Starting Phase 8 Event Management migration...');

    await safeAddColumn('events', 'published_status', "ENUM('DRAFT','PUBLISHED','ARCHIVED') DEFAULT 'PUBLISHED' AFTER image");
    await safeAddColumn('events', 'published_by', 'INT NULL AFTER published_status');
    await safeAddColumn('events', 'published_at', 'TIMESTAMP NULL AFTER published_by');
    await safeAddColumn('events', 'approved_by', 'INT NULL AFTER published_at');
    await safeAddColumn('events', 'approved_at', 'TIMESTAMP NULL AFTER approved_by');
    await safeAddColumn('events', 'reviewed_by', 'INT NULL AFTER approved_at');
    await safeAddColumn('events', 'rejected_reason', 'TEXT NULL AFTER reviewed_by');
    await safeAddColumn('events', 'submitted_at', 'TIMESTAMP NULL AFTER rejected_reason');
    await safeAddColumn('events', 'withdrawn_at', 'TIMESTAMP NULL AFTER submitted_at');
    await safeAddColumn('events', 'version_number', 'INT NOT NULL DEFAULT 1 AFTER withdrawn_at');
    await safeAddColumn('events', 'created_by', 'INT NULL AFTER version_number');
    await safeAddColumn('events', 'updated_by', 'INT NULL AFTER created_by');
    await safeAddColumn('events', 'is_deleted', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER updated_by');
    await safeAddColumn('events', 'created_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER is_deleted');
    await safeAddColumn('events', 'updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at');
    await ensureWorkflowAuditEventActions();

    await db.query(`
      CREATE TABLE IF NOT EXISTS event_drafts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        event_id INT NULL,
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
        INDEX idx_event_drafts_temple (temple_id),
        INDEX idx_event_drafts_event (event_id),
        INDEX idx_event_drafts_request (request_id),
        INDEX idx_event_drafts_status (status),
        CONSTRAINT fk_event_drafts_temple FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_drafts_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_drafts_request FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_event_drafts_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_drafts_submitted_by FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_event_drafts_trustee FOREIGN KEY (assigned_trustee_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS event_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        event_id INT NOT NULL,
        draft_id INT NULL,
        request_id INT NULL,
        version_number INT NOT NULL,
        previous_value JSON NULL,
        new_value JSON NULL,
        changed_by INT NOT NULL,
        changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_by INT NOT NULL,
        approved_at TIMESTAMP NULL,
        INDEX idx_event_versions_temple (temple_id),
        INDEX idx_event_versions_event (event_id, version_number),
        CONSTRAINT fk_event_versions_temple FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_versions_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_versions_draft FOREIGN KEY (draft_id) REFERENCES event_drafts(id) ON DELETE SET NULL,
        CONSTRAINT fk_event_versions_request FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_event_versions_changed_by FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_versions_approved_by FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_event_version (event_id, version_number)
      )
    `);

    if (await tableExists('events')) {
      await db.query(
        `UPDATE events
         SET published_status = COALESCE(published_status, 'PUBLISHED'),
             version_number = COALESCE(NULLIF(version_number, 0), 1),
             is_deleted = COALESCE(is_deleted, 0)`
      );
    }

    console.log('Phase 8 Event Management migration completed.');
    process.exit(0);
  } catch (err) {
    console.error('Phase 8 Event Management migration failed:', err);
    process.exit(1);
  }
}

migrate();
