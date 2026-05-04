const axios = require('axios');
const API_URL = 'http://localhost:5000/api';

async function checkApi() {
  try {
    console.log('Logging in as admin...');
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123'
    });
    const token = loginRes.data.token;
    console.log('Token received.');

    const endpoints = ['/temples', '/bookings', '/donations', '/users', '/approvals'];
    for (const ep of endpoints) {
      try {
        const res = await axios.get(`${API_URL}${ep}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ ${ep}: ${res.data.length} items`);
      } catch (err) {
        console.log(`❌ ${ep}: ${err.response ? err.response.status : err.message}`);
      }
    }
  } catch (err) {
    console.error('Login failed:', err.message);
  }
}
checkApi();
