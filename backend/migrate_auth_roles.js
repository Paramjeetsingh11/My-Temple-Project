require('dotenv').config();
const { db } = require('./config/db');

const ensureColumn = async (columnName, definition) => {
  const [columns] = await db.query('SHOW COLUMNS FROM users LIKE ?', [columnName]);
  if (columns.length === 0) {
    console.log(`Adding users.${columnName}...`);
    await db.query(`ALTER TABLE users ADD COLUMN ${columnName} ${definition}`);
  }
};

async function migrateAuthRoles() {
  try {
    console.log('Starting auth role/status migration...');

    await db.query('ALTER TABLE users MODIFY COLUMN role VARCHAR(50) NOT NULL DEFAULT "DEVOTEE"');

    await ensureColumn('status', 'VARCHAR(50) NOT NULL DEFAULT "ACTIVE"');
    await ensureColumn('trustee_id', 'INT NULL');
    await ensureColumn('created_by', 'INT NULL');
    await ensureColumn('updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

    await db.query(`
      UPDATE users
      SET role = CASE LOWER(role)
        WHEN 'admin' THEN 'SUPER_ADMIN'
        WHEN 'super_admin' THEN 'SUPER_ADMIN'
        WHEN 'trustee' THEN 'TRUSTEE'
        WHEN 'operator' THEN 'OPERATOR'
        WHEN 'user' THEN 'DEVOTEE'
        WHEN 'devotee' THEN 'DEVOTEE'
        ELSE role
      END
    `);

    await db.query(`
      UPDATE users
      SET status = CASE UPPER(COALESCE(status, 'ACTIVE'))
        WHEN 'ACTIVE' THEN 'ACTIVE'
        WHEN 'PENDING' THEN 'PENDING'
        WHEN 'SUSPENDED' THEN 'SUSPENDED'
        WHEN 'REJECTED' THEN 'REJECTED'
        ELSE 'ACTIVE'
      END
    `);

    await db.query('UPDATE users SET is_verified = TRUE WHERE is_verified IS NULL');

    console.log('Auth role/status migration complete.');
    process.exit(0);
  } catch (err) {
    console.error('Auth role/status migration failed:', err);
    process.exit(1);
  }
}

migrateAuthRoles();
