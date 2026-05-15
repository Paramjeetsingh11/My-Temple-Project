const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';

async function testEnterpriseSystem() {
  try {
    console.log('--- STARTING ENTERPRISE SYSTEM TEST ---');

    // 0. Setup: Assign Trustee and Operator to Temple 1
    console.log('\n[0] Setting up temple assignments...');
    await db.query('DELETE FROM temple_assignments');
    await db.query('INSERT INTO temple_assignments (temple_id, user_id, assigned_role) VALUES (1, 2, "trustee"), (1, 3, "operator")');
    console.log('✔ Assignments created (Temple 1 -> Trustee 2, Operator 3)');

    // 1. Login as Operator
    console.log('\n[1] Logging in as Operator...');
    const opLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'operator@example.com',
      password: 'operator123',
      isAdmin: true
    });
    const opToken = opLogin.data.token;
    const opHeaders = { Authorization: `Bearer ${opToken}` };
    console.log('✔ Operator logged in');

    // 2. Submit Request as Operator
    console.log('\n[2] Submitting request for Temple 1...');
    const subRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'AARTI_UPDATE',
      temple_id: 1,
      payload_json: { test: 'enterprise flow' }
    }, { headers: opHeaders });
    
    const requestId = subRes.data.data.requestId;
    console.log(`✔ Request submitted (ID: ${requestId})`);

    // 3. Verify assigned_trustee_id auto-populated
    const [requests] = await db.query('SELECT assigned_trustee_id FROM approval_requests WHERE id = ?', [requestId]);
    if (requests[0].assigned_trustee_id === 2) {
      console.log('✔ SUCCESS: assigned_trustee_id auto-populated to 2');
    } else {
      throw new Error(`FAILED: assigned_trustee_id is ${requests[0].assigned_trustee_id}, expected 2`);
    }

    // 4. Login as Trustee
    console.log('\n[4] Logging in as Trustee...');
    const trLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'trustee@example.com',
      password: 'trustee123',
      isAdmin: true
    });
    const trToken = trLogin.data.token;
    const trHeaders = { Authorization: `Bearer ${trToken}` };
    console.log('✔ Trustee logged in');

    // 5. Verify Request Visible to Trustee
    console.log('\n[5] Checking Trustee review queue...');
    const queueRes = await axios.get(`${API_URL}/workflow/review-queue`, { headers: trHeaders });
    const found = queueRes.data.data.find(r => r.id === requestId);
    if (found) {
      console.log('✔ SUCCESS: Request found in Trustee queue');
    } else {
      throw new Error('FAILED: Request not found in Trustee queue');
    }

    // 6. Trustee Approves
    console.log('\n[6] Trustee approving request...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId}`, { remarks: 'Trustee OK' }, { headers: trHeaders });
    console.log('✔ Trustee approved');

    // 7. Login as Admin
    console.log('\n[7] Logging in as Super Admin...');
    const adminLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123',
      isAdmin: true
    });
    const adminToken = adminLogin.data.token;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    console.log('✔ Admin logged in');

    // 8. Admin Final Approval
    console.log('\n[8] Admin final approving...');
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, { remarks: 'Admin Final OK' }, { headers: adminHeaders });
    console.log('✔ Admin approved');

    // 9. Admin Publish
    console.log('\n[9] Admin publishing...');
    await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
    console.log('✔ Published successfully');

    // 10. Verify Audit Logs
    console.log('\n[10] Verifying audit logs...');
    const auditRes = await axios.get(`${API_URL}/workflow/audit-log`, { headers: adminHeaders });
    const myLogs = auditRes.data.data.filter(l => l.request_id === requestId);
    console.log(`✔ Found ${myLogs.length} audit entries for request ${requestId}`);

    console.log('\n--- ENTERPRISE SYSTEM TEST PASSED ---');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ ENTERPRISE SYSTEM TEST FAILED');
    if (error.response) {
      console.error('Data:', error.response.data);
    } else {
      console.error('Message:', error.message);
    }
    process.exit(1);
  }
}

testEnterpriseSystem();
