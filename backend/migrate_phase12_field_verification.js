require('dotenv').config();
const { db } = require('./config/db');

const tableExists = async (tableName) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName]
  );
  return Number(rows[0]?.count || 0) > 0;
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

const addColumnIfMissing = async (tableName, columnName, definition) => {
  if (!(await columnExists(tableName, columnName))) {
    await db.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
    console.log(`Added ${tableName}.${columnName}`);
  }
};

const addIndexIfMissing = async (tableName, indexName, sql) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  if (Number(rows[0]?.count || 0) === 0) {
    await db.query(sql);
    console.log(`Added index ${indexName}`);
  }
};

async function migrate() {
  try {
    await db.query('ALTER TABLE users MODIFY COLUMN role VARCHAR(50) NOT NULL DEFAULT "DEVOTEE"');

    await addColumnIfMissing(
      'temples',
      'verification_status',
      `ENUM('PENDING_ASSIGNMENT','ASSIGNED','IN_PROGRESS','REPORT_SUBMITTED','VERIFIED','NEEDS_CORRECTION','REJECTED') DEFAULT 'PENDING_ASSIGNMENT'`
    );
    await addColumnIfMissing('temples', 'verification_request_id', 'INT NULL');
    await addColumnIfMissing('temples', 'verified_at', 'TIMESTAMP NULL');
    await addColumnIfMissing('temples', 'verified_by', 'INT NULL');

    if (!(await tableExists('verification_officers'))) {
      await db.query(`
        CREATE TABLE verification_officers (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL UNIQUE,
          phone VARCHAR(50),
          service_area VARCHAR(255),
          status ENUM('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
          created_by INT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_verification_officers_status (status),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )
      `);
      console.log('Created verification_officers');
    }

    if (!(await tableExists('field_verification_requests'))) {
      await db.query(`
        CREATE TABLE field_verification_requests (
          id INT AUTO_INCREMENT PRIMARY KEY,
          temple_id INT NOT NULL,
          trustee_id INT,
          officer_id INT,
          status ENUM('PENDING_ASSIGNMENT','ASSIGNED','IN_PROGRESS','REPORT_SUBMITTED','VERIFIED','NEEDS_CORRECTION','REJECTED') DEFAULT 'PENDING_ASSIGNMENT',
          requested_by INT,
          assigned_by INT,
          assigned_at TIMESTAMP NULL,
          started_at TIMESTAMP NULL,
          reviewed_by INT,
          reviewed_at TIMESTAMP NULL,
          trustee_response TEXT,
          trustee_responded_at TIMESTAMP NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_fvr_status (status),
          INDEX idx_fvr_temple (temple_id),
          INDEX idx_fvr_officer (officer_id),
          FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
          FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
        )
      `);
      console.log('Created field_verification_requests');
    }

    if (!(await tableExists('field_verification_reports'))) {
      await db.query(`
        CREATE TABLE field_verification_reports (
          id INT AUTO_INCREMENT PRIMARY KEY,
          request_id INT NOT NULL UNIQUE,
          officer_id INT NOT NULL,
          temple_exists BOOLEAN DEFAULT FALSE,
          address_correct BOOLEAN DEFAULT FALSE,
          gps_location_correct BOOLEAN DEFAULT FALSE,
          temple_photos_verified BOOLEAN DEFAULT FALSE,
          trustee_information_matches BOOLEAN DEFAULT FALSE,
          temple_operational BOOLEAN DEFAULT FALSE,
          latitude DECIMAL(10, 8),
          longitude DECIMAL(11, 8),
          notes TEXT,
          recommendation ENUM('VERIFIED','NEEDS_CORRECTION','REJECTED') NOT NULL,
          submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (request_id) REFERENCES field_verification_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created field_verification_reports');
    }

    if (!(await tableExists('field_verification_photos'))) {
      await db.query(`
        CREATE TABLE field_verification_photos (
          id INT AUTO_INCREMENT PRIMARY KEY,
          request_id INT NOT NULL,
          officer_id INT NOT NULL,
          file_url VARCHAR(500) NOT NULL,
          caption VARCHAR(255),
          latitude DECIMAL(10, 8),
          longitude DECIMAL(11, 8),
          uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_fvp_request (request_id),
          FOREIGN KEY (request_id) REFERENCES field_verification_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created field_verification_photos');
    }

    if (!(await tableExists('field_verification_audit_logs'))) {
      await db.query(`
        CREATE TABLE field_verification_audit_logs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          request_id INT,
          actor_id INT,
          actor_role VARCHAR(50),
          action_type VARCHAR(100) NOT NULL,
          metadata JSON,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_fval_request (request_id),
          INDEX idx_fval_action (action_type),
          FOREIGN KEY (request_id) REFERENCES field_verification_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
        )
      `);
      console.log('Created field_verification_audit_logs');
    }

    await addIndexIfMissing(
      'temples',
      'idx_temples_verification_status',
      'CREATE INDEX idx_temples_verification_status ON temples (verification_status)'
    );

    console.log('Phase 12 field verification migration complete');
    process.exit(0);
  } catch (error) {
    console.error('Phase 12 field verification migration failed:', error);
    process.exit(1);
  }
}

migrate();
