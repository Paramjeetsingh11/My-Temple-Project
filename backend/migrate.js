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

    if (!columnNames.includes('reset_password_otp')) {
      console.log('➕ Adding reset_password_otp column...');
      await db.query('ALTER TABLE users ADD COLUMN reset_password_otp VARCHAR(255)');
    }

    if (!columnNames.includes('reset_password_otp_expiry')) {
      console.log('➕ Adding reset_password_otp_expiry column...');
      await db.query('ALTER TABLE users ADD COLUMN reset_password_otp_expiry DATETIME');
    }

    if (!columnNames.includes('reset_password_verified')) {
      console.log('➕ Adding reset_password_verified column...');
      await db.query('ALTER TABLE users ADD COLUMN reset_password_verified BOOLEAN DEFAULT FALSE');
    }

    // Expand otps.purpose ENUM to include 'reset_password'
    try {
      console.log('🔧 Updating otps.purpose ENUM to include reset_password...');
      await db.query(`ALTER TABLE otps MODIFY COLUMN purpose ENUM('register', 'login', 'reset_password') NOT NULL`);
    } catch (enumErr) {
      console.log('ℹ️  otps.purpose ENUM may already be updated:', enumErr.message);
    }

    // Expand otps.otp column to store hashed OTPs
    try {
      console.log('🔧 Expanding otps.otp column to VARCHAR(255)...');
      await db.query(`ALTER TABLE otps MODIFY COLUMN otp VARCHAR(255) NOT NULL`);
    } catch (colErr) {
      console.log('ℹ️  otps.otp column may already be expanded:', colErr.message);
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
