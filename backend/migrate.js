require('dotenv').config();
const { db } = require('./config/db');

async function migrate() {
  try {
    console.log('🚀 Starting non-destructive database migration...');

    const [columns] = await db.query('SHOW COLUMNS FROM users');
    const columnNames = columns.map(c => c.Field);

    if (!columnNames.includes('is_verified')) {
      console.log('➕ Adding is_verified column...');
      await db.query('ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT FALSE');
    }

    if (!columnNames.includes('otp')) {
      console.log('➕ Adding otp column...');
      await db.query('ALTER TABLE users ADD COLUMN otp VARCHAR(10)');
    }

    if (!columnNames.includes('otp_expiry')) {
      console.log('➕ Adding otp_expiry column...');
      await db.query('ALTER TABLE users ADD COLUMN otp_expiry DATETIME');
    }

    if (!columnNames.includes('google_id')) {
      console.log('➕ Adding google_id column...');
      await db.query('ALTER TABLE users ADD COLUMN google_id VARCHAR(255)');
    }

    // Ensure existing seed users are verified
    console.log('✅ Marking existing users as verified...');
    await db.query('UPDATE users SET is_verified = TRUE');

    console.log('✨ Migration completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

migrate();
