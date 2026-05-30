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
    if (!(await tableExists('notifications'))) {
      await db.query(`
        CREATE TABLE notifications (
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
      console.log('Created notifications table');
    } else {
      await addColumnIfMissing('notifications', 'title', 'VARCHAR(255) NULL AFTER user_id');
      await addColumnIfMissing('notifications', 'notification_type', 'VARCHAR(100) NULL AFTER message');
      await addColumnIfMissing('notifications', 'related_entity_type', 'VARCHAR(100) NULL AFTER notification_type');
      await addColumnIfMissing('notifications', 'related_entity_id', 'INT NULL AFTER related_entity_type');

      if (await columnExists('notifications', 'type')) {
        await db.query('UPDATE notifications SET notification_type = COALESCE(notification_type, type)');
      }
      await db.query("UPDATE notifications SET title = COALESCE(title, 'Notification')");
      await db.query("UPDATE notifications SET notification_type = COALESCE(notification_type, 'SYSTEM_ALERT')");
      await db.query(`
        UPDATE notifications
        SET user_id = (
          SELECT id FROM users
          WHERE UPPER(role) IN ('SUPER_ADMIN', 'ADMIN')
          ORDER BY id ASC
          LIMIT 1
        )
        WHERE user_id IS NULL
      `).catch(() => {});
      await db.query('ALTER TABLE notifications MODIFY COLUMN title VARCHAR(255) NOT NULL');
      await db.query('ALTER TABLE notifications MODIFY COLUMN notification_type VARCHAR(100) NOT NULL');
      await db.query('ALTER TABLE notifications MODIFY COLUMN user_id INT NOT NULL').catch(() => {
        console.warn('notifications.user_id still allows NULL because legacy rows could not be assigned');
      });
      await addIndexIfMissing(
        'notifications',
        'idx_notifications_user_read_created',
        'CREATE INDEX idx_notifications_user_read_created ON notifications (user_id, is_read, created_at)'
      );
      await addIndexIfMissing(
        'notifications',
        'idx_notifications_type',
        'CREATE INDEX idx_notifications_type ON notifications (notification_type)'
      );
    }

    if (!(await tableExists('notification_preferences'))) {
      await db.query(`
        CREATE TABLE notification_preferences (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL UNIQUE,
          email_enabled BOOLEAN DEFAULT TRUE,
          in_app_enabled BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      console.log('Created notification_preferences table');
    }

    console.log('Phase 11 notification migration complete');
    process.exit(0);
  } catch (error) {
    console.error('Phase 11 notification migration failed:', error);
    process.exit(1);
  }
}

migrate();
