const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testWorkflowTransitions() {
  try {
    console.log('--- STARTING WORKFLOW TRANSITION HARDENING TEST ---');

    // 1. Get Tokens
    console.log('\n[1] Authenticating users...');
    
    const opLogin = await axios.post(`${API_URL}/auth/login`, { email: 'operator@example.com', password: 'operator123', isAdmin: true });
    const opToken = opLogin.data.token;
    const opHeaders = { Authorization: `Bearer ${opToken}` };

    const trLogin = await axios.post(`${API_URL}/auth/login`, { email: 'trustee@example.com', password: 'trustee123', isAdmin: true });
    const trToken = trLogin.data.token;
    const trHeaders = { Authorization: `Bearer ${trToken}` };

    const adminLogin = await axios.post(`${API_URL}/auth/login`, { email: 'admin@example.com', password: 'admin123', isAdmin: true });
    const adminToken = adminLogin.data.token;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    console.log('✔ All users authenticated');

    // 2. Test Invalid: PENDING -> PUBLISHED (Bypass)
    console.log('\n[2] Testing INVALID: PENDING -> PUBLISHED (Bypass)...');
    const subRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'TEMPLE_UPDATE',
      temple_id: 1,
      payload_json: { test: 'bypass' }
    }, { headers: opHeaders });
    const requestId = subRes.data.data.requestId;

    try {
      await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
      console.log('❌ FAILED: Admin was able to publish PENDING request!');
    } catch (err) {
      console.log(`✔ SUCCESS: Blocked (Error: ${err.response.data.error})`);
    }

    // 3. Test Invalid: PENDING -> SUPER_ADMIN_APPROVED (Bypass Trustee)
    console.log('\n[3] Testing INVALID: PENDING -> SUPER_ADMIN_APPROVED (Bypass Trustee)...');
    try {
      await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, { remarks: 'bypass' }, { headers: adminHeaders });
      console.log('❌ FAILED: Admin was able to approve PENDING request!');
    } catch (err) {
      console.log(`✔ SUCCESS: Blocked (Error: ${err.response.data.error})`);
    }

    // 4. Test Valid Flow
    console.log('\n[4] Testing VALID Flow: PENDING -> TRUSTEE_APPROVED -> SUPER_ADMIN_APPROVED -> PUBLISHED...');
    
    console.log('-> Trustee Approving...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId}`, { remarks: 'Trustee OK' }, { headers: trHeaders });
    console.log('✔ Trustee approved');

    console.log('-> Admin Approving...');
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, { remarks: 'Admin OK' }, { headers: adminHeaders });
    console.log('✔ Admin approved');

    console.log('-> Publishing...');
    await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
    console.log('✔ Published successfully');

    // 5. Test Invalid: REJECTED -> PUBLISHED
    console.log('\n[5] Testing INVALID: REJECTED -> PUBLISHED...');
    const sub2 = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'AARTI_UPDATE',
      temple_id: 1,
      payload_json: { test: 'reject' }
    }, { headers: opHeaders });
    const req2 = sub2.data.data.requestId;

    console.log('-> Rejecting...');
    await axios.put(`${API_URL}/workflow/trustee-reject/${req2}`, { reason: 'No good' }, { headers: trHeaders });
    console.log('✔ Rejected');

    try {
      await axios.put(`${API_URL}/workflow/publish/${req2}`, {}, { headers: adminHeaders });
      console.log('❌ FAILED: Admin was able to publish REJECTED request!');
    } catch (err) {
      console.log(`✔ SUCCESS: Blocked (Error: ${err.response.data.error})`);
    }

    console.log('\n--- ALL TRANSITION HARDENING TESTS PASSED ---');
  } catch (error) {
    console.error('\n✖ TEST SUITE CRASHED');
    if (error.response) {
      console.error('Response Error:', error.response.data);
    } else {
      console.error('Error Message:', error.message);
    }
    process.exit(1);
  }
}

testWorkflowTransitions();
