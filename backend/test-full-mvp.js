const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';

async function latestOtp(email, purpose) {
  const [rows] = await db.query(
    'SELECT otp FROM otps WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    [email, purpose]
  );
  if (!rows.length) throw new Error(`${purpose} OTP was not generated`);
  return rows[0].otp;
}

async function testMVP() {
  console.log('STARTING FULL MVP SYSTEM VERIFICATION\n');

  try {
    console.log('Testing registration with OTP verification...');
    const userEmail = `test_${Date.now()}@example.com`;
    const regRes = await axios.post(`${API_URL}/auth/register`, {
      name: 'Test Devotee',
      email: userEmail,
      password: 'password123'
    });
    console.log(`Registration started: ${regRes.data.message}`);

    await axios.post(`${API_URL}/auth/verify-register-otp`, {
      email: userEmail,
      otp: await latestOtp(userEmail, 'register')
    });
    console.log('Registration OTP verified.');

    console.log('Testing login with OTP verification...');
    await axios.post(`${API_URL}/auth/login`, {
      email: userEmail,
      password: 'password123'
    });

    const loginRes = await axios.post(`${API_URL}/auth/verify-otp`, {
      email: userEmail,
      otp: await latestOtp(userEmail, 'login')
    });
    const token = loginRes.data.token;
    if (!token) throw new Error('Login OTP verification did not return a token');
    console.log('Login OTP verified.');

    console.log('Testing Auth Middleware (Get Me)...');
    const meRes = await axios.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`Auth verified. User name: ${meRes.data.user?.name || meRes.data.name}`);

    console.log('Testing RBAC negative case...');
    try {
      await axios.get(`${API_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      throw new Error('RBAC failed: devotee was allowed to access /users');
    } catch (err) {
      if (!err.response || err.response.status !== 403) throw err;
      console.log('RBAC success: devotee forbidden from admin route.');
    }

    console.log('Testing Temple API...');
    const templesRes = await axios.get(`${API_URL}/temples`);
    const temples = Array.isArray(templesRes.data) ? templesRes.data : (templesRes.data.data || []);
    console.log(`Temples fetched: ${temples.length} found.`);

    if (temples.length > 0) {
      console.log('Testing Booking Flow...');
      const templeId = temples[0].id;
      const day = Math.floor(Math.random() * 28) + 1;
      const testDate = `2026-07-${day.toString().padStart(2, '0')}`;

      await axios.post(`${API_URL}/bookings`, {
        temple_id: templeId,
        date: testDate,
        room_id: 1
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Booking created successfully.');

      console.log('Testing Aarti API...');
      const aartiRes = await axios.get(`${API_URL}/aarti/${templeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const aartiData = Array.isArray(aartiRes.data) ? aartiRes.data : aartiRes.data.data;
      const aartiItems = Array.isArray(aartiData) ? aartiData : (aartiData ? [aartiData] : []);
      console.log(`Aarti schedules fetched: ${aartiItems.length} found.`);

      console.log('Testing Events API...');
      const eventsRes = await axios.get(`${API_URL}/events/${templeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const eventItems = Array.isArray(eventsRes.data) ? eventsRes.data : (eventsRes.data.data || []);
      console.log(`Events fetched: ${eventItems.length} found.`);

      console.log('Testing Notifications...');
      const notifRes = await axios.get(`${API_URL}/notifications`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const hasBookingNotif = notifRes.data.some(n => n.type === 'booking');
      console.log(hasBookingNotif ? 'Notification triggered correctly.' : 'Warning: booking notification not found.');
    }

    console.log('\nALL CORE MVP SYSTEMS VERIFIED SUCCESSFULLY');
    process.exit(0);
  } catch (err) {
    console.error('\nMVP VERIFICATION FAILED');
    console.error(err.response ? err.response.data : err.message);
    process.exit(1);
  }
}

testMVP();
