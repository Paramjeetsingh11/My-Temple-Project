require("dotenv").config();

console.log("EMAIL USER:", process.env.EMAIL_USER);
console.log("EMAIL PASS EXISTS:", !!process.env.EMAIL_PASS);

const nodemailer = require("nodemailer");


// Create transporter with Gmail SMTP
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS // Gmail App Password
  }
});

/**
 * Send OTP Code to User Email
 * @param {string} email - Recipient email
 * @param {string} otp - 6-digit code
 */
async function sendOTP(email, otp) {
  try {
    await transporter.sendMail({
      from: `"Tirtha Kshetra" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${otp} is your Tirtha Kshetra OTP Code`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #FF7A00;">Your OTP Code</h2>
          <p>Please use the following 6-digit code to verify your identity.</p>
          <div style="font-size: 32px; font-weight: bold; background: #F4F4F4; padding: 15px; display: inline-block; border-radius: 8px; letter-spacing: 5px;">
            ${otp}
          </div>
          <p style="margin-top: 20px; font-size: 14px; color: #777;">
            This code is valid for 5 minutes. If you did not request this code, please ignore this email.
          </p>
        </div>
      `
    });
    console.log(`✅ OTP Email sent to ${email}`);
  } catch (error) {
    console.error(`❌ Email Send Failed for ${email}:`, error.message);
    // In dev, we log the OTP if email fails
    console.log(`[DEV MODE] Your OTP is: ${otp}`);
  }
}

module.exports = { sendOTP };
