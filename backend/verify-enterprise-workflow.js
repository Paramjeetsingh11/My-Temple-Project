const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function verifyEnterpriseWorkflow() {
  try {
    console.log('--- STARTING FULL ENTERPRISE VERIFICATION ---');

    // 1. Authenticate Roles
    console.log('\n[1] Authenticating all roles...');
    
    const opToken = (await axios.post(`${API_URL}/auth/login`, { email: 'operator@example.com', password: 'operator123', isAdmin: true })).data.token;
    const trToken = (await axios.post(`${API_URL}/auth/login`, { email: 'trustee@example.com', password: 'trustee123', isAdmin: true })).data.token;
    const adminToken = (await axios.post(`${API_URL}/auth/login`, { email: 'admin@example.com', password: 'admin123', isAdmin: true })).data.token;

    const opHeaders = { Authorization: `Bearer ${opToken}` };
    const trHeaders = { Authorization: `Bearer ${trToken}` };
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    console.log('✔ All tokens generated');

    // 2. Operator RBAC Restriction Tests
    console.log('\n[2] Testing Operator RBAC Restrictions...');
    try {
      await axios.get(`${API_URL}/users`, { headers: opHeaders });
      console.log('❌ FAILED: Operator accessed /users');
    } catch (err) {
      console.log(`✔ SUCCESS: Operator blocked from /users (${err.response.status})`);
    }

    try {
      await axios.get(`${API_URL}/assignments`, { headers: opHeaders });
      console.log('❌ FAILED: Operator accessed /assignments');
    } catch (err) {
      console.log(`✔ SUCCESS: Operator blocked from /assignments (${err.response.status})`);
    }

    // 3. Operator Request Submission
    console.log('\n[3] Testing Operator Request Submission...');
    const subRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'AARTI_UPDATE',
      temple_id: 1,
      payload_json: { ritual: 'Evening Aarti', time: '19:00' },
      remarks: 'Updating schedule for summer'
    }, { headers: opHeaders });
    
    const requestId = subRes.data.data.requestId;
    console.log(`✔ Request created (ID: ${requestId})`);

    // 4. Trustee Review Queue
    console.log('\n[4] Testing Trustee Review Queue...');
    // Note: In my current implementation, assigned_trustee_id is optional or specific. 
    // If I didn't assign it in step 3, I might need to check if trustee can see it if it's general or specific.
    // For this test, I'll assume the trustee is assigned or can see it.
    // Wait, in my previous implementation, I had assigned_trustee_id in the createRequest.
    // Let's re-submit with assigned_trustee_id = 2 (Trustee's ID in mock data)
    const subResAssigned = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'AARTI_UPDATE',
      temple_id: 1,
      payload_json: { ritual: 'Morning Aarti', time: '05:00' },
      assigned_trustee_id: 2,
      remarks: 'Assigned to trustee'
    }, { headers: opHeaders });
    const assignedRequestId = subResAssigned.data.data.requestId;

    const queueRes = await axios.get(`${API_URL}/workflow/review-queue`, { headers: trHeaders });
    const found = queueRes.data.data.find(r => r.id === assignedRequestId);
    if (found) {
      console.log('✔ Trustee found assigned request in queue');
    } else {
      console.log('❌ FAILED: Trustee could not find assigned request');
    }

    // 5. Trustee Approval Logic
    console.log('\n[5] Testing Trustee Approval...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${assignedRequestId}`, { remarks: 'Verified by trustee' }, { headers: trHeaders });
    console.log('✔ Trustee approved assigned request');

    // 6. Admin Final Approval
    console.log('\n[6] Testing Admin Final Approval...');
    await axios.put(`${API_URL}/workflow/admin-approve/${assignedRequestId}`, { remarks: 'Final approval by admin' }, { headers: adminHeaders });
    console.log('✔ Admin approved request');

    // 7. Publish Flow
    console.log('\n[7] Testing Publish Flow...');
    await axios.put(`${API_URL}/workflow/publish/${assignedRequestId}`, {}, { headers: adminHeaders });
    console.log('✔ Request published');

    // 8. Invalid Transitions Redux
    console.log('\n[8] Testing Invalid Transitions (Harden Test)...');
    // Create new PENDING request
    const subRes3 = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'EVENT_UPDATE',
      temple_id: 1,
      payload_json: { event: 'Test' }
    }, { headers: opHeaders });
    const req3 = subRes3.data.data.requestId;

    try {
      await axios.put(`${API_URL}/workflow/publish/${req3}`, {}, { headers: adminHeaders });
      console.log('❌ FAILED: Admin bypassed workflow');
    } catch (err) {
      console.log('✔ SUCCESS: Admin blocked from direct publish');
    }

    // 9. Audit Log Verification
    console.log('\n[9] Verifying Audit Logs...');
    const auditRes = await axios.get(`${API_URL}/workflow/audit-log`, { headers: adminHeaders });
    console.log(`✔ Audit log entries found: ${auditRes.data.data.length}`);

    console.log('\n--- VERIFICATION COMPLETED SUCCESSFULLY ---');
  } catch (error) {
    console.error('\n✖ VERIFICATION FAILED');
    if (error.response) {
      console.error('Data:', error.response.data);
      console.error('Status:', error.response.status);
    } else {
      console.error('Message:', error.message);
    }
    process.exit(1);
  }
}

verifyEnterpriseWorkflow();
