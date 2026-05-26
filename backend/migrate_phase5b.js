require('dotenv').config();
const { db } = require('./config/db');

const ensureColumn = async (table, column, definition) => {
  const [rows] = await db.query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
  if (rows.length === 0) {
    console.log(`Adding ${table}.${column}...`);
    await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
};

async function migratePhase5b() {
  try {
    console.log('Starting Phase 5B workflow completion migration...');

    await db.query(`
      CREATE TABLE IF NOT EXISTS workflow_comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT NOT NULL,
        comment_by INT NOT NULL,
        comment TEXT NOT NULL,
        visibility ENUM('internal', 'public') DEFAULT 'internal',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_workflow_comments_request (request_id),
        INDEX idx_workflow_comments_user (comment_by),
        CONSTRAINT fk_workflow_comments_request
          FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE CASCADE,
        CONSTRAINT fk_workflow_comments_user
          FOREIGN KEY (comment_by) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await ensureColumn('approval_requests', 'resubmitted_from_request_id', 'INT NULL');
    await ensureColumn('content_submissions', 'resubmitted_from_request_id', 'INT NULL');

    await db.query(`
      ALTER TABLE approval_requests
      MODIFY COLUMN status ENUM(
        'PENDING',
        'UNDER_REVIEW',
        'TRUSTEE_APPROVED',
        'SUPER_ADMIN_APPROVED',
        'REJECTED',
        'PUBLISHED',
        'WITHDRAWN',
        'RESUBMITTED'
      ) DEFAULT 'PENDING'
    `);

    await db.query(`
      ALTER TABLE content_submissions
      MODIFY COLUMN status ENUM(
        'PENDING',
        'UNDER_REVIEW',
        'PUBLISHED',
        'REJECTED',
        'WITHDRAWN',
        'RESUBMITTED'
      ) DEFAULT 'PENDING'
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
        'REJECTION_REASON_ADDED'
      ) NOT NULL
    `);

    console.log('Phase 5B workflow completion migration finished.');
    process.exit(0);
  } catch (err) {
    console.error('Phase 5B migration failed:', err);
    process.exit(1);
  }
}

migratePhase5b();
