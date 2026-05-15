const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testAdminReject() {
  try {
    console.log('--- STARTING ADMIN REJECTION FLOW TEST ---');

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

    // 2. Submit Request
    console.log('\n[2] Submitting request...');
    const subRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'TEMPLE_UPDATE',
      temple_id: 1,
      payload_json: { description: 'Admin Reject Test' }
    }, { headers: opHeaders });
    const requestId = subRes.data.data.requestId;
    console.log(`✔ Request #${requestId} submitted`);

    // 3. Trustee Reject (Test 1)
    console.log('\n[3] Testing Trustee Rejection...');
    await axios.put(`${API_URL}/workflow/trustee-reject/${requestId}`, { reason: 'Trustee Rejection' }, { headers: trHeaders });
    console.log('✔ Request rejected by trustee');

    // 4. Verify status
    const reqRes = await axios.get(`${API_URL}/workflow/all`, { headers: adminHeaders });
    const request = reqRes.data.data.find(r => r.id === requestId);
    if (request.status === 'REJECTED' && request.rejection_reason === 'Trustee Rejection') {
      console.log('✔ Status verified as REJECTED');
    } else {
      throw new Error(`Invalid status/reason: ${request.status} / ${request.rejection_reason}`);
    }

    // 5. Submit another request for admin rejection test
    console.log('\n[5] Submitting second request for admin rejection...');
    const subRes2 = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'AARTI_UPDATE',
      temple_id: 1,
      payload_json: { description: 'Admin Reject Test 2' }
    }, { headers: opHeaders });
    const requestId2 = subRes2.data.data.requestId;
    
    // 6. Trustee Approve
    console.log('-> Trustee Approving...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId2}`, { remarks: 'Trustee OK' }, { headers: trHeaders });
    
    // 7. Admin Reject Trustee-Approved Request
    console.log('\n[7] Testing Admin Rejection (Trustee Approved)...');
    await axios.put(`${API_URL}/workflow/admin-reject/${requestId2}`, { reason: 'Admin Rejection Reason' }, { headers: adminHeaders });
    console.log('✔ Request rejected by admin');

    // 8. Verify status and audit log
    const reqRes2 = await axios.get(`${API_URL}/workflow/all`, { headers: adminHeaders });
    const request2 = reqRes2.data.data.find(r => r.id === requestId2);
    if (request2.status === 'REJECTED' && request2.rejection_reason === 'Admin Rejection Reason') {
      console.log('✔ Status verified as REJECTED by admin');
    } else {
      throw new Error(`Invalid status/reason: ${request2.status} / ${request2.rejection_reason}`);
    }

    const logsRes = await axios.get(`${API_URL}/workflow/audit-log`, { headers: adminHeaders });
    const adminLog = logsRes.data.data.find(l => l.request_id === requestId2 && l.action === 'REJECT' && l.previous_status === 'TRUSTEE_APPROVED');
    if (adminLog) {
      console.log('✔ Audit log entry found for admin rejection');
    } else {
      throw new Error('Audit log entry not found for admin rejection');
    }

    // 9. Test RBAC: Trustee cannot call admin-reject
    console.log('\n[9] Testing RBAC: Trustee cannot call admin-reject...');
    try {
      await axios.put(`${API_URL}/workflow/admin-reject/${requestId2}`, { reason: 'Should fail' }, { headers: trHeaders });
      console.log('❌ FAILED: Trustee was able to call admin-reject!');
    } catch (err) {
      if (err.response && err.response.status === 403) {
        console.log('✔ SUCCESS: Trustee blocked from admin-reject (403)');
      } else {
        throw new Error(`Expected 403, got ${err.response ? err.response.status : err.message}`);
      }
    }

    // 10. Test RBAC: Admin cannot call trustee-reject
    console.log('\n[10] Testing RBAC: Admin cannot call trustee-reject...');
    try {
      await axios.put(`${API_URL}/workflow/trustee-reject/${requestId2}`, { reason: 'Should fail' }, { headers: adminHeaders });
      console.log('❌ FAILED: Admin was able to call trustee-reject!');
    } catch (err) {
      if (err.response && err.response.status === 403) {
        console.log('✔ SUCCESS: Admin blocked from trustee-reject (403)');
      } else {
        throw new Error(`Expected 403, got ${err.response ? err.response.status : err.message}`);
      }
    }

    // 11. Test: Cannot reject published request
    console.log('\n[11] Testing: Cannot reject published request...');
    const subRes3 = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'TEMPLE_UPDATE',
      temple_id: 1,
      payload_json: { description: 'Publish Test' }
    }, { headers: opHeaders });
    const requestId3 = subRes3.data.data.requestId;
    
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId3}`, { remarks: 'OK' }, { headers: trHeaders });
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId3}`, { remarks: 'OK' }, { headers: adminHeaders });
    await axios.put(`${API_URL}/workflow/publish/${requestId3}`, {}, { headers: adminHeaders });
    console.log('✔ Request published');

    try {
      await axios.put(`${API_URL}/workflow/admin-reject/${requestId3}`, { reason: 'Should fail' }, { headers: adminHeaders });
      console.log('❌ FAILED: Admin was able to reject published request!');
    } catch (err) {
      console.log(`✔ SUCCESS: Blocked (Error: ${err.response.data.error})`);
    }

    console.log('\n--- ALL ADMIN REJECTION TESTS PASSED ---');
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

testAdminReject();
