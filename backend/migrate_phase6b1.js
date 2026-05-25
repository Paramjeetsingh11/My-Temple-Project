/**
 * Phase 6B.1 Migration - Temple Registry & Ownership Lifecycle
 * Non-destructive, idempotent schema updates.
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

async function indexExists(table, indexName) {
  const [rows] = await db.query(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [process.env.DB_NAME, table, indexName]
  );
  return rows.length > 0;
}

async function safeAddColumn(table, column, definition) {
  if (await columnExists(table, column)) {
    console.log(`skip ${table}.${column}`);
    return;
  }
  await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  console.log(`added ${table}.${column}`);
}

async function safeAddIndex(table, indexName, definition) {
  if (await indexExists(table, indexName)) {
    console.log(`skip ${table}.${indexName}`);
    return;
  }
  await db.query(`ALTER TABLE \`${table}\` ADD ${definition}`);
  console.log(`added ${table}.${indexName}`);
}

async function migrate() {
  console.log('Phase 6B.1 migration starting...');

  await safeAddColumn('temples', 'slug', 'VARCHAR(255) NULL AFTER name');
  await safeAddColumn('temples', 'district', 'VARCHAR(255) NULL AFTER location');
  await safeAddColumn('temples', 'state', 'VARCHAR(255) NULL AFTER district');
  await safeAddColumn('temples', 'country', "VARCHAR(255) NULL DEFAULT 'India' AFTER state");
  await safeAddColumn('temples', 'owner_trustee_id', 'INT NULL AFTER trustee_id');
  await safeAddColumn('temples', 'updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at');

  if (await columnExists('temples', 'status')) {
    await db.query(
      `ALTER TABLE temples MODIFY status
       ENUM('draft','pending_review','published','archived','PENDING_APPROVAL','ACTIVE','SUSPENDED')
       DEFAULT 'draft'`
    );
  }

  if (await columnExists('temples', 'ownership_status')) {
    await db.query(
      `ALTER TABLE temples MODIFY ownership_status
       ENUM('active','suspended','transferred')
       DEFAULT 'active'`
    );
  } else {
    await safeAddColumn(
      'temples',
      'ownership_status',
      "ENUM('active','suspended','transferred') DEFAULT 'active' AFTER owner_trustee_id"
    );
  }

  await safeAddIndex('temples', 'idx_temples_owner_trustee', 'INDEX idx_temples_owner_trustee (owner_trustee_id)');
  await safeAddIndex('temples', 'idx_temples_registry_status', 'INDEX idx_temples_registry_status (status)');
  await safeAddIndex('temples', 'idx_temples_slug', 'INDEX idx_temples_slug (slug)');

  await db.query(
    `UPDATE temples t
     JOIN trustee_temples tt ON tt.temple_id = t.id AND tt.ownership_status IN ('active', 'ACTIVE')
     SET t.owner_trustee_id = tt.trustee_id
     WHERE t.owner_trustee_id IS NULL`
  );

  await db.query(
    `UPDATE temples
     SET owner_trustee_id = trustee_id
     WHERE owner_trustee_id IS NULL AND trustee_id IS NOT NULL`
  );

  await db.query(
    `UPDATE temples
     SET slug = LOWER(REPLACE(REPLACE(REPLACE(TRIM(name), ' ', '-'), ',', ''), '.', ''))
     WHERE slug IS NULL OR slug = ''`
  );

  console.log('Phase 6B.1 migration complete.');
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Phase 6B.1 migration failed:', err);
  process.exit(1);
});
