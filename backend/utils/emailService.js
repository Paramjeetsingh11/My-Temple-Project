const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const nodemailer = require('nodemailer');

const DEFAULT_TIMEOUT = 20000;
const RETRYABLE_CODES = new Set(['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'ECONNRESET']);

let transporter;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isDevelopment = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
const isEmailConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const DEV_ACCOUNTS = new Set(['admin@example.com', 'trustee@example.com', 'operator@example.com']);

const isDevAccount = (email) => {
  if (!email) return false;
  const emailLower = email.toLowerCase();
  return DEV_ACCOUNTS.has(emailLower) || emailLower.endsWith('@example.com');
};

const logAuthDiagnostic = (stage, message) => {
  if (isDevelopment()) {
    console.log(`[${stage}] ${message}`);
  }
};

// Dev/test accounts must never send real email. Real addresses keep the SMTP path
// when credentials exist, even while the backend runs with NODE_ENV=development.
const shouldUseDevMode = (email) => isDevAccount(email) || !isEmailConfigured();

const getTransporter = () => {
  if (transporter) return transporter;

  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure,
    requireTLS: !secure,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    connectionTimeout: Number(process.env.SMTP_CONNECTION_TIMEOUT || DEFAULT_TIMEOUT),
    greetingTimeout: Number(process.env.SMTP_GREETING_TIMEOUT || DEFAULT_TIMEOUT),
    socketTimeout: Number(process.env.SMTP_SOCKET_TIMEOUT || DEFAULT_TIMEOUT),
    tls: {
      minVersion: 'TLSv1.2',
      servername: process.env.SMTP_HOST || 'smtp.gmail.com',
      rejectUnauthorized: process.env.SMTP_REJECT_UNAUTHORIZED !== 'false'
    }
  });

  return transporter;
};

