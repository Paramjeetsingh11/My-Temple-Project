require('dotenv').config();
const { db } = require('./config/db');

const safeAlter = async (sql) => {
  try {
    await db.query(sql);
  } catch (error) {
    const ignorable = ['ER_DUP_FIELDNAME', 'ER_DUP_KEYNAME', 'ER_CANT_DROP_FIELD_OR_KEY'];
    if (!ignorable.includes(error.code)) throw error;
    console.log(`Skipping already-applied change: ${error.message}`);
  }
};

async function migrate() {
  try {
    console.log('Starting R2 trustee-centric architecture migration...');

    await db.query(`
      CREATE TABLE IF NOT EXISTS trustee_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL UNIQUE,
        application_id INT,
        verification_status ENUM('pending', 'field_verification', 'verified', 'rejected') DEFAULT 'pending',
        organization_name VARCHAR(255),
        contact_phone VARCHAR(50),
        address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (application_id) REFERENCES trustee_applications(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS operator_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL UNIQUE,
        trustee_id INT NOT NULL,
        status ENUM('active', 'inactive', 'removed') DEFAULT 'active',
        invited_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS trustee_temples (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trustee_id INT NOT NULL,
        temple_id INT NOT NULL,
        ownership_status ENUM('active', 'suspended', 'transferred') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY trustee_temple_unique (trustee_id, temple_id),
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS operator_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trustee_id INT NOT NULL,
        operator_id INT NOT NULL,
        temple_id INT NOT NULL,
        status ENUM('active', 'inactive', 'removed') DEFAULT 'active',
        assigned_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY operator_temple_unique (operator_id, temple_id),
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS content_submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT,
        trustee_id INT NOT NULL,
        operator_id INT NOT NULL,
        temple_id INT NOT NULL,
        content_type VARCHAR(100) NOT NULL,
        payload_json JSON NOT NULL,
        status ENUM('PENDING', 'UNDER_REVIEW', 'PUBLISHED', 'REJECTED') DEFAULT 'PENDING',
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reviewed_by INT,
        reviewed_at TIMESTAMP NULL,
        published_by INT,
        published_at TIMESTAMP NULL,
        rejection_reason TEXT,
        FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS approval_actions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        submission_id INT,
        request_id INT,
        action_by INT NOT NULL,
        action VARCHAR(100) NOT NULL,
        previous_status VARCHAR(50),
        new_status VARCHAR(50),
        remarks TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (submission_id) REFERENCES content_submissions(id) ON DELETE SET NULL,
        FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        FOREIGN KEY (action_by) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS published_content_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT,
        temple_id INT NOT NULL,
        content_type VARCHAR(100) NOT NULL,
        payload_json JSON NOT NULL,
        published_by INT NOT NULL,
        published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (request_id) REFERENCES approval_requests(id) ON DELETE SET NULL,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS media_assets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        trustee_id INT,
        uploaded_by INT,
        asset_type VARCHAR(50) DEFAULT 'image',
        url TEXT NOT NULL,
        title VARCHAR(255),
        status ENUM('draft', 'published', 'archived') DEFAULT 'draft',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS content_sections (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        section_type VARCHAR(100) NOT NULL,
        title VARCHAR(255),
        body LONGTEXT,
        payload_json JSON,
        status ENUM('draft', 'published', 'archived') DEFAULT 'published',
        published_by INT,
        published_at TIMESTAMP NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await safeAlter('ALTER TABLE temples ADD COLUMN trustee_id INT NULL');
    await safeAlter('ALTER TABLE temples ADD COLUMN published_by INT NULL');
    await safeAlter('ALTER TABLE temples ADD COLUMN published_at TIMESTAMP NULL');
    await safeAlter("ALTER TABLE temples ADD COLUMN status ENUM('draft', 'pending_review', 'published', 'archived') DEFAULT 'published'");
    await safeAlter("ALTER TABLE temples ADD COLUMN visibility ENUM('public', 'private') DEFAULT 'public'");
    await safeAlter('ALTER TABLE temples ADD COLUMN last_reviewed_at TIMESTAMP NULL');

    await db.query(`
      ALTER TABLE workflow_audit_logs
      MODIFY COLUMN action ENUM('SUBMIT', 'REVIEW', 'TRUSTEE_APPROVE', 'TRUSTEE_PUBLISH', 'ADMIN_APPROVE', 'REJECT', 'PUBLISH') NOT NULL
    `).catch((error) => {
      console.log(`Skipping workflow audit action enum update: ${error.message}`);
    });

    try {
      await db.query('ALTER TABLE temples ADD CONSTRAINT fk_temples_trustee FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE SET NULL');
    } catch (error) {
      if (error.code !== 'ER_FK_DUP_NAME' && error.code !== 'ER_DUP_KEYNAME') throw error;
    }

    try {
      await db.query('ALTER TABLE temples ADD CONSTRAINT fk_temples_published_by FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL');
    } catch (error) {
      if (error.code !== 'ER_FK_DUP_NAME' && error.code !== 'ER_DUP_KEYNAME') throw error;
    }

    await db.query(`
      INSERT IGNORE INTO trustee_temples (trustee_id, temple_id)
      SELECT user_id, temple_id FROM temple_assignments WHERE assigned_role = 'trustee'
    `).catch(() => {});

    await db.query(`
      INSERT IGNORE INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by)
      SELECT tt.trustee_id, ta.user_id, ta.temple_id, tt.trustee_id
      FROM temple_assignments ta
      JOIN trustee_temples tt ON tt.temple_id = ta.temple_id
      WHERE ta.assigned_role = 'operator'
    `).catch(() => {});

    await db.query(`
      UPDATE temples t
      JOIN trustee_temples tt ON tt.temple_id = t.id
      SET t.trustee_id = tt.trustee_id
      WHERE t.trustee_id IS NULL
    `).catch(() => {});

    console.log('R2 trustee-centric migration completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('R2 migration failed:', error);
    process.exit(1);
  }
}

migrate();
