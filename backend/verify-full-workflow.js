const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';

async function verifyFullWorkflow() {
  try {
    console.log('--- STARTING FULL WORKFLOW VERIFICATION ---');

    // 0. Setup: Ensure assignments
    await db.query('DELETE FROM temple_assignments');
    await db.query('INSERT INTO temple_assignments (temple_id, user_id, assigned_role) VALUES (1, 2, "trustee"), (1, 3, "operator")');

    // 1. Operator Login
    const opLogin = await axios.post(`${API_URL}/auth/login`, { email: 'operator@example.com', password: 'operator123', isAdmin: true });
    const opHeaders = { Authorization: `Bearer ${opLogin.data.token}` };

    // 2. Operator Submission
    const testDescription = `Updated description at ${new Date().toISOString()}`;
    const subRes = await axios.post(`${API_URL}/workflow/request`, {
      request_type: 'TEMPLE_UPDATE',
      temple_id: 1,
      payload_json: { description: testDescription }
    }, { headers: opHeaders });
    const requestId = subRes.data.data.requestId;
    console.log(`✔ Step 1: Operator submitted request ${requestId}`);

    // 3. Trustee Login & Approve
    const trLogin = await axios.post(`${API_URL}/auth/login`, { email: 'trustee@example.com', password: 'trustee123', isAdmin: true });
    const trHeaders = { Authorization: `Bearer ${trLogin.data.token}` };
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId}`, { remarks: 'Trustee Verified' }, { headers: trHeaders });
    console.log('✔ Step 2: Trustee approved');

    // 4. Admin Login
    const adminLogin = await axios.post(`${API_URL}/auth/login`, { email: 'admin@example.com', password: 'admin123', isAdmin: true });
    const adminHeaders = { Authorization: `Bearer ${adminLogin.data.token}` };

    // 5. Admin Final Approval
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, { remarks: 'Admin OK' }, { headers: adminHeaders });
    console.log('✔ Step 3: Admin final approved');

    // 6. Admin Publish
    await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
    console.log('✔ Step 4: Admin published');

    // 7. Verify DB
    const [temples] = await db.query('SELECT description FROM temples WHERE id = 1');
    if (temples[0].description === testDescription) {
      console.log('✔ Step 5: SUCCESS! Live data updated correctly');
    } else {
      throw new Error(`FAILED: Description is "${temples[0].description}", expected "${testDescription}"`);
    }

    console.log('\n--- FULL WORKFLOW VERIFICATION PASSED ---');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ VERIFICATION FAILED');
    if (error.response) console.error(error.response.data);
    else console.error(error.message);
    process.exit(1);
  }
}

verifyFullWorkflow();
