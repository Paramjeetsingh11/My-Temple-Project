require("dotenv").config();

console.log("EMAIL USER:", process.env.EMAIL_USER);
console.log("EMAIL PASS EXISTS:", !!process.env.EMAIL_PASS);

const nodemailer = require("nodemailer");


// Create transporter with Gmail SMTP
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS // Gmail App Password
  }
});

// Verify connection configuration
transporter.verify(function (error, success) {
  if (error) {
    console.log("❌ Email Service Error:", error);
  } else {
    console.log("✅ Email Server is ready to take our messages");
  }
});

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
          © 2026 Tirtha Kshetra Digital Platform. All rights reserved.
        </div>
      </div>
    </div>
  `;
};

/**
 * Send OTP Code to User Email
 * @param {string} email - Recipient email
 * @param {string} otp - 6-digit code
 * @param {string} purpose - 'register' or 'login'
 */
async function sendOTP(email, otp, purpose = 'register') {
  try {
    await transporter.sendMail({
      from: `"Tirtha Kshetra" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${otp} is your Tirtha Kshetra ${purpose === 'login' ? 'Login' : 'Verification'} Code`,
      html: getTemplate(otp, purpose)
    });
    console.log(`✅ ${purpose.toUpperCase()} OTP Email sent to ${email}`);
  } catch (error) {
    console.error(`❌ Email Send Failed for ${email}:`, error.message);
    console.log(`[DEV MODE] Your OTP for ${purpose} is: ${otp}`);
  }
}

module.exports = { sendOTP };
