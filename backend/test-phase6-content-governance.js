/**
 * Phase 6 Temple Content Governance tests.
 */
require('dotenv').config();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99400, email: 'phase6_content_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99401, email: 'phase6_content_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99402, email: 'phase6_content_trustee_b@example.com', role: 'TRUSTEE' },
  operatorA: { id: 99403, email: 'phase6_content_operator_a@example.com', role: 'OPERATOR' },
  operatorB: { id: 99404, email: 'phase6_content_operator_b@example.com', role: 'OPERATOR' },
  devotee: { id: 99405, email: 'phase6_content_devotee@example.com', role: 'DEVOTEE' }
};

const tokenFor = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const headersFor = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

async function cleanup() {
  const [requestRows] = await db.query(
    'SELECT id FROM approval_requests WHERE submitted_by IN (99403, 99404) OR assigned_trustee_id IN (99401, 99402)'
  ).catch(() => [[]]);
  const requestIds = requestRows.map((row) => row.id);

  await db.query('DELETE FROM temple_content_versions WHERE temple_id IN (99451, 99452)').catch(() => {});
  await db.query('DELETE FROM temple_content_drafts WHERE temple_id IN (99451, 99452)').catch(() => {});
  if (requestIds.length > 0) {
    await db.query('DELETE FROM workflow_comments WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_actions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM workflow_audit_logs WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM content_submissions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_requests WHERE id IN (?)', [requestIds]).catch(() => {});
  }
  await db.query('DELETE FROM audit_logs WHERE user_id BETWEEN 99400 AND 99410 OR entity_id IN (99451, 99452)').catch(() => {});
  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (99401, 99402) OR operator_id IN (99403, 99404)');
  await db.query('DELETE FROM operator_profiles WHERE user_id IN (99403, 99404)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99401, 99402) OR temple_id IN (99451, 99452)');
  await db.query('DELETE FROM temples WHERE id IN (99451, 99452)');
  await db.query('DELETE FROM users WHERE id BETWEEN 99400 AND 99410');
}

async function setup() {
  await cleanup();

  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99400, 'Phase 6 Content Admin', 'phase6_content_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99401, 'Phase 6 Content Trustee A', 'phase6_content_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99402, 'Phase 6 Content Trustee B', 'phase6_content_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99403, 'Phase 6 Content Operator A', 'phase6_content_operator_a@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99404, 'Phase 6 Content Operator B', 'phase6_content_operator_b@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99405, 'Phase 6 Content Devotee', 'phase6_content_devotee@example.com', 'DEVOTEE', 'hash', 1, 'ACTIVE', 1)`
  );

  await db.query(
    `INSERT INTO temples
     (id, name, location, description, history, timings, facilities, rules, contact_information, announcements, images_metadata, status, owner_trustee_id)
     VALUES
     (99451, 'Phase 6 Content Temple A', 'Location A', 'Old description', 'Old history', '06:00 AM - 09:00 PM',
      JSON_OBJECT('parking', false), 'Old rules', JSON_OBJECT('phone', '111'), JSON_ARRAY('Old announcement'), JSON_ARRAY(JSON_OBJECT('caption', 'Old image')), 'published', 99401),
     (99452, 'Phase 6 Content Temple B', 'Location B', 'Temple B', 'History B', '07:00 AM - 08:00 PM',
      JSON_OBJECT('parking', true), 'Rules B', JSON_OBJECT('phone', '222'), JSON_ARRAY(), JSON_ARRAY(), 'published', 99402)`
  );

  await db.query(
    `INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status)
     VALUES (99401, 99451, 'active'), (99402, 99452, 'active')`
  );

  await db.query(
    `INSERT INTO operator_profiles (user_id, trustee_id, status)
     VALUES (99403, 99401, 'active'), (99404, 99402, 'active')`
  );

  await db.query(
    `INSERT INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status)
     VALUES (99401, 99403, 99451, 99401, 'active'), (99402, 99404, 99452, 99402, 'active')`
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
  const response = await axios.post(`${API_URL}/temple-content/drafts`, {
    temple_id: 99451,
    content: {
      description: 'New governed description',
      history: 'New governed history',
      timings: '05:00 AM - 10:00 PM',
      facilities: { parking: true, cloakroom: true },
      rules: 'New governed rules',
      contact_information: { phone: '999', email: 'temple@example.com' },
      announcements: ['Festival queue starts at gate 2'],
      images_metadata: [{ caption: 'Main entrance', alt: 'Temple entrance' }],
      ...content
    }
  }, { headers: headersFor(users.operatorA) });
  return response.data.data;
}

