require('dotenv').config();
const { db } = require('../config/db');

async function run() {
  try {
    console.log('Syncing trustee and operator temples...');
    
    // 1. Get trustee ID and operator ID
    const [trustees] = await db.query('SELECT id FROM users WHERE email = ?', ['trustee@example.com']);
    const [operators] = await db.query('SELECT id FROM users WHERE email = ?', ['operator@example.com']);
    
    if (trustees.length === 0 || operators.length === 0) {
      console.log('Trustee or Operator user not found.');
      process.exit(1);
    }
    
    const trusteeId = trustees[0].id;
    const operatorId = operators[0].id;
    
    // 2. Get all temples assigned to operator
    const [assignments] = await db.query('SELECT temple_id FROM operator_assignments WHERE operator_id = ?', [operatorId]);
    console.log(`Operator is assigned to ${assignments.length} temple(s).`);
    
    // 3. Make the trustee own all those temples in trustee_temples
    for (const assignment of assignments) {
      const templeId = assignment.temple_id;
      
      // Update the temples tables
      await db.query('UPDATE temples SET owner_trustee_id = ?, trustee_id = ? WHERE id = ?', [trusteeId, trusteeId, templeId]);
      
      // Insert into trustee_temples
      await db.query(
        'INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status) VALUES (?, ?, "active") ON DUPLICATE KEY UPDATE ownership_status="active"',
        [trusteeId, templeId]
      );
      
      console.log(`Mapped temple #${templeId} to trustee #${trusteeId}`);
    }
    
    console.log('Sync complete.');
    process.exit(0);
  } catch (err) {
    console.error('Error syncing:', err);
    process.exit(1);
  }
}

run();
