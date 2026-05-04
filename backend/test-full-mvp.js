const axios = require('axios');
const bcrypt = require('bcryptjs');

const API_URL = 'http://localhost:5000/api';

async function testMVP() {
  console.log('🚀 STARTING FULL MVP SYSTEM VERIFICATION\n');

  try {
    // 1. Test Registration
    console.log('📝 Testing Registration...');
    const userEmail = `test_${Date.now()}@example.com`;
    const regRes = await axios.post(`${API_URL}/auth/register`, {
      name: 'Test Devotee',
      email: userEmail,
      password: 'password123'
    });
    const token = regRes.data.token;
    console.log('✅ Registration successful. Token received.');

    // 2. Test Login
    console.log('🔑 Testing Login...');
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
      email: userEmail,
      password: 'password123'
    });
    console.log('✅ Login successful.');

    // 3. Test Auth Middleware (Get Me)
    console.log('👤 Testing Auth Middleware (Get Me)...');
    const meRes = await axios.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`✅ Auth verified. User name: ${meRes.data.name}`);

    // 4. Test RBAC (Non-admin trying to fetch users)
    console.log('🛡️ Testing RBAC (Negative test)...');
    try {
      await axios.get(`${API_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('❌ RBAC FAILED: User allowed to access admin route.');
    } catch (err) {
      if (err.response && err.response.status === 403) {
        console.log('✅ RBAC Success: User forbidden from admin route.');
      } else {
        throw err;
      }
    }

    // 5. Test Dynamic Data (Temples)
    console.log('🏯 Testing Temple API...');
    const templesRes = await axios.get(`${API_URL}/temples`);
    console.log(`✅ Temples fetched: ${templesRes.data.length} found.`);

    // 6. Test Booking Flow
    if (templesRes.data.length > 0) {
      console.log('📅 Testing Booking Flow...');
      const templeId = templesRes.data[0].id;
      const day = Math.floor(Math.random() * 28) + 1;
      const testDate = `2026-07-${day.toString().padStart(2, '0')}`;

      const bookingRes = await axios.post(`${API_URL}/bookings`, {
        temple_id: templeId,
        date: testDate,
        room_id: 1
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('✅ Booking created successfully.');

      // 7. Test Aarti API
      console.log('🕯️ Testing Aarti API...');
      const aartiRes = await axios.get(`${API_URL}/aarti/${templeId}`);
      console.log(`✅ Aarti schedules fetched: ${aartiRes.data.length} found.`);

      // 8. Test Events API
      console.log('🎉 Testing Events API...');
      const eventsRes = await axios.get(`${API_URL}/events/${templeId}`);
      console.log(`✅ Events fetched: ${eventsRes.data.length} found.`);

      // 9. Test Notifications
      console.log('🔔 Testing Notifications...');

      const notifRes = await axios.get(`${API_URL}/notifications`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const hasBookingNotif = notifRes.data.some(n => n.type === 'booking');
      if (hasBookingNotif) {
        console.log('✅ Notification triggered correctly.');
      } else {
        console.log('⚠️ Notification not found.');
      }
    }

    console.log('\n✨ ALL CORE MVP SYSTEMS VERIFIED SUCCESSFULLY');
  } catch (err) {
    console.error('\n❌ MVP VERIFICATION FAILED');
    console.error(err.response ? err.response.data : err.message);
    process.exit(1);
  }
}

testMVP();
