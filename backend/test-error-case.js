const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';

async function createAssignedTempleWithoutTrustee(operatorId) {
  const [templeResult] = await db.query(
    `INSERT INTO temples (name, location, description, status, visibility)
     VALUES (?, ?, ?, 'draft', 'private')`,
    [`Workflow Negative Test ${Date.now()}`, 'Validation Sandbox', 'Temporary validation row']
  );

  const templeId = templeResult.insertId;
  await db.query(
    `INSERT INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status)
     VALUES (?, ?, ?, ?, 'active')`,
    [2, operatorId, templeId, 2]
  );

  return templeId;
}

async function cleanup(templeId) {
  if (!templeId) return;
  await db.query('DELETE FROM operator_assignments WHERE temple_id = ?', [templeId]);
  await db.query('DELETE FROM temples WHERE id = ?', [templeId]);
}

async function testErrorCase() {
  let templeId;

  try {
    console.log('[TEST] Logging in as Operator...');
    const opLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'operator@example.com',
      password: 'operator123',
      isAdmin: true
    });
    const operatorId = opLogin.data.user?.id || opLogin.data.id || 3;
    const opHeaders = { Authorization: `Bearer ${opLogin.data.token}` };

    templeId = await createAssignedTempleWithoutTrustee(operatorId);
    console.log(`[TEST] Submitting request for assigned temple without trustee (${templeId})...`);

    try {
      await axios.post(`${API_URL}/workflow/request`, {
        request_type: 'AARTI_UPDATE',
        temple_id: templeId,
        payload_json: { test: 'fail' }
      }, { headers: opHeaders });
      throw new Error('Request was accepted even though no trustee is assigned');
    } catch (err) {
      if (err.response && err.response.status === 400 && /No trustee assigned/i.test(err.response.data.message || '')) {
        console.log(`SUCCESS: Blocked as expected. Error: ${err.response.data.message}`);
        return;
      }
      throw err;
    }
  } catch (err) {
    console.error('FAILED:', err.response ? err.response.data : err.message);
    process.exitCode = 1;
  } finally {
    await cleanup(templeId);
    process.exit(process.exitCode || 0);
  }
}

testErrorCase();
