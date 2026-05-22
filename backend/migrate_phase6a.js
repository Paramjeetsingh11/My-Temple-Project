/**
 * Phase 6A Migration — Temple Ownership & Operator Management
 * Non-destructive ALTER TABLE migrations.
 * Safe to run multiple times (idempotent).
 */
require('dotenv').config();
const { db } = require('./config/db');

async function columnExists(table, column) {
  try {
    const [rows] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [process.env.DB_NAME, table, column]
    );
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function safeAddColumn(table, column, definition) {
  const exists = await columnExists(table, column);
  if (exists) {
    console.log(`  ⏭  ${table}.${column} already exists — skipping`);
    return false;
  }
  await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  console.log(`  ✅ Added ${table}.${column}`);
  return true;
}

async function migrate() {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   Phase 6A Migration — Temple Ownership Engine   ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  try {
    // ──────────────────────────────────────────────
    // 1. Extend trustee_profiles
    // ──────────────────────────────────────────────
    console.log('[1/5] Extending trustee_profiles...');
    await safeAddColumn('trustee_profiles', 'status',
      "ENUM('pending','verified','suspended','disabled') DEFAULT 'pending' AFTER verification_status");
    await safeAddColumn('trustee_profiles', 'verified_at', 'TIMESTAMP NULL AFTER status');
    await safeAddColumn('trustee_profiles', 'suspended_at', 'TIMESTAMP NULL AFTER verified_at');
    await safeAddColumn('trustee_profiles', 'disabled_at', 'TIMESTAMP NULL AFTER suspended_at');
    await safeAddColumn('trustee_profiles', 'verified_by', 'INT NULL AFTER disabled_at');

    // ──────────────────────────────────────────────
    // 2. Extend operator_profiles
    // ──────────────────────────────────────────────
    console.log('\n[2/5] Extending operator_profiles...');
    await safeAddColumn('operator_profiles', 'last_active', 'TIMESTAMP NULL AFTER status');
    await safeAddColumn('operator_profiles', 'suspended_at', 'TIMESTAMP NULL AFTER last_active');

    // ──────────────────────────────────────────────
    // 3. Extend temples with ownership_status
    // ──────────────────────────────────────────────
    console.log('\n[3/5] Extending temples...');
    await safeAddColumn('temples', 'ownership_status',
      "ENUM('active','suspended','transferred') DEFAULT 'active' AFTER status");

    // ──────────────────────────────────────────────
    // 4. Extend operator_assignments with assigned_at
    // ──────────────────────────────────────────────
    console.log('\n[4/5] Extending operator_assignments...');
    await safeAddColumn('operator_assignments', 'assigned_at',
      'TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER assigned_by');

    // ──────────────────────────────────────────────
    // 5. Extend audit_logs with actor fields
    // ──────────────────────────────────────────────
    console.log('\n[5/5] Extending audit_logs...');
    await safeAddColumn('audit_logs', 'actor_id', 'INT NULL AFTER user_id');
    await safeAddColumn('audit_logs', 'actor_role', 'VARCHAR(50) NULL AFTER actor_id');
    await safeAddColumn('audit_logs', 'action_type', 'VARCHAR(100) NULL AFTER actor_role');

    console.log('\n✅ Phase 6A migration completed successfully!\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    console.error(err);
    process.exit(1);
  }
}

migrate();
