/**
 * Phase 8 Event Management Governance tests.
 *
 * Run after starting the backend:
 *   node test-phase8-events.js
 */
require('dotenv').config();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const API_URL = process.env.TEST_API_URL || 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99500, email: 'phase8_events_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99501, email: 'phase8_events_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99502, email: 'phase8_events_trustee_b@example.com', role: 'TRUSTEE' },
  operatorA: { id: 99503, email: 'phase8_events_operator_a@example.com', role: 'OPERATOR' },
  operatorB: { id: 99504, email: 'phase8_events_operator_b@example.com', role: 'OPERATOR' },
  devotee: { id: 99505, email: 'phase8_events_devotee@example.com', role: 'DEVOTEE' }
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

  await db.query('DELETE FROM event_versions WHERE temple_id IN (99551, 99552)').catch(() => {});
  await db.query('DELETE FROM event_drafts WHERE temple_id IN (99551, 99552)').catch(() => {});
  await db.query('DELETE FROM events WHERE temple_id IN (99551, 99552)').catch(() => {});
  if (requestIds.length > 0) {
    await db.query('DELETE FROM workflow_comments WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_actions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM workflow_audit_logs WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM content_submissions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_requests WHERE id IN (?)', [requestIds]).catch(() => {});
  }
  await db.query('DELETE FROM audit_logs WHERE user_id BETWEEN 99500 AND 99510 OR entity_id IN (99551, 99552)').catch(() => {});
  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (99501, 99502) OR operator_id IN (99503, 99504)').catch(() => {});
  await db.query('DELETE FROM operator_profiles WHERE user_id IN (99503, 99504)').catch(() => {});
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99501, 99502) OR temple_id IN (99551, 99552)').catch(() => {});
  await db.query('DELETE FROM temples WHERE id IN (99551, 99552)').catch(() => {});
  await db.query('DELETE FROM users WHERE id BETWEEN 99500 AND 99510').catch(() => {});
}

