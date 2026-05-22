require('dotenv').config();
const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';
const testUser = {
  name: 'Unified Test User',
  email: `unified_${Date.now()}@example.com`,
  password: 'password123'
};

async function runTests() {
  try {
    console.log('🚀 STARTING UNIFIED AUTH SYSTEM TESTS\n');

    // 1. REGISTER
    console.log('📝 Testing Unified Registration (Step 1)...');
    const regRes = await axios.post(`${API_URL}/auth/register`, testUser);
    console.log(`✅ Registration Step 1: ${regRes.data.message}`);

    // 2. FETCH REGISTER OTP (from otps table)
    console.log('🔍 Fetching Register OTP from DB...');
    const [otpRecords] = await db.query('SELECT otp FROM otps WHERE email = ? AND purpose = "register"', [testUser.email]);
    const regOtp = otpRecords[0].otp;
    console.log(`✅ Found Register OTP: ${regOtp}`);

    // 3. VERIFY REGISTER OTP
    console.log('🛡️ Testing Unified Register Verification (Step 2)...');
    const verifyRegRes = await axios.post(`${API_URL}/auth/verify-register-otp`, {
      email: testUser.email,
      otp: regOtp
    });
    console.log(`✅ Registration Step 2: ${verifyRegRes.data.message}`);

    // 4. LOGIN STEP 1
    console.log('🔑 Testing Unified Login (Password -> Development OTP)...');
    const loginStep1Res = await axios.post(`${API_URL}/auth/login`, {
      email: testUser.email,
      password: testUser.password
    });
    console.log(`✅ Login Step 1: ${loginStep1Res.data.message}`);

    // 5. FETCH LOGIN OTP
    console.log('🔍 Fetching Login OTP from DB...');
    const [otpRecords2] = await db.query('SELECT otp FROM otps WHERE email = ? AND purpose = "login"', [testUser.email]);
    const loginOtp = otpRecords2[0].otp;
    console.log(`✅ Found Login OTP: ${loginOtp}`);

    // 6. VERIFY LOGIN OTP
    console.log('🛡️ Testing Unified OTP Verification...');
    const loginStep2ResCorrect = await axios.post(`${API_URL}/auth/verify-otp`, {
      email: testUser.email,
      otp: loginOtp
    });

    console.log(`✅ Login Step 2 Success. User: ${loginStep2ResCorrect.data.user.name}`);
    console.log(`✅ Role Redirect: ${loginStep2ResCorrect.data.redirectTo}`);
    const token = loginStep2ResCorrect.data.token;

    // 7. PROTECTED ROUTE
    console.log('🔓 Testing Protected Route (/me)...');
    const meRes = await axios.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`✅ Auth verified. User role: ${meRes.data.user?.role || meRes.data.role}`);

    // 8. RESEND OTP
    console.log('🔄 Testing Resend OTP...');
    const resendRes = await axios.post(`${API_URL}/auth/resend-otp`, {
      email: testUser.email,
      purpose: 'login'
    });
    console.log(`✅ Resend OTP Success: ${resendRes.data.message}`);

    console.log('\n✨ ALL UNIFIED AUTH TESTS PASSED SUCCESSFULLY');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ AUTH TEST FAILED');
    if (err.response) {
      console.error('Response Data:', JSON.stringify(err.response.data, null, 2));
      console.error('Response Status:', err.response.status);
    } else {
      console.error('Error Message:', err.message);
    }
    process.exit(1);
  }

}

runTests();