async function run() {
  console.log('Starting Phase 6 content governance tests...');
  await setup();

  try {
    const draft = await createDraft();
    if (draft.status !== 'DRAFT') throw new Error('Draft was not created in DRAFT status');
    console.log('PASS: operator can create draft');

    await axios.put(`${API_URL}/temple-content/drafts/${draft.id}`, {
      content: { rules: 'Updated draft rules' }
    }, { headers: headersFor(users.operatorA) });

    const submitResponse = await axios.post(`${API_URL}/temple-content/drafts/${draft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    const requestId = submitResponse.data.data.requestId;
    console.log('PASS: operator can edit and submit draft');

    const queue = await axios.get(`${API_URL}/temple-content/review-queue`, {
      headers: headersFor(users.trusteeA)
    });
    if (!queue.data.data.some((item) => Number(item.id) === Number(draft.id))) {
      throw new Error('Trustee review queue did not include submitted content draft');
    }

    const adminQueue = await axios.get(`${API_URL}/temple-content/review-queue`, {
      headers: headersFor(users.admin)
    });
    if (!adminQueue.data.data.some((item) => Number(item.id) === Number(draft.id))) {
      throw new Error('Super Admin review queue did not include submitted content draft');
    }

    const comparison = await axios.get(`${API_URL}/temple-content/drafts/${draft.id}/compare`, {
      headers: headersFor(users.trusteeA)
    });
    if (!comparison.data.data.changes.some((change) => change.field === 'description')) {
      throw new Error('Content comparison did not include description diff');
    }
    console.log('PASS: trustee can review and compare content changes');

    await axios.post(`${API_URL}/temple-content/drafts/${draft.id}/comments`, {
      comment: 'Please verify the new public timings before approval.'
    }, { headers: headersFor(users.trusteeA) });
    const draftWorkflowHistory = await axios.get(`${API_URL}/temple-content/drafts/${draft.id}/workflow-history`, {
      headers: headersFor(users.operatorA)
    });
    if (!draftWorkflowHistory.data.data.comments.some((entry) => entry.comment.includes('public timings'))) {
      throw new Error('Temple content workflow comment was not available by draft');
    }
    console.log('PASS: temple content draft workflow comments work');

    await expectHttpFailure('Cross-tenant trustee compare denied', () =>
      axios.get(`${API_URL}/temple-content/drafts/${draft.id}/compare`, {
        headers: headersFor(users.trusteeB)
      })
    );

    await expectHttpFailure('Cross-tenant operator create denied', () =>
      axios.post(`${API_URL}/temple-content/drafts`, {
        temple_id: 99451,
        content: { description: 'Wrong operator' }
      }, { headers: headersFor(users.operatorB) })
    );

    await axios.put(`${API_URL}/temple-content/drafts/${draft.id}/approve`, {
      notes: 'Approved for publishing'
    }, { headers: headersFor(users.trusteeA) });

    const [templeRows] = await db.query('SELECT description, rules FROM temples WHERE id = 99451');
    if (templeRows[0].description !== 'New governed description') {
      throw new Error('Approved content was not published to live temple content');
    }
    if (templeRows[0].rules !== 'Updated draft rules') {
      throw new Error('Approved draft edit was not published');
    }

    const versions = await axios.get(`${API_URL}/temple-content/versions/99451`, {
      headers: headersFor(users.trusteeA)
    });
    if (!versions.data.data.some((row) => row.field_name === 'description' && Number(row.version_number) === 1)) {
      throw new Error('Version history missing approved description change');
    }
    console.log('PASS: trustee approve publishes content and stores versions');

    const publicTemple = await axios.get(`${API_URL}/public/temples/99451`);
    const publicData = publicTemple.data.data;
    if (
      publicData.description !== 'New governed description' ||
      publicData.history !== 'New governed history' ||
      publicData.timings !== '05:00 AM - 10:00 PM' ||
      !publicData.facilities ||
      !publicData.contact_information ||
      !publicData.announcements ||
      !publicData.images_metadata
    ) {
      throw new Error('Public temple API did not expose approved governed content fields');
    }

    const devoteeTemple = await axios.get(`${API_URL}/temples/99451`, {
      headers: headersFor(users.devotee)
    });
    if (devoteeTemple.data.data.rules !== 'Updated draft rules') {
      throw new Error('Devotee temple API did not expose approved governed content fields');
    }
    console.log('PASS: approved governed content is visible to public/devotee APIs');

    const [approvedAuditRows] = await db.query(
      'SELECT action FROM workflow_audit_logs WHERE request_id = ?',
      [requestId]
    );
    if (!approvedAuditRows.some((row) => row.action === 'CONTENT_APPROVED')) {
      throw new Error('CONTENT_APPROVED workflow audit log missing');
    }

    const rejectDraft = await createDraft({ description: 'Reject this description' });
    await axios.post(`${API_URL}/temple-content/drafts/${rejectDraft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    await axios.put(`${API_URL}/temple-content/drafts/${rejectDraft.id}/reject`, {
      reason: 'Needs citation'
    }, { headers: headersFor(users.trusteeA) });
    console.log('PASS: trustee can reject content draft');

    await axios.put(`${API_URL}/temple-content/drafts/${rejectDraft.id}`, {
      content: { description: 'Edited rejected description with citation' }
    }, { headers: headersFor(users.operatorA) });
    const submitRejectedResponse = await axios.post(`${API_URL}/temple-content/drafts/${rejectDraft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    if (!submitRejectedResponse.data.data.requestId || !submitRejectedResponse.data.data.newDraftId) {
      throw new Error('Submitting an edited rejected draft did not resubmit through a new draft/request');
    }
    console.log('PASS: edited rejected drafts can be submitted back into review');

    const rejectedForExplicitResubmit = await createDraft({ description: 'Reject for explicit resubmit' });
    await axios.post(`${API_URL}/temple-content/drafts/${rejectedForExplicitResubmit.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    await axios.put(`${API_URL}/temple-content/drafts/${rejectedForExplicitResubmit.id}/reject`, {
      reason: 'Needs explicit resubmit'
    }, { headers: headersFor(users.trusteeA) });
    const resubmitResponse = await axios.post(`${API_URL}/temple-content/drafts/${rejectedForExplicitResubmit.id}/resubmit`, {
      content: { description: 'Resubmitted description with citation' }
    }, { headers: headersFor(users.operatorA) });
    if (!resubmitResponse.data.data.newDraftId) throw new Error('Resubmit did not create a new draft');
    console.log('PASS: operator can resubmit rejected content draft');

    const withdrawDraft = await createDraft({ description: 'Withdraw this description' });
    await axios.post(`${API_URL}/temple-content/drafts/${withdrawDraft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    await axios.patch(`${API_URL}/temple-content/drafts/${withdrawDraft.id}/withdraw`, {}, {
      headers: headersFor(users.operatorA)
    });
    const withdrawn = await axios.get(`${API_URL}/temple-content/drafts/${withdrawDraft.id}`, {
      headers: headersFor(users.operatorA)
    });
    if (withdrawn.data.data.status !== 'WITHDRAWN') throw new Error('Withdraw did not set draft status');
    console.log('PASS: withdraw works');

    const history = await axios.get(`${API_URL}/temple-content/history/99451`, {
      headers: headersFor(users.operatorA)
    });
    if (!history.data.data.drafts.length || !history.data.data.versions.length) {
      throw new Error('Content history did not include drafts and versions');
    }
    console.log('PASS: content history works');

    const [auditRows] = await db.query(
      `SELECT action_type FROM audit_logs
       WHERE entity_type = 'temple_content' AND entity_id = 99451`
    );
    const actionTypes = auditRows.map((row) => row.action_type);
    for (const action of ['CONTENT_CREATED', 'CONTENT_UPDATED', 'CONTENT_SUBMITTED', 'CONTENT_WITHDRAWN', 'CONTENT_RESUBMITTED', 'CONTENT_APPROVED', 'CONTENT_REJECTED']) {
      if (!actionTypes.includes(action)) throw new Error(`${action} platform audit log missing`);
    }
    console.log('PASS: audit logs generated');

    await expectHttpFailure('Devotee RBAC denied', () =>
      axios.post(`${API_URL}/temple-content/drafts`, {
        temple_id: 99451,
        content: { description: 'Nope' }
      }, { headers: headersFor(users.devotee) })
    );
    console.log('PASS: RBAC enforced and cross-tenant access blocked');

    console.log('All Phase 6 content governance tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Phase 6 content governance test failed:', err.response?.data || err.stack || err.message);
    cleanup().finally(() => process.exit(1));
  });
