require('dotenv').config();
const { db } = require('./config/db');

async function migrate() {
  try {
    console.log('Starting migration for trustee flow...');

    // 1. Update `users` table
    console.log('Updating users table...');
    
    // Add is_active if not exists
    try {
      await db.query(`ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE`);
      console.log('Added is_active to users');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      console.log('is_active already exists in users');
    }

    // Add operator_id if not exists
    try {
      await db.query(`ALTER TABLE users ADD COLUMN operator_id INT DEFAULT NULL`);
      console.log('Added operator_id to users');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      console.log('operator_id already exists in users');
    }

    // 2. Update `trustee_applications` table
    console.log('Updating trustee_applications table...');

    // Add trust_name
    try {
      await db.query(`ALTER TABLE trustee_applications ADD COLUMN trust_name VARCHAR(255)`);
      console.log('Added trust_name to trustee_applications');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      console.log('trust_name already exists in trustee_applications');
    }

    // Add government_id
    try {
      await db.query(`ALTER TABLE trustee_applications ADD COLUMN government_id VARCHAR(255)`);
      console.log('Added government_id to trustee_applications');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      console.log('government_id already exists in trustee_applications');
    }

    // Update status ENUM to include 'suspended'
    try {
      // Modify status ENUM to include 'suspended' if needed. 
      // Existing values: 'pending', 'field_verification', 'approved', 'rejected'
      await db.query(`ALTER TABLE trustee_applications MODIFY COLUMN status ENUM('pending', 'field_verification', 'approved', 'rejected', 'suspended') DEFAULT 'pending'`);
      console.log('Updated status ENUM in trustee_applications');
    } catch (e) {
      console.log('Error updating status ENUM:', e.message);
    }

    console.log('Migration completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
