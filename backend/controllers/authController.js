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
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000); // 5 mins
    
    if (existing.length > 0) {
      // Retry registration for unverified user
      await db.query(
        'UPDATE users SET name = ?, password = ?, otp = ?, otp_expiry = ? WHERE email = ?',
        [name, hashedPassword, otp, otpExpiry, email]
      );
    } else {
      // New unverified record
      await db.query(
        'INSERT INTO users (name, email, password, role, is_verified, otp, otp_expiry) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name, email, hashedPassword, 'user', false, otp, otpExpiry]
      );
    }
    
    await sendOTP(email, otp);
    res.json({ message: 'OTP sent successfully' });
  } catch (err) {
    next(err);
  }
};

// 2. VERIFY REGISTER OTP
exports.verifyRegisterOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const [users] = await db.query(
      'SELECT * FROM users WHERE email = ? AND otp = ? AND otp_expiry > NOW()',
      [email, otp]
    );
    
    if (users.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    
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
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);
    
    await db.query('UPDATE users SET otp = ?, otp_expiry = ? WHERE id = ?', [otp, otpExpiry, user.id]);
    await sendOTP(email, otp);
    
    res.json({ message: 'OTP sent' });
  } catch (err) {
    next(err);
  }
};

// 4. VERIFY LOGIN OTP: Final Step to get JWT
exports.verifyLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    
    const [users] = await db.query(
      'SELECT * FROM users WHERE email = ? AND otp = ? AND otp_expiry > NOW()',
      [email, otp]
    );
    
    if (users.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    
    const user = users[0];
    // Clear OTP immediately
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

// 5. GOOGLE LOGIN CALLBACK (Issuing JWT after Passport Success)
exports.googleCallback = async (req, res) => {
    // Passport handles the user creation/finding
    const user = req.user;
    
    const token = jwt.sign(
      { id: user.id, role: user.role }, 
      process.env.JWT_SECRET || 'super_secret_jwt_key_123', 
      { expiresIn: '7d' }
    );
    
    // Redirect to frontend with token
    res.redirect(`${process.env.FRONTEND_URL}/login?token=${token}&user=${encodeURIComponent(JSON.stringify(user))}`);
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
    const { email } = req.body;
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);
    
    const [result] = await db.query('UPDATE users SET otp = ?, otp_expiry = ? WHERE email = ?', [otp, otpExpiry, email]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });
    
    await sendOTP(email, otp);
    res.json({ message: 'OTP resent' });
  } catch (err) {
    next(err);
  }
};
