const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

const passport = require('passport');
require('../config/passport'); // Load config

router.post('/register', authController.register);
router.post('/verify-register-otp', authController.verifyRegisterOtp);
router.post('/login', authController.login);
router.post('/verify-login-otp', authController.verifyLoginOtp);
router.post('/resend-otp', authController.resendOtp);

// Google OAuth Routes
router.get('/google', (req, res, next) => {
  const { platform } = req.query;
  
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    prompt: 'select_account',
    state: platform || 'web'
  })(req, res, next);
});

router.get('/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login', session: false }),
  authController.googleCallback
);

router.get('/me', authMiddleware, authController.getMe);




module.exports = router;