const getTemplate = (otp, purpose) => {
  const isLogin = purpose === 'login';
  const title = isLogin ? 'Login Verification' : 'Welcome to Tirtha Kshetra';
  const actionText = isLogin ? 'log in to' : 'complete your registration on';
  
  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; background-color: #f9f9f9;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #FF7A00 0%, #FF9E44 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px; letter-spacing: 1px;">Tirtha Kshetra</h1>
        </div>
        <div style="padding: 40px; text-align: center;">
          <h2 style="color: #333; margin-bottom: 10px;">${title}</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.5;">
            Please use the following 6-digit code to ${actionText} our platform.
          </p>
          <div style="margin: 30px 0; font-size: 42px; font-weight: bold; color: #FF7A00; background: #FFF7ED; padding: 20px; border-radius: 12px; letter-spacing: 10px; border: 2px dashed #FFD6AD;">
            ${otp}
          </div>
          <p style="color: #999; font-size: 14px; margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
            This code is valid for <strong>5 minutes</strong>.<br>
            If you did not request this, please ignore this email.
          </p>
        </div>
        <div style="background: #f1f1f1; padding: 20px; text-align: center; color: #999; font-size: 12px;">
          &copy; 2026 Tirtha Kshetra Digital Platform. All rights reserved.
        </div>
      </div>
    </div>
  `;
};

const sendMailWithRetry = async (message, attempts = Number(process.env.SMTP_RETRY_ATTEMPTS || 3)) => {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await getTransporter().sendMail(message);
    } catch (error) {
      lastError = error;
      const retryable = RETRYABLE_CODES.has(error.code);

      if (!retryable || attempt === attempts) break;

      transporter = null;
      await sleep(500 * attempt);
    }
  }

  throw lastError;
};

async function verifyEmailService() {
  if (isDevelopment()) {
    console.log('[EMAIL SERVICE] Running in DEVELOPMENT mode — OTPs will be logged to terminal, not sent via email.');
    return false;
  }

  if (!isEmailConfigured()) {
    console.warn('[EMAIL SERVICE] Email credentials not configured. OTPs will be logged to terminal.');
    return false;
  }

  try {
    await getTransporter().verify();
    console.log('[EMAIL SERVICE] Ready — SMTP connection verified.');
    return true;
  } catch (error) {
    console.error('[EMAIL SERVICE] SMTP verification failed:', error.code || error.message);
    console.warn('[EMAIL SERVICE] Falling back to terminal OTP logging.');
    transporter = null;
    return false;
  }
}

async function sendOTP(email, otp, purpose = 'register') {
  logAuthDiagnostic('AUTH', `sendOTP invoked for ${email} | purpose=${purpose} | devMode=${shouldUseDevMode(email)} | devAccount=${isDevAccount(email)} | emailConfigured=${isEmailConfigured()}`);

  if (shouldUseDevMode(email)) {
    console.log(`[DEV OTP] ${email} = ${otp}`);
    logAuthDiagnostic('EMAIL SENT', `Skipped SMTP for ${email} | purpose=${purpose} | delivery=terminal`);
    return { delivered: false, devMode: true };
  }

  // Production: send real email
  try {
    await sendMailWithRetry({
      from: `"Tirtha Kshetra" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${otp} is your Tirtha Kshetra ${purpose === 'login' ? 'Login' : 'Verification'} Code`,
      html: getTemplate(otp, purpose)
    });

    console.log(`[EMAIL SENT] ${email} | purpose=${purpose}`);
    return { delivered: true };
  } catch (error) {
    // Production email failure — fall back to terminal log so auth never fully breaks
    console.error(`[EMAIL] Send failed for ${email}:`, error.code || error.message);
    console.log(`[DEV OTP] ${email} = ${otp}`);
    return { delivered: false, error: error.code || error.message };
  }
}

async function sendPasswordResetOTP(email, otp) {
  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; background-color: #f9f9f9;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #FF7A00 0%, #FF9E44 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px; letter-spacing: 1px;">Tirtha Kshetra</h1>
          <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">Password Reset Request</p>
        </div>
        <div style="padding: 40px; text-align: center;">
          <h2 style="color: #333; margin-bottom: 10px;">Reset Your Password</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.5;">
            We received a request to reset your password. Use the following 6-digit OTP to proceed.
          </p>
          <div style="margin: 30px 0; font-size: 42px; font-weight: bold; color: #FF7A00; background: #FFF7ED; padding: 20px; border-radius: 12px; letter-spacing: 10px; border: 2px dashed #FFD6AD;">
            ${otp}
          </div>
          <p style="color: #E53E3E; font-size: 14px; font-weight: bold; margin: 10px 0;">
            ⏰ This code expires in <strong>10 minutes</strong>.
          </p>
          <div style="background: #FFF7ED; border-left: 4px solid #FF7A00; padding: 12px 16px; border-radius: 8px; text-align: left; margin-top: 20px;">
            <p style="color: #333; font-size: 13px; margin: 0; font-weight: bold;">🔒 Security Note</p>
            <p style="color: #666; font-size: 13px; margin: 6px 0 0; line-height: 1.5;">
              If you did not request a password reset, please ignore this email. Your account remains secure.
              Never share this OTP with anyone.
            </p>
          </div>
        </div>
        <div style="background: #f1f1f1; padding: 20px; text-align: center; color: #999; font-size: 12px;">
          &copy; 2026 Tirtha Kshetra Digital Platform. All rights reserved.
        </div>
      </div>
    </div>
  `;

  if (shouldUseDevMode(email)) {
    console.log(`[DEV OTP] ${email} = ${otp}`);
    logAuthDiagnostic('EMAIL SENT', `Skipped SMTP for ${email} | purpose=reset_password | delivery=terminal`);
    return { delivered: false, devMode: true };
  }

  try {
    await sendMailWithRetry({
      from: `"Tirtha Kshetra" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Tirtha Kshetra Password Reset OTP',
      html
    });

    console.log(`[EMAIL SENT] ${email} | purpose=reset_password`);
    return { delivered: true };
  } catch (error) {
    console.error(`Password reset email send failed for ${email}:`, error.code || error.message);
    console.log(`[DEV OTP] Password Reset OTP for ${email}: ${otp}`);
    return { delivered: false, error: error.code || error.message };
  }
}

module.exports = {
  sendOTP,
  sendPasswordResetOTP,
  verifyEmailService,
  shouldUseDevMode,
  isDevAccount
};
