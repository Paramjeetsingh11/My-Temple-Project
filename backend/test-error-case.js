const axios = require('axios');
const API_URL = 'http://localhost:5000/api';

async function testErrorCase() {
  try {
    console.log('[TEST] Logging in as Operator...');
    const opLogin = await axios.post(`${API_URL}/auth/login`, { email: 'operator@example.com', password: 'operator123', isAdmin: true });
    const opHeaders = { Authorization: `Bearer ${opLogin.data.token}` };

    console.log('[TEST] Submitting request for temple without trustee (Temple 5)...');
    try {
      await axios.post(`${API_URL}/workflow/request`, {
        request_type: 'AARTI_UPDATE',
        temple_id: 5,
        payload_json: { test: 'fail' }
      }, { headers: opHeaders });
      console.log('❌ FAILED: Request was accepted even though no trustee is assigned!');
    } catch (err) {
      console.log(`✔ SUCCESS: Blocked as expected. Error: ${err.response.data.message}`);
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

testErrorCase();
