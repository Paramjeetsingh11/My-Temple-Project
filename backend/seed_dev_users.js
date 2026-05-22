require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db } = require('./config/db');

const DEV_USERS = [
  {
    name: 'Super Admin',
    email: 'admin@example.com',
    password: 'admin123',
    role: 'SUPER_ADMIN',
  },
  {
    name: 'Trustee',
    email: 'trustee@example.com',
    password: 'trustee123',
    role: 'TRUSTEE',
  },
  {
    name: 'Operator',
    email: 'operator@example.com',
    password: 'operator123',
    role: 'OPERATOR',
  },
];

async function seedDevUsers() {
  try {
    console.log('Seeding development auth users...');

    for (const user of DEV_USERS) {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [user.email]);

      if (existing.length > 0) {
        await db.query(
          `UPDATE users
           SET name = ?, password = ?, role = ?, status = 'ACTIVE', is_active = TRUE, is_verified = TRUE, updated_at = CURRENT_TIMESTAMP
           WHERE email = ?`,
          [user.name, hashedPassword, user.role, user.email]
        );
        console.log(`Updated ${user.email} (${user.role})`);
      } else {
        await db.query(
          `INSERT INTO users (name, email, password, role, status, is_active, is_verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'ACTIVE', TRUE, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [user.name, user.email, hashedPassword, user.role]
        );
        console.log(`Created ${user.email} (${user.role})`);
      }
    }

    console.log('Development auth users are ready.');
    process.exit(0);
  } catch (err) {
    console.error('Development user seed failed:', err);
    process.exit(1);
  }
}

seedDevUsers();
