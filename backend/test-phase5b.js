/**
 * Phase 5B Workflow Approval Engine Completion Tests
 * Covers withdraw, resubmit, comments, history, audit logs, and cross-tenant denial.
 */
require('dotenv').config();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99500, email: 'phase5b_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99501, email: 'phase5b_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99502, email: 'phase5b_trustee_b@example.com', role: 'TRUSTEE' },
  operatorA: { id: 99503, email: 'phase5b_operator_a@example.com', role: 'OPERATOR' },
  operatorB: { id: 99504, email: 'phase5b_operator_b@example.com', role: 'OPERATOR' }
};

const tokenFor = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const headersFor = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

async function cleanup() {
  const [requestRows] = await db.query(
    'SELECT id FROM approval_requests WHERE submitted_by IN (99503, 99504) OR assigned_trustee_id IN (99501, 99502)'
  ).catch(() => [[]]);
  const requestIds = requestRows.map((row) => row.id);

  if (requestIds.length > 0) {
    await db.query('DELETE FROM workflow_comments WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_actions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM workflow_audit_logs WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM content_submissions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_requests WHERE id IN (?)', [requestIds]).catch(() => {});
  }

  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (99501, 99502) OR operator_id IN (99503, 99504)');
  await db.query('DELETE FROM operator_profiles WHERE user_id IN (99503, 99504)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99501, 99502) OR temple_id IN (99551, 99552)');
  await db.query('DELETE FROM temples WHERE id IN (99551, 99552)');
  await db.query('DELETE FROM users WHERE id BETWEEN 99500 AND 99510');
}

async function setup() {
  await cleanup();

  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99500, 'Phase 5B Admin', 'phase5b_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99501, 'Phase 5B Trustee A', 'phase5b_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99502, 'Phase 5B Trustee B', 'phase5b_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99503, 'Phase 5B Operator A', 'phase5b_operator_a@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99504, 'Phase 5B Operator B', 'phase5b_operator_b@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1)`
  );

  await db.query(
    `INSERT INTO temples (id, name, location, description, status, owner_trustee_id)
     VALUES
     (99551, 'Phase 5B Temple A', 'Location A', 'Temple A', 'published', 99501),
     (99552, 'Phase 5B Temple B', 'Location B', 'Temple B', 'published', 99502)`
  );

  await db.query(
    `INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status)
     VALUES (99501, 99551, 'active'), (99502, 99552, 'active')`
  );

  await db.query(
    `INSERT INTO operator_profiles (user_id, trustee_id, status)
     VALUES (99503, 99501, 'active'), (99504, 99502, 'active')`
  );

  await db.query(
    `INSERT INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status)
     VALUES (99501, 99503, 99551, 99501, 'active'), (99502, 99504, 99552, 99502, 'active')`
  );
}

async function createRequest(payload = { description: 'Phase 5B request' }) {
  const response = await axios.post(`${API_URL}/content-submissions`, {
    request_type: 'TEMPLE_UPDATE',
    temple_id: 99551,
    payload_json: payload
  }, { headers: headersFor(users.operatorA) });

  return response.data.data.requestId;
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

async function run() {
  console.log('Starting Phase 5B workflow tests...');
  await setup();

  try {
    const withdrawRequestId = await createRequest({ description: 'Withdraw me' });
    console.log(`Created withdraw test request #${withdrawRequestId}`);

    await axios.post(`${API_URL}/content-submissions/${withdrawRequestId}/comments`, {
      comment: 'Operator comment before withdrawal'
    }, { headers: headersFor(users.operatorA) });

    await axios.post(`${API_URL}/content-submissions/${withdrawRequestId}/comments`, {
      comment: 'Trustee ecosystem comment'
    }, { headers: headersFor(users.trusteeA) });

    await expectHttpFailure('Cross-tenant trustee comment denied', () =>
      axios.post(`${API_URL}/content-submissions/${withdrawRequestId}/comments`, {
        comment: 'Wrong trustee comment'
      }, { headers: headersFor(users.trusteeB) })
    );

    await axios.patch(`${API_URL}/content-submissions/${withdrawRequestId}/withdraw`, {}, {
      headers: headersFor(users.operatorA)
    });

    const withdrawHistory = await axios.get(`${API_URL}/content-submissions/${withdrawRequestId}/history`, {
      headers: headersFor(users.operatorA)
    });
    if (withdrawHistory.data.data.request.status !== 'WITHDRAWN') {
      throw new Error('Withdraw did not set status to WITHDRAWN');
    }
    if (withdrawHistory.data.data.comments.length < 2) {
      throw new Error('History did not include workflow comments');
    }
    if (!withdrawHistory.data.data.auditLogs.some((log) => log.action === 'REQUEST_WITHDRAWN')) {
      throw new Error('REQUEST_WITHDRAWN audit log missing');
    }
    console.log('PASS: withdraw, comments, history, and audit logs');

    const rejectRequestId = await createRequest({ description: 'Reject then resubmit me' });
    await axios.put(`${API_URL}/content-submissions/${rejectRequestId}/reject`, {
      reason: 'Needs more detail'
    }, { headers: headersFor(users.trusteeA) });

    const rejectedHistory = await axios.get(`${API_URL}/content-submissions/${rejectRequestId}/history`, {
      headers: headersFor(users.operatorA)
    });
    if (!rejectedHistory.data.data.auditLogs.some((log) => log.action === 'REJECTION_REASON_ADDED')) {
      throw new Error('REJECTION_REASON_ADDED audit log missing');
    }

    const resubmitResponse = await axios.post(`${API_URL}/content-submissions/${rejectRequestId}/resubmit`, {
      payload_json: { description: 'Resubmitted with more detail' }
    }, { headers: headersFor(users.operatorA) });
    const newRequestId = resubmitResponse.data.data.requestId;

    const [oldRows] = await db.query('SELECT status FROM approval_requests WHERE id = ?', [rejectRequestId]);
    const [newRows] = await db.query('SELECT status, resubmitted_from_request_id FROM approval_requests WHERE id = ?', [newRequestId]);
    if (oldRows[0].status !== 'RESUBMITTED') throw new Error('Original request was not marked RESUBMITTED');
    if (newRows[0].status !== 'PENDING') throw new Error('New resubmitted request is not PENDING');
    if (Number(newRows[0].resubmitted_from_request_id) !== Number(rejectRequestId)) {
      throw new Error('New request does not link to original request');
    }

    const resubmittedHistory = await axios.get(`${API_URL}/content-submissions/${rejectRequestId}/history`, {
      headers: headersFor(users.admin)
    });
    if (!resubmittedHistory.data.data.auditLogs.some((log) => log.action === 'REQUEST_RESUBMITTED')) {
      throw new Error('REQUEST_RESUBMITTED audit log missing');
    }
    console.log('PASS: rejection reason, resubmit, linkage, and admin history');

    await expectHttpFailure('Cross-operator withdraw denied', () =>
      axios.patch(`${API_URL}/content-submissions/${newRequestId}/withdraw`, {}, {
        headers: headersFor(users.operatorB)
      })
    );

    await expectHttpFailure('Cross-operator history denied', () =>
      axios.get(`${API_URL}/content-submissions/${newRequestId}/history`, {
        headers: headersFor(users.operatorB)
      })
    );
    console.log('PASS: cross-tenant operator denial');

    console.log('All Phase 5B workflow tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Phase 5B test failed:', err.response?.data || err.stack || err.message);
    cleanup().finally(() => process.exit(1));
  });
