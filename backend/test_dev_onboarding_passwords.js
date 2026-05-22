/**
 * Automated Verification Script for Trustee Onboarding & Dev Password Reset
 *
 * Verifies:
 * - Deterministic trustee password flow using 'Temp@123' in dev mode
 * - Correct bcrypt hashing in DB
 * - Devotee-to-trustee promotion updates existing user's password to 'Temp@123'
 * - Dev password reset script updates passwords and clears OTP state
 */

const bcrypt = require('bcryptjs');
const { execSync } = require('child_process');
const { db } = require('./config/db');
const TrusteeApplicationService = require('./services/trusteeApplicationService');

async function testDeterministicNewTrustee() {
  console.log('\n--- Test 1: Deterministic New Trustee Onboarding ---');
  const email = 'new_trustee_test@example.com';
  
  // Clean up any old test record first
  await db.query('DELETE FROM users WHERE email = ?', [email]);
  await db.query('DELETE FROM trustee_applications WHERE email = ?', [email]);

  // 1. Create a trustee application
  const appPayload = {
    fullName: 'Test New Trustee',
    email: email,
    phone: '1234567890',
    templeName: 'Test Temple',
    templeLocation: 'Test Location',
    trustName: 'Test Trust',
    governmentId: 'GOV12345',
    description: 'Applying for testing purposes.'
  };

  const appId = await TrusteeApplicationService.createApplication(appPayload);
  console.log(`Created trustee application with ID: ${appId}`);

  // 2. Approve the trustee (which triggers password generation)
  const result = await TrusteeApplicationService.approveTrustee(appId, 1);
  console.log('Approve outcome returned:', result);

  if (result.tempPassword !== 'Temp@123') {
    throw new Error(`Expected tempPassword to be "Temp@123", but got "${result.tempPassword}"`);
  }

  // 3. Verify user in DB
  const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  if (users.length === 0) {
    throw new Error('User was not created in database.');
  }

  const user = users[0];
  if (user.role !== 'TRUSTEE') {
    throw new Error(`Expected role "TRUSTEE", got "${user.role}"`);
  }

  const isPasswordMatch = await bcrypt.compare('Temp@123', user.password);
  if (!isPasswordMatch) {
    throw new Error('Password in DB does not match bcrypt hash of "Temp@123"');
  }

  console.log('✅ Test 1 Passed: New trustee approved with password "Temp@123" and stored with correct bcrypt hash.');

  // Cleanup
  await db.query('DELETE FROM users WHERE email = ?', [email]);
  await db.query('DELETE FROM trustee_applications WHERE email = ?', [email]);
}

async function testDevoteeToTrusteePromotion() {
  console.log('\n--- Test 2: Devotee to Trustee Promotion Password Reset ---');
  const email = 'devotee_to_trustee_test@example.com';
  
  // Clean up old test records
  await db.query('DELETE FROM users WHERE email = ?', [email]);
  await db.query('DELETE FROM trustee_applications WHERE email = ?', [email]);

  // 1. Create an existing DEVOTEE user with an old password
  const oldPasswordHash = await bcrypt.hash('OldSecretPass!789', 10);
  const [userInsert] = await db.query(
    'INSERT INTO users (name, email, password, role, is_verified, is_active, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Test Devotee User', email, oldPasswordHash, 'DEVOTEE', true, true, 'ACTIVE']
  );
  const userId = userInsert.insertId;
  console.log(`Created initial devotee user ID: ${userId}`);

  // 2. Submit trustee application for the same email
  const appPayload = {
    fullName: 'Test Devotee User',
    email: email,
    phone: '0987654321',
    templeName: 'Test Devotee Temple',
    templeLocation: 'Test Devotee Location',
    trustName: 'Test Devotee Trust',
    governmentId: 'GOV98765',
    description: 'Devotee applying for trustee verification.'
  };
  const appId = await TrusteeApplicationService.createApplication(appPayload);

  // 3. Approve trustee (updates role and updates password to 'Temp@123' in dev mode)
  await TrusteeApplicationService.approveTrustee(appId, 1);

  // 4. Verify user in DB
  const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = users[0];

  if (user.role !== 'TRUSTEE') {
    throw new Error(`Expected role to be promoted to "TRUSTEE", got "${user.role}"`);
  }

  const isOldPasswordMatch = await bcrypt.compare('OldSecretPass!789', user.password);
  if (isOldPasswordMatch) {
    throw new Error('Old password hash was not overwritten during developer promotion.');
  }

  const isNewPasswordMatch = await bcrypt.compare('Temp@123', user.password);
  if (!isNewPasswordMatch) {
    throw new Error('New password in DB does not match bcrypt hash of "Temp@123"');
  }

  console.log('✅ Test 2 Passed: Devotee promoted to trustee had password updated to "Temp@123" with correct bcrypt hash.');

  // Cleanup
  await db.query('DELETE FROM users WHERE email = ?', [email]);
  await db.query('DELETE FROM trustee_applications WHERE email = ?', [email]);
}

async function testPasswordResetUtility() {
  console.log('\n--- Test 3: CLI Password Reset Utility ---');
  const email = 'reset_test_user@example.com';
  
  // Clean up old records
  await db.query('DELETE FROM users WHERE email = ?', [email]);

  // 1. Create a user with pending OTP states to verify script cleanup
  const oldPasswordHash = await bcrypt.hash('SomeTempPass123', 10);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await db.query(
    `INSERT INTO users (name, email, password, role, is_verified, is_active, status, otp, otp_expiry, reset_password_otp, reset_password_otp_expiry, reset_password_verified) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ['Reset Test User', email, oldPasswordHash, 'DEVOTEE', true, true, 'ACTIVE', '123456', expiresAt, 'hashed_otp_here', expiresAt, true]
  );

  console.log('Created devotee user with active login and password reset OTP states.');

  // 2. Call the CLI script: node reset_dev_password.js reset_test_user@example.com NewTemp@987
  console.log('Executing: node reset_dev_password.js reset_test_user@example.com NewTemp@987');
  const output = execSync('node reset_dev_password.js reset_test_user@example.com NewTemp@987', { encoding: 'utf8' });
  console.log(output);

  // 3. Verify user in DB
  const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = users[0];

  const isNewPasswordMatch = await bcrypt.compare('NewTemp@987', user.password);
  if (!isNewPasswordMatch) {
    throw new Error('Password was not reset to "NewTemp@987" by the CLI utility.');
  }

  if (
    user.otp !== null ||
    user.otp_expiry !== null ||
    user.reset_password_otp !== null ||
    user.reset_password_otp_expiry !== null ||
    user.reset_password_verified !== 0 && user.reset_password_verified !== false
  ) {
    throw new Error('Outstanding OTP states were not successfully cleared by the CLI utility.');
  }

  console.log('✅ Test 3 Passed: CLI script reset password correctly and cleared all OTP states.');

  // Cleanup
  await db.query('DELETE FROM users WHERE email = ?', [email]);
}

async function runAll() {
  try {
    await testDeterministicNewTrustee();
    await testDevoteeToTrusteePromotion();
    await testPasswordResetUtility();
    console.log('\n===========================================');
    console.log('🎉 ALL TRUSTEE PASSWORD TESTS PASSED! 🎉');
    console.log('===========================================\n');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Test execution failed:', error.message);
    process.exit(1);
  }
}

runAll();
