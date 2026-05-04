const axios = require('axios');

const API_URL = 'http://localhost:5000/api';
let token = '';

async function runTests() {
  console.log('--- SYSTEM HEALTH CHECK ---');
  
  try {
    // 1. Health Check
    const health = await axios.get(`${API_URL}/test`);
    console.log('✅ Backend Health:', health.data);

    // 2. Login
    console.log('\n--- AUTH TEST ---');
    const login = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123'
    });
    token = login.data.token;
    console.log('✅ Admin Login Successful');

    const headers = { Authorization: `Bearer ${token}` };

    // 3. Fetch Temples
    console.log('\n--- TEMPLE TEST ---');
    const temples = await axios.get(`${API_URL}/temples`);
    console.log('✅ Fetch Temples:', temples.data.length, 'found');
    const templeId = temples.data[0].id;

    // 4. Booking Test
    console.log('\n--- BOOKING TEST ---');
    try {
      const booking = await axios.post(`${API_URL}/bookings`, {
        temple_id: templeId,
        date: '2026-06-01',
        room_id: 1
      }, { headers });
      console.log('✅ Booking Success:', booking.data.id);
    } catch (err) {
      console.log('❌ Booking Failed:', err.response?.data || err.message);
    }

    // Duplicate Booking (should fail)
    try {
      await axios.post(`${API_URL}/bookings`, {
        temple_id: templeId,
        date: '2026-06-01',
        room_id: 1
      }, { headers });
      console.log('❌ Duplicate Booking should have failed but succeeded');
    } catch (err) {
      console.log('✅ Duplicate Booking Failed as expected:', err.response?.data?.error);
    }

    // 5. Donation Test
    console.log('\n--- DONATION TEST ---');
    const order = await axios.post(`${API_URL}/donations/create-order`, { amount: 500 }, { headers });
    console.log('✅ Order Created:', order.data.id);
    
    const donation = await axios.post(`${API_URL}/donations`, {
      temple_id: templeId,
      amount: 500,
      razorpay_order_id: order.data.id
    }, { headers });
    console.log('✅ Donation Success:', donation.data.id);

    // 6. Notification Test
    console.log('\n--- NOTIFICATION TEST ---');
    const notifications = await axios.get(`${API_URL}/notifications`, { headers });
    console.log('✅ Notifications count:', notifications.data.length);
    if (notifications.data.length > 0) {
      console.log('Latest Notification:', notifications.data[0].message);
    }

    console.log('\n--- ALL TESTS COMPLETED ---');
  } catch (err) {
    console.error('Test Suite Failed:', err.response?.data || err.message);
  }
}

runTests();
