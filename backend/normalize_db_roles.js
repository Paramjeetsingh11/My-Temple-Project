// normalize_db_roles.js
const { db } = require('./config/db');

async function runNormalization() {
  try {
    console.log('🔄 Starting Database Role Normalization...');

    // 1. Convert all roles to uppercase
    console.log('⬆️ Capitalizing existing roles...');
    await db.query('UPDATE users SET role = UPPER(role)');

    // 2. Standardize 'ADMIN' to 'SUPER_ADMIN'
    console.log('👑 Standardizing ADMIN to SUPER_ADMIN...');
    await db.query("UPDATE users SET role = 'SUPER_ADMIN' WHERE role = 'ADMIN'");

    // 3. Standardize 'USER' to 'DEVOTEE'
    console.log('🙏 Standardizing USER to DEVOTEE...');
    await db.query("UPDATE users SET role = 'DEVOTEE' WHERE role = 'USER'");

    // 4. Verify results
    const [users] = await db.query('SELECT id, name, email, role FROM users');
    console.log('✅ Role Normalization Complete! Current Users:');
    users.forEach(u => {
      console.log(` - ID: ${u.id} | Name: ${u.name} | Email: ${u.email} | Role: ${u.role}`);
    });

    process.exit(0);
  } catch (err) {
    console.error('❌ Role Normalization Failed:', err.message);
    process.exit(1);
  }
}

runNormalization();
