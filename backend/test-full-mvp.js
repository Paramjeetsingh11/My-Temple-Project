const axios = require('axios');

const API_URL = 'http://localhost:5000/api';
let adminToken = '';
let userToken = '';

async function runFullTests() {
  console.log('=== TIRTHA KSHETRA FULL MVP TEST SUITE ===\n');

  try {
    // 1. Login as Admin
    console.log('[Auth] Logging in as Admin...');
    const adminLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123'
    });
    adminToken = adminLogin.data.token;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    console.log('✅ Admin Login OK\n');

    // 2. Temple Management
    console.log('[Temples] Testing Add Temple...');
    const newTemple = await axios.post(`${API_URL}/temples`, {
      name: 'Varanasi Kashi Vishwanath',
      location: 'Uttar Pradesh',
      description: 'The Golden Temple of Shiva.',
      image: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?q=80&w=600'
    }, { headers: adminHeaders });
    const templeId = newTemple.data.id;
    console.log(`✅ Created Temple: ${newTemple.data.name} (ID: ${templeId})`);

    console.log('[Temples] Testing Edit Temple...');
    await axios.put(`${API_URL}/temples/${templeId}`, {
      ...newTemple.data,
      description: 'The most sacred Shiva temple on the banks of Ganga.'
    }, { headers: adminHeaders });
    console.log('✅ Temple Updated OK');

    console.log('[Temples] Testing Search...');
    const searchRes = await axios.get(`${API_URL}/temples?q=Kashi`);
    console.log(`✅ Search result count: ${searchRes.data.length}`);
    if (searchRes.data.length > 0) console.log(`   Found: ${searchRes.data[0].name}`);
    console.log('');

    // 3. User Management
    console.log('[Users] Fetching users...');
    const usersRes = await axios.get(`${API_URL}/users`, { headers: adminHeaders });
    console.log(`✅ Users found: ${usersRes.data.length}`);
    
    console.log('[Users] Updating user role...');
    const targetUserId = usersRes.data.find(u => u.email === 'user@example.com').id;
    await axios.put(`${API_URL}/users/${targetUserId}`, {
      name: 'Regular User Updated',
      email: 'user@example.com',
      role: 'trustee',
      status: 'active'
    }, { headers: adminHeaders });
    console.log(`✅ User ${targetUserId} promoted to trustee\n`);

    // 4. Approval Flow
    console.log('[Approvals] Testing Approval System...');
    const approvals = await axios.get(`${API_URL}/approvals`, { headers: adminHeaders });
    console.log(`✅ Pending approvals: ${approvals.data.filter(a => a.status === 'pending').length}`);
    
    if (approvals.data.length > 0) {
        const appToApprove = approvals.data[0].id;
        await axios.post(`${API_URL}/approvals/${appToApprove}/approve`, {}, { headers: adminHeaders });
        console.log(`✅ Approval #${appToApprove} marked as approved`);
    }
    console.log('');

    // 5. User flow (Donation & Notification)
    console.log('[User Flow] Logging in as Regular User...');
    const userLogin = await axios.post(`${API_URL}/auth/login`, {
      email: 'user@example.com',
      password: 'user123'
    });
    userToken = userLogin.data.token;
    const userHeaders = { Authorization: `Bearer ${userToken}` };
    console.log('✅ User Login OK');

    console.log('[Donations] Creating donation...');
    await axios.post(`${API_URL}/donations`, {
        temple_id: templeId,
        amount: 1008,
        razorpay_order_id: 'order_test_999'
    }, { headers: userHeaders });
    console.log('✅ Donation recorded');

    console.log('[Notifications] Checking notifications...');
    const notifs = await axios.get(`${API_URL}/notifications`, { headers: userHeaders });
    console.log(`✅ User has ${notifs.data.length} notifications`);
    if (notifs.data.length > 0) {
        console.log(`   Latest: ${notifs.data[notifs.data.length-1].message}`);
    }

    console.log('\n=== ALL MVP FLOWS VERIFIED SUCCESSFULLY ===');
  } catch (err) {
    console.error('\n❌ Test Suite Failed!');
    if (err.response) {
      console.error(`   Error ${err.response.status}:`, err.response.data);
    } else {
      console.error(`   Error: ${err.message}`);
    }
    process.exit(1);
  }
}

runFullTests();
