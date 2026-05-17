require('dotenv').config();
const { db } = require('./config/db');

async function migrate() {
  try {
    console.log('Starting R1 trustee onboarding migration...');

    await db.query(`
      CREATE TABLE IF NOT EXISTS trustee_applications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        applicant_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        temple_name VARCHAR(255) NOT NULL,
        temple_location VARCHAR(255) NOT NULL,
        registration_number VARCHAR(255),
        message TEXT,
        status ENUM('pending', 'field_verification', 'approved', 'rejected') DEFAULT 'pending',
        review_notes TEXT,
        reviewed_by INT,
        reviewed_at TIMESTAMP NULL,
        activated_user_id INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_trustee_applications_email (email),
        INDEX idx_trustee_applications_status (status),
        FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (activated_user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT,
        action VARCHAR(255) NOT NULL,
        entity_type VARCHAR(100),
        entity_id INT,
        metadata JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_audit_logs_user (user_id),
        INDEX idx_audit_logs_entity (entity_type, entity_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    console.log('R1 trustee onboarding migration completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('R1 migration failed:', error);
    process.exit(1);
  }
}

migrate();
