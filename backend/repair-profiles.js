require('dotenv').config();
const { db } = require('./config/db');

async function repairProfiles() {
  console.log('--- STARTING PROFILE REPAIR ---');
  try {
    // 1. Get trustee
    const [trustees] = await db.query('SELECT id FROM users WHERE email = ?', ['trustee@example.com']);
    if (trustees.length > 0) {
      const trusteeId = trustees[0].id;
      // Ensure trustee_profiles exists
      await db.query(
        'INSERT IGNORE INTO trustee_profiles (user_id, status) VALUES (?, "active")',
        [trusteeId]
      );
      console.log('✔ Repaired/Verified trustee_profiles for trustee@example.com');
      
      // Ensure trustee has a temple (e.g. Kedarnath)
      const [temples] = await db.query('SELECT id FROM temples LIMIT 1');
      if (temples.length > 0) {
        const templeId = temples[0].id;
        await db.query(
          'INSERT IGNORE INTO trustee_temples (trustee_id, temple_id, ownership_status) VALUES (?, ?, "active")',
          [trusteeId, templeId]
        );
      }
    }

    // 2. Get operator
    const [operators] = await db.query('SELECT id FROM users WHERE email = ?', ['operator@example.com']);
    if (operators.length > 0 && trustees.length > 0) {
      const operatorId = operators[0].id;
      const trusteeId = trustees[0].id;
      
      // Ensure operator_profiles exists
      await db.query(
        'INSERT IGNORE INTO operator_profiles (user_id, trustee_id, status) VALUES (?, ?, "active")',
        [operatorId, trusteeId]
      );
      console.log('✔ Repaired/Verified operator_profiles for operator@example.com');
      
      // Ensure operator_assignments exists
      const [temples] = await db.query('SELECT id FROM temples LIMIT 1');
      if (temples.length > 0) {
        const templeId = temples[0].id;
        await db.query(
          'INSERT IGNORE INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status) VALUES (?, ?, ?, ?, "active")',
          [trusteeId, operatorId, templeId, trusteeId]
        );
        console.log('✔ Repaired/Verified operator_assignments for operator@example.com');
      }
    }

    console.log('--- REPAIR COMPLETE ---');
    process.exit(0);
  } catch (error) {
    console.error('Repair failed:', error);
    process.exit(1);
  }
}

repairProfiles();
