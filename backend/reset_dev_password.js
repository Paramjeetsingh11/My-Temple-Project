/**
 * Development Password Reset Utility
 *
 * Usage: node reset_dev_password.js <email> <newPassword>
 * Example: node reset_dev_password.js rahul@gmail.com Temp@123
 */

const bcrypt = require('bcryptjs');
const { db } = require('./config/db');

async function main() {
  const email = process.argv[2];
  const newPassword = process.argv[3];

  if (!email || !newPassword) {
    console.error('\n[ERROR] Missing arguments!');
    console.error('Usage: node reset_dev_password.js <email> <newPassword>');
    console.error('Example: node reset_dev_password.js rahul@gmail.com Temp@123\n');
    process.exit(1);
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();

    // Verify user exists first
    const [users] = await db.query('SELECT id, name, role FROM users WHERE email = ?', [normalizedEmail]);
    if (users.length === 0) {
      console.error(`\n[ERROR] User with email "${normalizedEmail}" not found in the database.\n`);
      process.exit(1);
    }

    const user = users[0];

    // Hash the new password with bcrypt
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password, status, active flag and clear any outstanding OTP flags/state to keep session clean
    await db.query(
      `UPDATE users 
       SET password = ?, 
           is_verified = TRUE, 
           is_active = TRUE, 
           status = 'ACTIVE', 
           otp = NULL, 
           otp_expiry = NULL, 
           reset_password_otp = NULL, 
           reset_password_otp_expiry = NULL, 
           reset_password_verified = FALSE 
       WHERE email = ?`,
      [hashedPassword, normalizedEmail]
    );

    console.log('\n====================================================');
    console.log('[SUCCESS] Password Reset Completed Successfully');
    console.log('====================================================');
    console.log('User Name: ', user.name);
    console.log('User Email:', normalizedEmail);
    console.log('User Role: ', user.role);
    console.log('Status:     ACTIVE');
    console.log('Password:  ', newPassword);
    console.log('====================================================\n');

    process.exit(0);
  } catch (error) {
    console.error('\n[FATAL ERROR] Failed to reset password:', error.message);
    process.exit(1);
  }
}

main();
