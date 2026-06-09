/**
 * Phase 12 Field Verification System tests.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const API_URL = process.env.API_URL || 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99400, email: 'phase12_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99401, email: 'phase12_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99402, email: 'phase12_trustee_b@example.com', role: 'TRUSTEE' },
  verifier: { id: 99403, email: 'phase12_verifier@example.com', role: 'FIELD_VERIFICATION_OFFICER' },
  operator: { id: 99404, email: 'phase12_operator@example.com', role: 'OPERATOR' },
  devotee: { id: 99405, email: 'phase12_devotee@example.com', role: 'DEVOTEE' }
};

const tokenFor = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const headersFor = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

async function cleanup() {
  const templeIds = [99451, 99452];
  const userIds = Object.values(users).map((user) => user.id);
  const [requestRows] = await db.query('SELECT id FROM field_verification_requests WHERE temple_id IN (?)', [templeIds]).catch(() => [[]]);
  const requestIds = requestRows.map((row) => row.id);

  if (requestIds.length > 0) {
    await db.query('DELETE FROM field_verification_audit_logs WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM field_verification_photos WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM field_verification_reports WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM field_verification_requests WHERE id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM notifications WHERE related_entity_type = "FIELD_VERIFICATION" AND related_entity_id IN (?)', [requestIds]).catch(() => {});
  }

  await db.query('DELETE FROM verification_officers WHERE user_id IN (?)', [userIds]).catch(() => {});
  await db.query('DELETE FROM notifications WHERE user_id IN (?)', [userIds]).catch(() => {});
  await db.query('DELETE FROM audit_logs WHERE actor_id IN (?) OR user_id IN (?)', [userIds, userIds]).catch(() => {});
  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (?) OR operator_id IN (?)', [[users.trusteeA.id, users.trusteeB.id], [users.operator.id]]).catch(() => {});
  await db.query('DELETE FROM operator_profiles WHERE user_id = ?', [users.operator.id]).catch(() => {});
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (?) OR temple_id IN (?)', [[users.trusteeA.id, users.trusteeB.id], templeIds]).catch(() => {});
  await db.query('DELETE FROM temples WHERE id IN (?)', [templeIds]).catch(() => {});
  await db.query('DELETE FROM users WHERE id IN (?)', [userIds]).catch(() => {});
}

async function setup() {
  await cleanup();
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99400, 'Phase 12 Admin', 'phase12_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99401, 'Phase 12 Trustee A', 'phase12_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99402, 'Phase 12 Trustee B', 'phase12_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99403, 'Phase 12 Verifier', 'phase12_verifier@example.com', 'FIELD_VERIFICATION_OFFICER', 'hash', 1, 'ACTIVE', 1),
     (99404, 'Phase 12 Operator', 'phase12_operator@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99405, 'Phase 12 Devotee', 'phase12_devotee@example.com', 'DEVOTEE', 'hash', 1, 'ACTIVE', 1)`
  );
  await db.query(
    `INSERT INTO temples
       (id, name, slug, location, description, status, visibility, owner_trustee_id, trustee_id, verification_status)
     VALUES
       (99451, 'Phase 12 Temple A', 'phase-12-temple-a', 'Location A', 'Verification temple A', 'published', 'public', 99401, 99401, 'PENDING_ASSIGNMENT'),
       (99452, 'Phase 12 Temple B', 'phase-12-temple-b', 'Location B', 'Verification temple B', 'published', 'public', 99402, 99402, 'PENDING_ASSIGNMENT')`
  );
  await db.query(
    `INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status)
     VALUES (99401, 99451, 'active'), (99402, 99452, 'active')`
  );
  await db.query(
    `INSERT INTO verification_officers (user_id, phone, service_area, status, created_by)
     VALUES (99403, '9999999999', 'Phase 12 Area', 'ACTIVE', 99400)`
  );
}

async function expectHttpFailure(label, fn, status = 403) {
  try {
    await fn();
    throw new Error(`${label}: expected HTTP ${status}, request succeeded`);
  } catch (err) {
    if (!err.response) throw err;
    if (err.response.status !== status) {
      throw new Error(`${label}: expected HTTP ${status}, got ${err.response.status}`);
    }
  }
}

async function createRequest(templeId) {
  const response = await axios.post(`${API_URL}/verifications`, { temple_id: templeId }, {
    headers: headersFor(users.admin)
  });
  return response.data.data.id;
}

async function assignRequest(requestId) {
  const response = await axios.post(`${API_URL}/verifications/${requestId}/assign`, {
    officer_id: users.verifier.id
  }, { headers: headersFor(users.admin) });
  return response.data.data;
}

async function uploadPhoto(requestId) {
  const uploadsDir = path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const fixturePath = path.join(uploadsDir, 'phase12-fixture.png');
  fs.writeFileSync(fixturePath, Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
    'base64'
  ));

  const form = new FormData();
  form.append('photos', fs.createReadStream(fixturePath), {
    filename: 'phase12-fixture.png',
    contentType: 'image/png'
  });
  form.append('caption', 'Phase 12 evidence');
  form.append('latitude', '12.34567891');
  form.append('longitude', '77.12345678');

  const response = await axios.post(`${API_URL}/verifications/${requestId}/photos`, form, {
    headers: { ...headersFor(users.verifier), ...form.getHeaders() }
  });
  return response.data.data.ids;
}

async function submitReport(requestId, recommendation = 'VERIFIED') {
  const response = await axios.post(`${API_URL}/verifications/${requestId}/report`, {
    temple_exists: true,
    address_correct: true,
    gps_location_correct: true,
    temple_photos_verified: true,
    trustee_information_matches: true,
    temple_operational: true,
    latitude: '12.34567891',
    longitude: '77.12345678',
    notes: `Phase 12 ${recommendation} report`,
    recommendation
  }, { headers: headersFor(users.verifier) });
  return response.data.data;
}

async function run() {
  console.log('Starting Phase 12 field verification tests...');
  await setup();

  try {
    const officers = await axios.get(`${API_URL}/verifications/officers`, { headers: headersFor(users.admin) });
    if (!officers.data.data.some((officer) => Number(officer.user_id) === users.verifier.id)) {
      throw new Error('Verifier officer list did not include seeded officer');
    }
    console.log('PASS: Super Admin can list verification officers');

    const requestId = await createRequest(99451);
    const assigned = await assignRequest(requestId);
    if (assigned.status !== 'ASSIGNED' || Number(assigned.officer_id) !== users.verifier.id) {
      throw new Error('Assignment did not persist officer/status');
    }
    console.log('PASS: Super Admin assignment workflow works');

    const assignments = await axios.get(`${API_URL}/verifications/my-assignments`, { headers: headersFor(users.verifier) });
    if (!assignments.data.data.some((item) => Number(item.id) === Number(requestId))) {
      throw new Error('Verifier assignment queue missing assigned request');
    }
    console.log('PASS: verifier assignment workflow works');

    const photoIds = await uploadPhoto(requestId);
    if (!photoIds.length) throw new Error('Photo upload did not return ids');
    const [photoRows] = await db.query('SELECT latitude, longitude, file_url FROM field_verification_photos WHERE request_id = ?', [requestId]);
    if (photoRows.length !== 1 || Number(photoRows[0].latitude) !== 12.34567891 || !photoRows[0].file_url.includes('/uploads/')) {
      throw new Error('Photo upload or photo GPS storage failed');
    }
    console.log('PASS: photo uploads and photo GPS storage work');

    await submitReport(requestId, 'VERIFIED');
    const [reportRows] = await db.query('SELECT latitude, longitude, recommendation FROM field_verification_reports WHERE request_id = ?', [requestId]);
    if (reportRows.length !== 1 || reportRows[0].recommendation !== 'VERIFIED' || Number(reportRows[0].longitude) !== 77.12345678) {
      throw new Error('Report submission or GPS storage failed');
    }
    console.log('PASS: report submission and GPS storage work');

    const publicBeforeApproval = await axios.get(`${API_URL}/public/temples/99451/verification`);
    if (publicBeforeApproval.data.data.verified !== false || publicBeforeApproval.data.data.display_status !== 'Verification Submitted') {
      throw new Error('Public badge should show submitted but not verified before approval');
    }
    console.log('PASS: public verification badge shows pre-approval state');

    const trusteeStatus = await axios.get(`${API_URL}/verifications/status`, { headers: headersFor(users.trusteeA) });
    if (!trusteeStatus.data.data.some((item) => Number(item.id) === Number(requestId))) {
      throw new Error('Trustee status page API missing owned verification');
    }
    const otherTrusteeStatus = await axios.get(`${API_URL}/verifications/status`, { headers: headersFor(users.trusteeB) });
    if (otherTrusteeStatus.data.data.some((item) => Number(item.id) === Number(requestId))) {
      throw new Error('Tenant isolation failed: trustee B saw trustee A verification');
    }
    console.log('PASS: trustee status and tenant isolation work');

    await axios.post(`${API_URL}/verifications/${requestId}/correction`, {
      reason: 'Please clarify trustee contact details'
    }, { headers: headersFor(users.admin) });
    await expectHttpFailure('Cross-tenant trustee correction response denied', () =>
      axios.post(`${API_URL}/verifications/${requestId}/corrections`, {
        response: 'Wrong trustee response'
      }, { headers: headersFor(users.trusteeB) })
    );
    await axios.post(`${API_URL}/verifications/${requestId}/corrections`, {
      response: 'Trustee contact details corrected'
    }, { headers: headersFor(users.trusteeA) });
    console.log('PASS: correction request workflow and tenant isolation work');

    await submitReport(requestId, 'VERIFIED');
    await axios.post(`${API_URL}/verifications/${requestId}/approve`, {
      notes: 'Approved after field evidence'
    }, { headers: headersFor(users.admin) });
    const publicAfterApproval = await axios.get(`${API_URL}/public/temples/phase-12-temple-a/verification`);
    if (publicAfterApproval.data.data.verified !== true || publicAfterApproval.data.data.display_status !== 'Verified') {
      throw new Error('Public badge did not show verified after approval');
    }
    console.log('PASS: approval workflow and public verified badge work');

    const rejectRequestId = await createRequest(99452);
    await assignRequest(rejectRequestId);
    await submitReport(rejectRequestId, 'REJECTED');
    await axios.post(`${API_URL}/verifications/${rejectRequestId}/reject`, {
      reason: 'Temple location could not be validated'
    }, { headers: headersFor(users.admin) });
    const publicRejected = await axios.get(`${API_URL}/public/temples/99452/verification`);
    if (publicRejected.data.data.display_status !== 'Rejected') {
      throw new Error('Rejection workflow did not update public status');
    }
    console.log('PASS: rejection workflow works');

    const [notificationRows] = await db.query(
      `SELECT notification_type FROM notifications
       WHERE related_entity_type = 'FIELD_VERIFICATION'
         AND related_entity_id IN (?, ?)
       ORDER BY id`,
      [requestId, rejectRequestId]
    );
    const notificationTypes = new Set(notificationRows.map((row) => row.notification_type));
    for (const type of ['VERIFICATION_ASSIGNED', 'VERIFICATION_REPORT_SUBMITTED', 'VERIFICATION_CORRECTION_REQUESTED', 'VERIFICATION_APPROVED', 'VERIFICATION_REJECTED']) {
      if (!notificationTypes.has(type)) throw new Error(`${type} notification missing`);
    }
    console.log('PASS: notification generation works');

    const [auditRows] = await db.query(
      `SELECT action_type FROM field_verification_audit_logs
       WHERE request_id IN (?, ?)
       ORDER BY id`,
      [requestId, rejectRequestId]
    );
    const auditActions = new Set(auditRows.map((row) => row.action_type));
    for (const action of [
      'VERIFICATION_REQUEST_CREATED',
      'VERIFICATION_ASSIGNED',
      'VERIFICATION_STARTED',
      'VERIFICATION_PHOTOS_UPLOADED',
      'VERIFICATION_REPORT_SUBMITTED',
      'VERIFICATION_GPS_SUBMITTED',
      'VERIFICATION_CORRECTION_REQUESTED',
      'VERIFICATION_CORRECTION_RESPONDED',
      'VERIFICATION_APPROVED',
      'VERIFICATION_REJECTED'
    ]) {
      if (!auditActions.has(action)) throw new Error(`${action} verification audit log missing`);
    }
    console.log('PASS: field verification audit logging works');

    await expectHttpFailure('Trustee cannot access Super Admin verification queue', () =>
      axios.get(`${API_URL}/verifications`, { headers: headersFor(users.trusteeA) })
    );
    await expectHttpFailure('Verifier cannot access Super Admin verification queue', () =>
      axios.get(`${API_URL}/verifications`, { headers: headersFor(users.verifier) })
    );
    await expectHttpFailure('Operator cannot access verification queue', () =>
      axios.get(`${API_URL}/verifications`, { headers: headersFor(users.operator) })
    );
    await expectHttpFailure('Devotee cannot access verification queue', () =>
      axios.get(`${API_URL}/verifications`, { headers: headersFor(users.devotee) })
    );
    await expectHttpFailure('Super Admin cannot use verifier-only assignment endpoint', () =>
      axios.get(`${API_URL}/verifications/my-assignments`, { headers: headersFor(users.admin) })
    );
    await expectHttpFailure('Trustee cannot submit verifier report', () =>
      axios.post(`${API_URL}/verifications/${requestId}/report`, {}, { headers: headersFor(users.trusteeA) })
    );
    console.log('PASS: RBAC enforcement works for Super Admin, Trustee, Verifier, Operator, and Devotee');

    console.log('All Phase 12 field verification tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Phase 12 field verification test failed:', err.response?.data || err.stack || err.message);
    cleanup().finally(() => process.exit(1));
  });
