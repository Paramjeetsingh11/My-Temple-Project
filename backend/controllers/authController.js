// controllers/authController.js
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { db } = require('../config/db');
const { sendOTP } = require('../utils/emailService');

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// 1. REGISTER: Create unverified user & Send OTP
exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    
    // Check duplicate
    const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (existing.length > 0 && existing[0].is_verified) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 mins
    
    if (existing.length > 0) {
      // Retry registration for unverified user
      await db.query(
        'UPDATE users SET name = ?, password = ?, otp = ?, otp_expiry = ? WHERE email = ?',
        [name, hashedPassword, otp, expiresAt, email]
      );
    } else {
      // New unverified record
      await db.query(
        'INSERT INTO users (name, email, password, role, is_verified, otp, otp_expiry) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name, email, hashedPassword, 'user', false, otp, expiresAt]
      );
    }

    // Also store in otps table
    await db.query('DELETE FROM otps WHERE email = ? AND purpose = "register"', [email]);
    await db.query(
      'INSERT INTO otps (email, otp, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otp, 'register', expiresAt]
    );
    
    await sendOTP(email, otp, 'register');
    res.json({ message: 'Registration successful. Please verify your email.' });
  } catch (err) {
    next(err);
  }
};

// 2. VERIFY REGISTER OTP
exports.verifyRegisterOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    
    // Check otps table
    const [otpRecords] = await db.query(
      'SELECT * FROM otps WHERE email = ? AND otp = ? AND purpose = "register" AND expires_at > NOW() AND verified = FALSE',
      [email, otp]
    );
    
    if (otpRecords.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    
    // Mark OTP as verified
    await db.query('UPDATE otps SET verified = TRUE WHERE id = ?', [otpRecords[0].id]);
    
    // Update user
    await db.query('UPDATE users SET is_verified = TRUE, otp = NULL, otp_expiry = NULL WHERE email = ?', [email]);
    
    res.json({ message: 'Email verified successfully. You can now login.' });
  } catch (err) {
    next(err);
  }
};

// 3. LOGIN: Validate Credentials -> Send OTP (Step 1)
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    const user = users[0];
    
    // STRICT BLOCK: Unverified users cannot login
    if (!user.is_verified) {
      return res.status(403).json({ error: 'Please verify your email first', unverified: true });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    
    // Update users table
    await db.query('UPDATE users SET otp = ?, otp_expiry = ? WHERE id = ?', [otp, expiresAt, user.id]);
    
    // Update otps table
    await db.query('DELETE FROM otps WHERE email = ? AND purpose = "login"', [email]);
    await db.query(
      'INSERT INTO otps (email, otp, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otp, 'login', expiresAt]
    );
    
    await sendOTP(email, otp, 'login');
    
    res.json({ message: 'Verification code sent to your email.' });
  } catch (err) {
    next(err);
  }
};

// 4. VERIFY LOGIN OTP: Final Step to get JWT
exports.verifyLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    
    // Check otps table
    const [otpRecords] = await db.query(
      'SELECT * FROM otps WHERE email = ? AND otp = ? AND purpose = "login" AND expires_at > NOW() AND verified = FALSE',
      [email, otp]
    );
    
    if (otpRecords.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(404).json({ error: 'User not found' });
    const user = users[0];

    // Mark OTP as verified and delete old ones
    await db.query('UPDATE otps SET verified = TRUE WHERE id = ?', [otpRecords[0].id]);
    await db.query('DELETE FROM otps WHERE email = ? AND expires_at < NOW()', [email]);
    
    // Clear OTP from users table immediately
    await db.query('UPDATE users SET otp = NULL, otp_expiry = NULL WHERE id = ?', [user.id]);
    
    const token = jwt.sign(
      { id: user.id, role: user.role }, 
      process.env.JWT_SECRET || 'super_secret_jwt_key_123', 
      { expiresIn: '7d' }
    );
    
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

// 5. GOOGLE LOGIN CALLBACK
exports.googleCallback = async (req, res) => {
    try {
        const user = req.user;
        const platform = req.query.state || 'web';
        
        const token = jwt.sign(
          { id: user.id, role: user.role }, 
          process.env.JWT_SECRET || 'super_secret_jwt_key_123', 
          { expiresIn: '7d' }
        );
        
        const userData = encodeURIComponent(JSON.stringify({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            profile_image: user.profile_image
        }));

        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8081';
        let redirectUrl;

        // If the platform looks like an Expo or custom URL scheme, use it as the base redirect
        if (platform.includes('://')) {
            const separator = platform.includes('?') ? '&' : '?';
            redirectUrl = `${platform}${separator}token=${token}&user=${userData}`;
        } else if (platform === 'mobile' || platform === 'android' || platform === 'ios') {
            // Fallback for simple 'mobile' state
            redirectUrl = `tirthakshetra://auth/success?token=${token}&user=${userData}`;
        } else {
            // Default to web
            redirectUrl = `${frontendUrl}/auth/success?token=${token}&user=${userData}`;
        }
        
        res.redirect(redirectUrl);
    } catch (err) {
        console.error('Google Callback Error:', err);
        const platform = req.query.state || 'web';
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8081';
        let baseUrl;
        
        if (platform.includes('://')) {
            baseUrl = platform;
        } else if (platform === 'mobile' || platform === 'android' || platform === 'ios') {
            baseUrl = 'tirthakshetra://login';
        } else {
            baseUrl = `${frontendUrl}/login`;
        }
        
        const separator = baseUrl.includes('?') ? '&' : '?';
        res.redirect(`${baseUrl}${separator}error=google_failed`);
    }
};

exports.getMe = async (req, res, next) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role, is_verified FROM users WHERE id = ?', [req.user.id]);
    if (users.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(users[0]);
  } catch (err) {
    next(err);
  }
};

exports.resendOtp = async (req, res, next) => {
  try {
    const { email, purpose } = req.body; // purpose: 'register' or 'login'
    if (!email || !purpose) return res.status(400).json({ error: 'Email and purpose are required' });

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(404).json({ error: 'User not found' });
    
    // Update users table
    await db.query('UPDATE users SET otp = ?, otp_expiry = ? WHERE email = ?', [otp, expiresAt, email]);
    
    // Update otps table
    await db.query('DELETE FROM otps WHERE email = ? AND purpose = ?', [email, purpose]);
    await db.query(
      'INSERT INTO otps (email, otp, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otp, purpose, expiresAt]
    );
    
    await sendOTP(email, otp, purpose);
    res.json({ message: 'A new OTP has been sent to your email.' });
  } catch (err) {
    next(err);
  }
};
