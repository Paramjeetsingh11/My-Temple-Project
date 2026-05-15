require('dotenv').config();
const { db } = require('./config/db');

async function migrate() {
  try {
    console.log('🚀 Starting Phase 5A database migration...');

    // 1. Create aarti_schedules table
    console.log('➕ Creating aarti_schedules table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS aarti_schedules (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        aarti_name VARCHAR(255) NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        description TEXT,
        status ENUM('active', 'inactive') DEFAULT 'active',
        is_deleted BOOLEAN DEFAULT FALSE,
        created_by INT,
        updated_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // 2. Add new types to approval_requests.request_type enum
    console.log('🔧 Updating approval_requests.request_type enum...');
    // Note: In MySQL, we can't easily append to ENUM without redefining it.
    // We check if the new types already exist or just redefine.
    await db.query(`
      ALTER TABLE approval_requests 
      MODIFY COLUMN request_type ENUM(
        'TEMPLE_UPDATE', 
        'AARTI_UPDATE', 
        'EVENT_UPDATE', 
        'DONATION_CAMPAIGN', 
        'FESTIVAL_UPDATE', 
        'MEDIA_UPLOAD',
        'AARTI_ADD',
        'AARTI_EDIT',
        'AARTI_DELETE'
      ) NOT NULL
    `);

    console.log('✨ Migration completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

migrate();