async function setup() {
  await cleanup();

  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99500, 'Phase 8 Event Admin', 'phase8_events_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99501, 'Phase 8 Event Trustee A', 'phase8_events_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99502, 'Phase 8 Event Trustee B', 'phase8_events_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99503, 'Phase 8 Event Operator A', 'phase8_events_operator_a@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99504, 'Phase 8 Event Operator B', 'phase8_events_operator_b@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99505, 'Phase 8 Event Devotee', 'phase8_events_devotee@example.com', 'DEVOTEE', 'hash', 1, 'ACTIVE', 1)`
  );

  await db.query(
    `INSERT INTO temples (id, name, location, description, status, visibility, owner_trustee_id)
     VALUES
     (99551, 'Phase 8 Event Temple A', 'Location A', 'Event temple A', 'published', 'public', 99501),
     (99552, 'Phase 8 Event Temple B', 'Location B', 'Event temple B', 'published', 'public', 99502)`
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

async function createDraft(content = {}) {
  const response = await axios.post(`${API_URL}/events`, {
    temple_id: 99551,
    content: {
      name: 'Phase 8 Test Festival',
      date: '2026-10-02',
      description: 'Initial event draft',
      image: 'https://example.com/event.jpg',
      ...content
    }
  }, { headers: headersFor(users.operatorA) });
  return response.data.data;
}

async function run() {
  console.log('Starting Phase 8 event governance tests...');
  await setup();

  try {
    const draft = await createDraft();
    if (draft.status !== 'DRAFT') throw new Error('Event draft was not created in DRAFT status');
    console.log('PASS: operator can create event draft');

    await axios.put(`${API_URL}/events/${draft.id}`, {
      content: { name: 'Phase 8 Updated Festival', description: 'Updated event draft' }
    }, { headers: headersFor(users.operatorA) });

    const submitResponse = await axios.post(`${API_URL}/events/${draft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    const requestId = submitResponse.data.data.requestId;
    console.log('PASS: operator can edit and submit event draft');

    const queue = await axios.get(`${API_URL}/events/review/queue`, {
      headers: headersFor(users.trusteeA)
    });
    if (!queue.data.data.some((item) => Number(item.id) === Number(draft.id))) {
      throw new Error('Trustee review queue did not include submitted event draft');
    }

    const comparison = await axios.get(`${API_URL}/events/drafts/${draft.id}/compare`, {
      headers: headersFor(users.trusteeA)
    });
    if (!comparison.data.data.changes.some((change) => change.field === 'name')) {
      throw new Error('Event comparison did not include name diff');
    }
    console.log('PASS: trustee can review and compare event changes');

    await expectHttpFailure('Cross-tenant trustee compare denied', () =>
      axios.get(`${API_URL}/events/drafts/${draft.id}/compare`, {
        headers: headersFor(users.trusteeB)
      })
    );

    await expectHttpFailure('Cross-tenant operator create denied', () =>
      axios.post(`${API_URL}/events`, {
        temple_id: 99551,
        content: { name: 'Wrong operator event', date: '2026-10-03' }
      }, { headers: headersFor(users.operatorB) })
    );

    const publicBefore = await axios.get(`${API_URL}/events/99551`);
    const publicBeforeRows = publicBefore.data.data || [];
    if (publicBeforeRows.some((event) => event.name === 'Phase 8 Updated Festival')) {
      throw new Error('Unapproved event draft leaked into public events API');
    }

    const approveResponse = await axios.post(`${API_URL}/events/${draft.id}/approve`, {
      notes: 'Approved for publishing'
    }, { headers: headersFor(users.trusteeA) });
    const approvedEventId = approveResponse.data.data.eventId;
    if (!approvedEventId) throw new Error('Approve did not return eventId');
    console.log('PASS: trustee approve publishes event');

    const publicAfter = await axios.get(`${API_URL}/events/99551`);
    const publicRows = publicAfter.data.data || [];
    if (!publicRows.some((event) => Number(event.id) === Number(approvedEventId))) {
      throw new Error('Approved event did not appear in public events API');
    }

    const publicNamespace = await axios.get(`${API_URL}/public/temples/99551/events`);
    const publicNamespaceRows = publicNamespace.data.data || [];
    if (!publicNamespaceRows.some((event) => Number(event.id) === Number(approvedEventId))) {
      throw new Error('Approved event did not appear in public namespace API');
    }
    console.log('PASS: publish synchronization updates devotee/public event rendering APIs');

    const versions = await axios.get(`${API_URL}/events/${approvedEventId}/versions`, {
      headers: headersFor(users.trusteeA)
    });
    if (!versions.data.data.some((row) => Number(row.version_number) === 1)) {
      throw new Error('Event version history missing approved version');
    }

    const publishedContent = await axios.get(`${API_URL}/published-content`, {
      headers: headersFor(users.trusteeA)
    });
    const publishedEvents = publishedContent.data.data.events || [];
    if (!publishedEvents.some((row) => Number(row.event_id) === Number(approvedEventId))) {
      throw new Error('Published Content API did not include approved event');
    }
    if ((publishedContent.data.data.workflow || []).some((row) => row.status !== 'PUBLISHED')) {
      throw new Error('Published Content API returned non-published workflow records');
    }
    console.log('PASS: dedicated Published Content API includes approved event records only');

    const [auditRows] = await db.query('SELECT action FROM workflow_audit_logs WHERE request_id = ?', [requestId]);
    if (!auditRows.some((row) => row.action === 'EVENT_APPROVED')) {
      throw new Error('EVENT_APPROVED workflow audit log missing');
    }

    const rejectDraft = await createDraft({ name: 'Phase 8 Reject Festival', date: '2026-11-01' });
    await axios.post(`${API_URL}/events/${rejectDraft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    await axios.post(`${API_URL}/events/${rejectDraft.id}/reject`, {
      reason: 'Festival date needs confirmation'
    }, { headers: headersFor(users.trusteeA) });
    console.log('PASS: trustee can reject event draft');

    const resubmitResponse = await axios.post(`${API_URL}/events/${rejectDraft.id}/resubmit`, {
      content: { name: 'Phase 8 Resubmitted Festival', date: '2026-11-02' }
    }, { headers: headersFor(users.operatorA) });
    if (!resubmitResponse.data.data.newDraftId) throw new Error('Event resubmit did not create a new draft');
    console.log('PASS: operator can resubmit rejected event draft');

    const withdrawDraft = await createDraft({ name: 'Phase 8 Withdraw Festival', date: '2026-12-01' });
    await axios.post(`${API_URL}/events/${withdrawDraft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    await axios.patch(`${API_URL}/events/${withdrawDraft.id}/withdraw`, {}, {
      headers: headersFor(users.operatorA)
    });
    const withdrawn = await axios.get(`${API_URL}/events/drafts/${withdrawDraft.id}`, {
      headers: headersFor(users.operatorA)
    });
    if (withdrawn.data.data.status !== 'WITHDRAWN') throw new Error('Withdraw did not set event draft status');
    console.log('PASS: event withdraw works');

    const adminQueue = await axios.get(`${API_URL}/events/review/queue`, {
      headers: headersFor(users.admin)
    });
    if (!Array.isArray(adminQueue.data.data)) throw new Error('Super admin monitoring queue did not return an array');

    await expectHttpFailure('Devotee RBAC denied', () =>
      axios.post(`${API_URL}/events`, {
        temple_id: 99551,
        content: { name: 'Devotee event', date: '2026-12-25' }
      }, { headers: headersFor(users.devotee) })
    );

    console.log('PASS: RBAC enforced and cross-tenant access blocked');
    console.log('All Phase 8 event governance tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Phase 8 event governance test failed:', err.response?.data || err.stack || err.message);
    cleanup().finally(() => process.exit(1));
  });
