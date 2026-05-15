const { db } = require('./config/db');

const initApprovalDb = async () => {
  try {
    console.log('Initializing Approval Workflow Tables...');

    // 1. Create approval_requests table
    await db.query(`
      CREATE TABLE IF NOT EXISTS approval_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_type ENUM(
          'TEMPLE_UPDATE', 
          'AARTI_UPDATE', 
          'EVENT_UPDATE', 
          'DONATION_CAMPAIGN', 
          'FESTIVAL_UPDATE', 
          'MEDIA_UPLOAD'
        ) NOT NULL,
        temple_id INT NOT NULL,
        submitted_by INT NOT NULL,
        assigned_trustee_id INT,
        reviewed_by INT,
        approved_by INT,
        status ENUM(
          'PENDING',
          'UNDER_REVIEW',
          'TRUSTEE_APPROVED',
          'SUPER_ADMIN_APPROVED',
          'REJECTED',
          'PUBLISHED'
        ) DEFAULT 'PENDING',
        payload_json JSON NOT NULL,
        remarks TEXT,
        rejection_reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);
    console.log('✔ Table "approval_requests" created or already exists.');

    // 2. Create workflow_audit_logs table
    await db.query(`
      CREATE TABLE IF NOT EXISTS workflow_audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT NOT NULL,
        action_by INT NOT NULL,
        action ENUM('SUBMIT', 'REVIEW', 'TRUSTEE_APPROVE', 'ADMIN_APPROVE', 'REJECT', 'PUBLISH') NOT NULL,
        previous_status VARCHAR(50),
        new_status VARCHAR(50),
        remarks TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE CASCADE
      )
    `);
    console.log('✔ Table "workflow_audit_logs" created or already exists.');

    console.log('Approval Workflow Database Initialized Successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error initializing Approval Workflow Database:', error);
    process.exit(1);
  }
};

initApprovalDb();
