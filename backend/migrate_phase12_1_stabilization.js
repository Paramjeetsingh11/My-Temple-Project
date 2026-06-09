/**
 * Stabilization Migration — Phase 12.1
 * Adds missing performance indexes to audit_logs and notifications tables.
 * These are safe to run on a live database (CREATE INDEX IF NOT EXISTS).
 */
require('dotenv').config();
const { db } = require('./config/db');

const addIndexIfMissing = async (tableName, indexName, sql) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  if (Number(rows[0]?.count || 0) === 0) {
    await db.query(sql);
    console.log(`✅ Added index: ${indexName} on ${tableName}`);
  } else {
    console.log(`⏭  Index already exists: ${indexName}`);
  }
};

const columnExists = async (tableName, columnName) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return Number(rows[0]?.count || 0) > 0;
};

async function migrate() {
  try {
    console.log('Running Phase 12.1 stabilization migration...\n');

    // ── audit_logs: action_type index (used by filter dropdown)
    await addIndexIfMissing(
      'audit_logs',
      'idx_audit_logs_action_type',
      'CREATE INDEX idx_audit_logs_action_type ON audit_logs (action_type)'
    );

    // ── audit_logs: actor_id index (used by actor filter)
    await addIndexIfMissing(
      'audit_logs',
      'idx_audit_logs_actor_id',
      'CREATE INDEX idx_audit_logs_actor_id ON audit_logs (actor_id)'
    );

    // ── audit_logs: created_at index (used by ORDER BY created_at DESC)
    await addIndexIfMissing(
      'audit_logs',
      'idx_audit_logs_created_at',
      'CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at DESC)'
    );

    // ── notifications: (user_id, is_read) composite already covered by initDb,
    //    but we ensure created_at DESC is also indexed for ORDER BY performance
    await addIndexIfMissing(
      'notifications',
      'idx_notifications_created_at',
      'CREATE INDEX idx_notifications_created_at ON notifications (created_at DESC)'
    );

    // ── field_verification_requests: ensure owner_trustee_id column exists
    //    (referenced in service JOINs but may not exist in old schemas)
    const hasOwnerTrustee = await columnExists('temples', 'owner_trustee_id');
    if (!hasOwnerTrustee) {
      await db.query('ALTER TABLE temples ADD COLUMN owner_trustee_id INT NULL');
      await db.query(
        'ALTER TABLE temples ADD CONSTRAINT fk_temples_owner_trustee FOREIGN KEY (owner_trustee_id) REFERENCES users(id) ON DELETE SET NULL'
      );
      console.log('✅ Added temples.owner_trustee_id column');
    } else {
      console.log('⏭  temples.owner_trustee_id already exists');
    }

    console.log('\nPhase 12.1 stabilization migration complete. ✅');
    process.exit(0);
  } catch (error) {
    console.error('Phase 12.1 migration failed:', error.message);
    process.exit(1);
  }
}

migrate();
