require('dotenv').config();
const { db } = require('./config/db');

async function migrate() {
  try {
    console.log('Starting Phase 4 Migration...');

    // 1. Update approvals table status ENUM
    console.log('Updating approvals table status...');
    await db.query(`
      ALTER TABLE approvals 
      MODIFY COLUMN status ENUM('pending', 'trustee_approved', 'admin_approved', 'rejected') DEFAULT 'pending'
    `);

    // 2. Create temple_assignments table
    console.log('Creating temple_assignments table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS temple_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        temple_id INT NOT NULL,
        assigned_role ENUM('trustee', 'operator') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY user_temple (user_id, temple_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);

    // 3. Create activity_logs table
    console.log('Creating activity_logs table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        action TEXT NOT NULL,
        role VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    console.log('Phase 4 Migration completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
