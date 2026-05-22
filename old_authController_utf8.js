// controllers/authController.js
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const { db } = require('../config/db');
const { sendOTP, sendPasswordResetOTP } = require('../utils/emailService');

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
const STAFF_ROLES = new Set(['admin', 'trustee', 'operator']);
const googleClient = new OAuth2Client();

const getRoleRedirectPath = (role) => {
  switch (role) {
    case 'admin':
      return '/super-admin/dashboard';
    case 'trustee':
      return '/trustee/dashboard';
    case 'operator':
      return '/operator/dashboard';
    default:
      return '/app/home';
  }
};

const appendAuthParams = (baseUrl, token, userData) => {
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}token=${token}&user=${userData}`;
};

const normalizeSuccessRedirect = (target) => {
  if (!target || target === 'web') {
    return `${process.env.FRONTEND_URL || 'http://localhost:8081'}/auth/success`;
  }

  if (target === 'mobile' || target === 'android' || target === 'ios' || target === 'expo') {
    return 'tirthakshetra://auth/success';
  }

  if (/^(tirthakshetra|exp):\/\//.test(target)) {
    return target;
  }

  if (/^https?:\/\//.test(target)) {
    const cleanTarget = target.endsWith('/') ? target.slice(0, -1) : target;
    return cleanTarget.includes('/auth/success') ? cleanTarget : `${cleanTarget}/auth/success`;
  }

  return 'tirthakshetra://auth/success';
};

const normalizeFailureRedirect = (target) => {
  const successUrl = normalizeSuccessRedirect(target);

  if (successUrl.startsWith('tirthakshetra://')) {
    return 'tirthakshetra://login';
  }

  if (successUrl.includes('/auth/success')) {
    return successUrl.replace('/auth/success', '/login');
  }

  return 'tirthakshetra://login';
};

const createToken = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  process.env.JWT_SECRET || 'super_secret_jwt_key_123',
  { expiresIn: '7d' }
);

const toAuthUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  profile_image: user.profile_image,
  redirectPath: getRoleRedirectPath(user.role)
});

const getAllowedGoogleAudiences = () => [
  process.env.GOOGLE_WEB_CLIENT_ID,
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  process.env.GOOGLE_ANDROID_CLIENT_ID,
  process.env.GOOGLE_IOS_CLIENT_ID,
  process.env.GOOGLE_CLIENT_ID
].filter(Boolean);

const getMobileGoogleClientId = () =>
  process.env.GOOGLE_MOBILE_CLIENT_ID ||
  process.env.GOOGLE_WEB_CLIENT_ID ||
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  process.env.GOOGLE_CLIENT_ID;

const findOrCreateGoogleUser = async ({ googleId, email, name, profileImage }) => {
  let [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);

  if (users.length === 0) {
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role, is_verified, google_id, profile_image) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, `google_${googleId}`, 'user', true, googleId, profileImage]
    );
    const [newUser] = await db.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    return newUser[0];
  }

  await db.query(
    'UPDATE users SET google_id = ?, is_verified = true, profile_image = ? WHERE email = ?',
    [googleId, profileImage, email]
  );

  return { ...users[0], google_id: googleId, is_verified: true, profile_image: profileImage };
};

const verifyGoogleIdToken = async (idToken) => {
  const allowedAudiences = getAllowedGoogleAudiences();
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: allowedAudiences.length > 0 ? allowedAudiences : undefined
  });

  return ticket.getPayload();
};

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
    
    // STAFF BYPASS: Allow direct login for Admin Panel
    const { isAdmin } = req.body;
    if (isAdmin && STAFF_ROLES.has(user.role)) {
      const token = createToken(user);
      return res.json({ 
        token, 
        user: toAuthUser(user),
        redirectPath: getRoleRedirectPath(user.role),
        message: 'Admin login successful'
      });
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
    
    const token = createToken(user);
    
    res.json({ token, user: toAuthUser(user), redirectPath: getRoleRedirectPath(user.role) });
  } catch (err) {
    next(err);
  }
};

// 5. GOOGLE LOGIN CALLBACK
exports.googleCallback = async (req, res) => {
    try {
        const user = req.user;
        const platform = req.query.state || 'web';
        
        const token = createToken(user);
        
        const userData = encodeURIComponent(JSON.stringify(toAuthUser(user)));

        const adminUrl = process.env.ADMIN_FRONTEND_URL || process.env.ADMIN_PANEL_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
        let redirectUrl;

        // Role-based routing
        if (STAFF_ROLES.has(user.role)) {
            // Staff ALWAYS goes to the Admin Panel
            const staffBaseUrl = /^https?:\/\//.test(platform)
                ? normalizeSuccessRedirect(platform)
                : `${adminUrl.replace(/\/$/, '')}/auth/success`;
            redirectUrl = appendAuthParams(staffBaseUrl, token, userData);
        } else {
            // Normal users ALWAYS go to the User App
            redirectUrl = appendAuthParams(normalizeSuccessRedirect(platform), token, userData);
        }
        
        res.redirect(redirectUrl);
    } catch (err) {
        console.error('Google Callback Error:', err);
        const platform = req.query.state || 'web';
        const baseUrl = normalizeFailureRedirect(platform);
        
        const separator = baseUrl.includes('?') ? '&' : '?';
        res.redirect(`${baseUrl}${separator}error=google_failed`);
    }
};

exports.googleMobileLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({ success: false, error: 'Google id token is required' });
    }

    let payload;
    try {
      payload = await verifyGoogleIdToken(idToken);
    } catch (error) {
      console.error('Google token verification failed:', error.message);
      return res.status(401).json({ success: false, error: 'Invalid Google identity token' });
    }

    if (!payload.email || payload.email_verified !== true) {
      return res.status(401).json({ success: false, error: 'Google email is not verified' });
    }

    const user = await findOrCreateGoogleUser({
      googleId: payload.sub,
      email: payload.email,
      name: payload.name || payload.email.split('@')[0],
      profileImage: payload.picture || null
    });

    if (STAFF_ROLES.has(user.role)) {
      return res.status(403).json({ success: false, error: 'Please use the admin panel to sign in with this account' });
    }

    const token = createToken(user);
    res.json({ success: true, token, user: toAuthUser(user) });
  } catch (err) {
    console.error('Google Mobile Login Error:', err.response?.data || err);
    next(err);
  }
};

exports.googleMobileConfig = async (req, res) => {
  const clientId = getMobileGoogleClientId();
  const expoProxyUrl = process.env.EXPO_AUTH_PROXY_URL || process.env.GOOGLE_EXPO_PROXY_URL || null;

  if (!clientId) {
    return res.status(503).json({ error: 'Google mobile OAuth client is not configured' });
  }

  res.json({
    clientId,
    expoProxyUrl,
    requiredRedirectUri: expoProxyUrl || 'https://auth.expo.io/@tirthakshetra/mobile',
    scopes: ['openid', 'profile', 'email']
  });
};

exports.getMe = async (req, res, next) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role, is_verified FROM users WHERE id = ?', [req.user.id]);
    if (users.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ ...users[0], redirectPath: getRoleRedirectPath(users[0].role) });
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

// =============================================
// FORGOT PASSWORD: Send OTP
// =============================================
exports.forgotPasswordSendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Check if user exists
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      // Don't reveal whether email exists - return generic success
      return res.json({ success: true, message: 'If this email exists, an OTP has been sent.' });
    }

    const user = users[0];

    // Don't allow reset for Google-only accounts (no real password)
    if (user.password && user.password.startsWith('google_') && !user.google_id) {
      return res.status(400).json({ error: 'This account uses Google login. Please sign in with Google.' });
    }

    // Generate 6-digit OTP
    const otp = generateOTP();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Save hashed OTP to users table
    await db.query(
      'UPDATE users SET reset_password_otp = ?, reset_password_otp_expiry = ?, reset_password_verified = FALSE WHERE id = ?',
      [otpHash, expiresAt, user.id]
    );

    // Also save to otps table for consistency
    await db.query('DELETE FROM otps WHERE email = ? AND purpose = "reset_password"', [email]);
    await db.query(
      'INSERT INTO otps (email, otp, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otpHash, 'reset_password', expiresAt]
    );

    // Send email with PLAIN OTP (not hashed)
    await sendPasswordResetOTP(email, otp);

    res.json({ success: true, message: 'OTP sent successfully to your email.' });
  } catch (err) {
    next(err);
  }
};

// =============================================
// FORGOT PASSWORD: Verify OTP ONLY
// =============================================
exports.forgotPasswordVerifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    // Find user
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];

    // Check if reset OTP exists
    if (!user.reset_password_otp) {
      return res.status(400).json({ error: 'No password reset was requested.' });
    }

    // Check OTP expiry
    if (!user.reset_password_otp_expiry || new Date(user.reset_password_otp_expiry) < new Date()) {
      return res.status(400).json({ error: 'OTP has expired.' });
    }

    // Verify OTP
    const isOtpValid = await bcrypt.compare(otp, user.reset_password_otp);
    if (!isOtpValid) {
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    // Mark as verified but DON'T reset password yet
    await db.query('UPDATE users SET reset_password_verified = TRUE WHERE id = ?', [user.id]);

    res.json({ success: true, message: 'OTP verified successfully.' });
  } catch (err) {
    next(err);
  }
};

// =============================================
// FORGOT PASSWORD: Reset Password
// =============================================
exports.forgotPasswordReset = async (req, res, next) => {
  try {
    const { email, otp, password, confirmPassword } = req.body;

    // Validate inputs
    if (!email || !otp || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    // Find user
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];

    // Check if reset OTP exists
    if (!user.reset_password_otp) {
      return res.status(400).json({ error: 'No password reset was requested. Please request a new OTP.' });
    }

    // Check OTP expiry
    if (!user.reset_password_otp_expiry || new Date(user.reset_password_otp_expiry) < new Date()) {
      // Clear expired OTP
      await db.query('UPDATE users SET reset_password_otp = NULL, reset_password_otp_expiry = NULL WHERE id = ?', [user.id]);
      await db.query('DELETE FROM otps WHERE email = ? AND purpose = "reset_password"', [email]);
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    // Verify OTP (compare plain input against hashed stored value)
    const isOtpValid = await bcrypt.compare(otp, user.reset_password_otp);
    if (!isOtpValid) {
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    // Ensure OTP was verified through the separate step
    if (!user.reset_password_verified) {
      return res.status(403).json({ error: 'Please verify your OTP first.' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update password and clear reset OTP + verification flag (single-use)
    await db.query(
      'UPDATE users SET password = ?, reset_password_otp = NULL, reset_password_otp_expiry = NULL, reset_password_verified = FALSE WHERE id = ?',
      [hashedPassword, user.id]
    );

    // Clean up otps table
    await db.query('DELETE FROM otps WHERE email = ? AND purpose = "reset_password"', [email]);

    res.json({ success: true, message: 'Password reset successful. You can now login with your new password.' });
  } catch (err) {
    next(err);
  }
};

