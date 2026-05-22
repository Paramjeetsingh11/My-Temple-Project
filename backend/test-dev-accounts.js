const axios = require('axios');
const { db } = require('./config/db');

(async () => {
  try {
    const users = [
      { email: 'admin@example.com', password: 'admin123', expectedRedirect: '/super-admin/dashboard' },
      { email: 'trustee@example.com', password: 'trustee123', expectedRedirect: '/trustee/dashboard' },
      { email: 'operator@example.com', password: 'operator123', expectedRedirect: '/operator/dashboard' }
    ];
    for (const u of users) {
      console.log('Testing', u.email);
      const login = await axios.post('http://localhost:5000/api/auth/login', { email: u.email, password: u.password });
      console.log(login.data.message);
      const [otpRecords] = await db.query('SELECT otp FROM otps WHERE email = ? AND purpose = "login"', [u.email]);
      const otp = otpRecords[0].otp;
      const verify = await axios.post('http://localhost:5000/api/auth/verify-otp', { email: u.email, otp });
      console.log('Redirect:', verify.data.redirectTo);
      if (verify.data.redirectTo !== u.expectedRedirect) throw new Error('Wrong redirect for ' + u.email);
      console.log('✅ Success for', u.email);
    }
    process.exit(0);
  } catch (err) {
    console.error(err.response ? err.response.data : err.message);
    process.exit(1);
  }
})();
