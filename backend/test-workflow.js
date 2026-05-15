const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testWorkflow() {
  try {
    console.log('--- STARTING APPROVAL WORKFLOW TEST ---');

    // 1. Login as Operator
    console.log('\n[1] Logging in as Operator...');
    const opLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'operator@example.com',
      password: 'operator123',
      isAdmin: true
    });
    const opToken = opLogin.data.token;
    if (!opToken) throw new Error('Operator login failed: No token received');
    const opHeaders = { Authorization: `Bearer ${opToken}` };
    console.log('✔ Operator logged in');

    // 2. Submit Request
    console.log('\n[2] Submitting TEMPLE_UPDATE request...');
    const submitRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'TEMPLE_UPDATE',
      temple_id: 1,
      payload_json: { description: 'Updated via workflow' },
      assigned_trustee_id: 2
    }, { headers: opHeaders });
    const requestId = submitRes.data.data.requestId;
    console.log(`✔ Request submitted (ID: ${requestId})`);

    // 3. Login as Trustee
    console.log('\n[3] Logging in as Trustee...');
    const trLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'trustee@example.com',
      password: 'trustee123',
      isAdmin: true
    });
    const trToken = trLogin.data.token;
    if (!trToken) throw new Error('Trustee login failed: No token received');
    const trHeaders = { Authorization: `Bearer ${trToken}` };
    console.log('✔ Trustee logged in');

    // 4. Trustee Approve
    console.log('\n[4] Trustee approving request...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId}`, {
      remarks: 'Looks good to me'
    }, { headers: trHeaders });
    console.log('✔ Trustee approved');

    // 5. Login as Admin
    console.log('\n[5] Logging in as Super Admin...');
    const adminLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123',
      isAdmin: true
    });
    const adminToken = adminLogin.data.token;
    if (!adminToken) throw new Error('Admin login failed: No token received');
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    console.log('✔ Admin logged in');

    // 6. Admin Final Approval
    console.log('\n[6] Admin finalizing approval...');
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, {
      remarks: 'Final check passed'
    }, { headers: adminHeaders });
    console.log('✔ Admin approved');

    // 7. Publish
    console.log('\n[7] Admin publishing...');
    await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
    console.log('✔ Request published');

    // 8. Verify Audit Log
    console.log('\n[8] Fetching Audit Log...');
    const auditRes = await axios.get(`${API_URL}/workflow/audit-log`, { headers: adminHeaders });
    console.log(`✔ Received ${auditRes.data.data.length} log entries`);
    console.log('Audit Log Preview:', auditRes.data.data.slice(0, 3).map(l => `${l.action} by ${l.action_by_name}`));

    console.log('\n--- ALL WORKFLOW TESTS PASSED ---');
  } catch (error) {
    console.error('\n✖ TEST FAILED');
    if (error.response) {
      console.error('Response Error:', error.response.data);
    } else {
      console.error('Error Message:', error.message);
    }
    process.exit(1);
  }
}

testWorkflow();
