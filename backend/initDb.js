require('dotenv').config();
const { rootDb, db } = require('./config/db');

const bcrypt = require('bcryptjs');

async function init() {
  try {
    console.log('Creating database if not exists...');
    await rootDb.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\``);
    console.log('Database ensured.');

    console.log('Cleaning existing tables...');
    await db.query('SET FOREIGN_KEY_CHECKS = 0');
    await db.query('DROP TABLE IF EXISTS approval_actions, published_content_versions, content_submissions, media_assets, content_sections, operator_assignments, operator_profiles, trustee_temples, trustee_profiles, audit_logs, trustee_applications, favorites, notification_preferences, notifications, approvals, donations, bookings, rooms, events, aarti_schedules, aarti_schedule, temples, users, otps');
    await db.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('Creating tables...');

    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        role ENUM('user', 'admin', 'trustee', 'operator') DEFAULT 'user',
        is_verified BOOLEAN DEFAULT FALSE,
        otp VARCHAR(6),
        otp_expiry TIMESTAMP NULL,
        password VARCHAR(255) NOT NULL,
        google_id VARCHAR(255) UNIQUE,
        profile_image VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS otps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        otp VARCHAR(6) NOT NULL,
        purpose ENUM('register', 'login') NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        verified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (email),
        INDEX (otp)
      )
    `);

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
      CREATE TABLE IF NOT EXISTS temples (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        location VARCHAR(255) NOT NULL,
        description TEXT,
        image VARCHAR(255),
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        rating DECIMAL(2, 1) DEFAULT 4.5,
        visitors VARCHAR(50) DEFAULT '1M+',
        timings VARCHAR(255) DEFAULT '06:00 AM - 09:00 PM',
        tag VARCHAR(100) DEFAULT 'Spiritual',
        created_by INT,
        trustee_id INT,
        published_by INT,
        published_at TIMESTAMP NULL,
        status ENUM('draft', 'pending_review', 'published', 'archived') DEFAULT 'published',
        visibility ENUM('public', 'private') DEFAULT 'public',
        last_reviewed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (trustee_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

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
      CREATE TABLE IF NOT EXISTS aarti_schedule (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        time TIME NOT NULL,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        date DATE NOT NULL,
        description TEXT,
        image VARCHAR(255),
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);


    await db.query(`
      CREATE TABLE IF NOT EXISTS rooms (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        type VARCHAR(255) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        temple_id INT NOT NULL,
        room_id INT,
        date DATE NOT NULL,
        status ENUM('pending', 'confirmed', 'cancelled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS donations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        temple_id INT NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        status ENUM('pending', 'success', 'failed') DEFAULT 'success',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS approvals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        temple_id INT NOT NULL,
        update_type VARCHAR(255) NOT NULL,
        description TEXT,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        submitted_by INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE,
        FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        notification_type VARCHAR(100) NOT NULL,
        related_entity_type VARCHAR(100),
        related_entity_id INT,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_notifications_user_read_created (user_id, is_read, created_at),
        INDEX idx_notifications_type (notification_type),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS notification_preferences (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL UNIQUE,
        email_enabled BOOLEAN DEFAULT TRUE,
        in_app_enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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

    await db.query(`
      CREATE TABLE IF NOT EXISTS favorites (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        temple_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY user_temple (user_id, temple_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (temple_id) REFERENCES temples(id) ON DELETE CASCADE
      )
    `);


    console.log('Tables created successfully.');


    // Seed initial users
    console.log('Seeding initial data...');
    const [existingAdmin] = await db.query('SELECT * FROM users WHERE email = ?', ['admin@example.com']);
    if (existingAdmin.length === 0) {
      const hashedAdmin = await bcrypt.hash('admin123', 10);
      const hashedTrustee = await bcrypt.hash('trustee123', 10);
      const hashedOperator = await bcrypt.hash('operator123', 10);
      const hashedUser = await bcrypt.hash('user123', 10);

      await db.query(`
        INSERT INTO users (name, email, role, password, is_verified) VALUES 
        ('Super Admin', 'admin@example.com', 'admin', ?, TRUE),
        ('Trustee', 'trustee@example.com', 'trustee', ?, TRUE),
        ('Operator', 'operator@example.com', 'operator', ?, TRUE),
        ('Regular User', 'user@example.com', 'user', ?, TRUE)
      `, [hashedAdmin, hashedTrustee, hashedOperator, hashedUser]);


      console.log('Users seeded.');
    } else {
      console.log('Users already seeded.');
    }

    // Seed Temples
    const [existingTemples] = await db.query('SELECT * FROM temples');
    if (existingTemples.length === 0) {
      console.log('Seeding temples...');
      const [admin] = await db.query('SELECT id FROM users WHERE role = "admin" LIMIT 1');
      const adminId = admin[0].id;

      await db.query(`
        INSERT INTO temples (name, location, description, image, latitude, longitude, rating, visitors, timings, tag, created_by) VALUES 
        ('Kedarnath Temple', 'Uttarakhand', 'One of the holiest Hindu temples dedicated to Lord Shiva.', 'https://images.unsplash.com/photo-1590766940554-634a7ed41450?q=80&w=800', 30.7352, 79.0669, 4.9, '2M+', '06:00 AM - 09:00 PM', 'Jyotirlinga', ?),
        ('Badrinath Temple', 'Uttarakhand', 'A Hindu temple dedicated to Vishnu which is situated in the town of Badrinath.', 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=800', 30.7448, 79.4912, 4.8, '1.5M+', '04:30 AM - 09:00 PM', 'Char Dham', ?),
        ('Somnath Temple', 'Gujarat', 'The first among the twelve Jyotirlinga shrines of Shiva.', 'https://images.unsplash.com/photo-1564507592333-c60657eaa0af?q=80&w=800', 20.8880, 70.4012, 4.7, '3M+', '06:00 AM - 10:00 PM', 'Coastal', ?),
        ('Kashi Vishwanath', 'Varanasi', 'One of the most famous Hindu temples dedicated to Lord Shiva.', 'https://images.unsplash.com/photo-1598977123418-45454533746a?q=80&w=800', 25.3109, 83.0105, 4.9, '5M+', '03:00 AM - 11:00 PM', 'Ancient', ?)
      `, [adminId, adminId, adminId, adminId]);

      // Seed Aarti Schedule
      const [newTemples] = await db.query('SELECT id FROM temples');
      for (const temple of newTemples) {
        await db.query(`
          INSERT INTO aarti_schedule (temple_id, name, time) VALUES 
          (?, 'Mangala Aarti', '04:00:00'),
          (?, 'Sandhya Aarti', '19:00:00'),
          (?, 'Shayan Aarti', '21:00:00')
        `, [temple.id, temple.id, temple.id]);

        await db.query(`
          INSERT INTO events (temple_id, name, date, description) VALUES 
          (?, 'Maha Shivratri', '2026-03-08', 'The Great Night of Shiva celebrated with night-long vigils.'),
          (?, 'Deepawali Special', '2026-11-01', 'Special deepotsav with thousands of lamps.')
        `, [temple.id, temple.id]);

        await db.query(`
          INSERT INTO rooms (temple_id, type, price) VALUES 
          (?, 'Classic Room', 1200.00),
          (?, 'Deluxe Suite', 2500.00),
          (?, 'Pilgrim Dormitory', 300.00)
        `, [temple.id, temple.id, temple.id]);
      }
      console.log('Temples, Aarti, Events and Rooms seeded.');
    }




    process.exit(0);
  } catch (err) {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  }
}

init();
