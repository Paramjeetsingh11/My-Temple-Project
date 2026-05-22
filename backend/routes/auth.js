const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

const passport = require('passport');
require('../config/passport'); // Load config

router.post('/register', authController.register);
router.post('/verify-register-otp', authController.verifyRegisterOtp);
router.post('/login', authController.login);
router.post('/verify-otp', authController.verifyOtp);
router.post('/verify-login-otp', authController.verifyLoginOtp);
router.post('/resend-otp', authController.resendOtp);
router.post('/google/mobile', authController.googleMobileLogin);
router.get('/google/mobile/config', authController.googleMobileConfig);

// Google OAuth Routes
router.get('/google', (req, res, next) => {
  const { platform } = req.query;
  const isMobilePlatform =
    platform === 'mobile' ||
    platform === 'android' ||
    platform === 'ios' ||
    platform === 'expo' ||
    (typeof platform === 'string' && /^(exp|tirthakshetra):\/\//.test(platform));

  if (isMobilePlatform) {
    return res.status(400).json({
      error: 'Mobile Google login must use Expo AuthSession and /api/auth/google/mobile'
    });
  }

  const callbackURL = process.env.GOOGLE_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
  
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    prompt: 'select_account',
    state: platform || 'web',
    callbackURL
  })(req, res, next);
});

router.get('/google/callback', 
  (req, res, next) => {
    const callbackURL = process.env.GOOGLE_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
    passport.authenticate('google', { failureRedirect: '/login', session: false, callbackURL })(req, res, next);
  },
  authController.googleCallback
);

// Forgot Password Routes
router.post('/forgot-password/send-otp', authController.forgotPasswordSendOtp);
router.post('/forgot-password/verify-otp', authController.forgotPasswordVerifyOtp);
router.post('/forgot-password/reset', authController.forgotPasswordReset);

router.get('/me', authMiddleware, authController.getMe);




module.exports = router;
