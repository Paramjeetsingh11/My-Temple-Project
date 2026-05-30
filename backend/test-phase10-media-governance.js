/**
 * Phase 10 Media Gallery Governance tests.
 */
require('dotenv').config();
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99300, email: 'phase10_media_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99301, email: 'phase10_media_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99302, email: 'phase10_media_trustee_b@example.com', role: 'TRUSTEE' },
  operatorA: { id: 99303, email: 'phase10_media_operator_a@example.com', role: 'OPERATOR' },
  operatorB: { id: 99304, email: 'phase10_media_operator_b@example.com', role: 'OPERATOR' },
  devotee: { id: 99305, email: 'phase10_media_devotee@example.com', role: 'DEVOTEE' }
};

const tokenFor = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const headersFor = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

async function cleanup() {
  const [requestRows] = await db.query(
    'SELECT id FROM approval_requests WHERE submitted_by IN (99303, 99304) OR assigned_trustee_id IN (99301, 99302)'
  ).catch(() => [[]]);
  const requestIds = requestRows.map((row) => row.id);

  await db.query('DELETE FROM media_versions WHERE temple_id IN (99351, 99352)').catch(() => {});
  await db.query('DELETE FROM media_drafts WHERE temple_id IN (99351, 99352)').catch(() => {});
  await db.query('DELETE FROM media_assets WHERE temple_id IN (99351, 99352)').catch(() => {});
  if (requestIds.length > 0) {
    await db.query('DELETE FROM workflow_comments WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_actions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM workflow_audit_logs WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM content_submissions WHERE request_id IN (?)', [requestIds]).catch(() => {});
    await db.query('DELETE FROM approval_requests WHERE id IN (?)', [requestIds]).catch(() => {});
  }
  await db.query('DELETE FROM audit_logs WHERE user_id BETWEEN 99300 AND 99310 OR entity_id IN (99351, 99352)').catch(() => {});
  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (99301, 99302) OR operator_id IN (99303, 99304)');
  await db.query('DELETE FROM operator_profiles WHERE user_id IN (99303, 99304)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99301, 99302) OR temple_id IN (99351, 99352)');
  await db.query('DELETE FROM temples WHERE id IN (99351, 99352)');
  await db.query('DELETE FROM users WHERE id BETWEEN 99300 AND 99310');
}

async function setup() {
  await cleanup();
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99300, 'Phase 10 Media Admin', 'phase10_media_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99301, 'Phase 10 Media Trustee A', 'phase10_media_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99302, 'Phase 10 Media Trustee B', 'phase10_media_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99303, 'Phase 10 Media Operator A', 'phase10_media_operator_a@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99304, 'Phase 10 Media Operator B', 'phase10_media_operator_b@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1),
     (99305, 'Phase 10 Media Devotee', 'phase10_media_devotee@example.com', 'DEVOTEE', 'hash', 1, 'ACTIVE', 1)`
  );
  await db.query(
    `INSERT INTO temples (id, name, location, description, status, visibility, owner_trustee_id)
     VALUES
     (99351, 'Phase 10 Media Temple A', 'Location A', 'Media temple A', 'published', 'public', 99301),
     (99352, 'Phase 10 Media Temple B', 'Location B', 'Media temple B', 'published', 'public', 99302)`
  );
  await db.query(
    `INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status)
     VALUES (99301, 99351, 'active'), (99302, 99352, 'active')`
  );
  await db.query(
    `INSERT INTO operator_profiles (user_id, trustee_id, status)
     VALUES (99303, 99301, 'active'), (99304, 99302, 'active')`
  );
  await db.query(
    `INSERT INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status)
     VALUES (99301, 99303, 99351, 99301, 'active'), (99302, 99304, 99352, 99302, 'active')`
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

async function createDraft(overrides = {}) {
  const response = await axios.post(`${API_URL}/media`, {
    temple_id: 99351,
    file_url: `https://example.com/media-${Date.now()}.jpg`,
    file_type: 'image/jpeg',
    media_type: 'GALLERY_PHOTO',
    title: 'Governed Gallery Photo',
    description: 'Photo awaiting trustee review',
    tags: ['gallery', 'phase10'],
    ...overrides
  }, { headers: headersFor(users.operatorA) });
  return response.data.data;
}

async function run() {
  console.log('Starting Phase 10 media governance tests...');
  await setup();

  try {
    const draft = await createDraft();
    if (draft.status !== 'DRAFT') throw new Error('Media draft was not created in DRAFT status');
    console.log('PASS: operator can upload media draft');

    await axios.put(`${API_URL}/media/${draft.id}`, {
      title: 'Updated Governed Gallery Photo',
      description: 'Updated metadata before submission'
    }, { headers: headersFor(users.operatorA) });

    const submitResponse = await axios.post(`${API_URL}/media/${draft.id}/submit`, {}, {
      headers: headersFor(users.operatorA)
    });
    const requestId = submitResponse.data.data.requestId;
    console.log('PASS: operator can edit metadata and submit');

    const queue = await axios.get(`${API_URL}/media/review/queue`, { headers: headersFor(users.trusteeA) });
    if (!queue.data.data.some((item) => Number(item.id) === Number(draft.id))) {
      throw new Error('Trustee review queue did not include submitted media draft');
    }
    const adminQueue = await axios.get(`${API_URL}/media/review/queue`, { headers: headersFor(users.admin) });
    if (!adminQueue.data.data.some((item) => Number(item.id) === Number(draft.id))) {
      throw new Error('Super Admin media review queue did not include submitted draft');
    }

    const comparison = await axios.get(`${API_URL}/media/${draft.id}/compare`, { headers: headersFor(users.trusteeA) });
    if (!comparison.data.data.changes.some((change) => change.field === 'title')) {
      throw new Error('Media comparison did not include title metadata');
    }
    console.log('PASS: trustee can review and compare metadata');

    await axios.post(`${API_URL}/content-submissions/${requestId}/comments`, {
      comment: 'Please verify the image crop before approval.'
    }, { headers: headersFor(users.trusteeA) });

    await expectHttpFailure('Cross-tenant trustee compare denied', () =>
      axios.get(`${API_URL}/media/${draft.id}/compare`, { headers: headersFor(users.trusteeB) })
    );
    await expectHttpFailure('Cross-tenant operator create denied', () =>
      axios.post(`${API_URL}/media`, {
        temple_id: 99351,
        file_url: 'https://example.com/wrong.jpg',
        title: 'Wrong tenant'
      }, { headers: headersFor(users.operatorB) })
    );

    const approveResponse = await axios.post(`${API_URL}/media/${draft.id}/approve`, {
      notes: 'Approved for public gallery'
    }, { headers: headersFor(users.trusteeA) });
    const mediaId = approveResponse.data.data.mediaId;
    if (!mediaId) throw new Error('Media approval did not return mediaId');

    const versions = await axios.get(`${API_URL}/media/${mediaId}/versions`, {
      headers: headersFor(users.trusteeA)
    });
    if (!versions.data.data.some((row) => Number(row.version_number) === 1)) {
      throw new Error('Media version history missing approved version');
    }
    const comments = await axios.get(`${API_URL}/media/${mediaId}/comments`, {
      headers: headersFor(users.trusteeA)
    });
    if (!comments.data.data.some((entry) => entry.comment.includes('image crop'))) {
      throw new Error('Media workflow comments were not linked to published media');
    }
    console.log('PASS: approve publishes media, versions, and comments');

    const publicGallery = await axios.get(`${API_URL}/public/temples/99351/gallery`);
    if (!publicGallery.data.data.some((item) => Number(item.id) === Number(mediaId))) {
      throw new Error('Public gallery API did not include approved media');
    }
    const publishedContent = await axios.get(`${API_URL}/published-content`, {
      headers: headersFor(users.trusteeA)
    });
    if (!publishedContent.data.data.media.some((item) => Number(item.id) === Number(mediaId))) {
      throw new Error('Published Content API did not include approved media');
    }
    console.log('PASS: published content and public gallery integrations work');

    const rejectDraft = await createDraft({ title: 'Reject This Media' });
    await axios.post(`${API_URL}/media/${rejectDraft.id}/submit`, {}, { headers: headersFor(users.operatorA) });
    await axios.post(`${API_URL}/media/${rejectDraft.id}/reject`, { reason: 'Needs better title' }, { headers: headersFor(users.trusteeA) });
    console.log('PASS: trustee can reject media draft');

    await axios.put(`${API_URL}/media/${rejectDraft.id}`, {
      title: 'Resubmitted Better Media'
    }, { headers: headersFor(users.operatorA) });
    const submitRejected = await axios.post(`${API_URL}/media/${rejectDraft.id}/submit`, {}, { headers: headersFor(users.operatorA) });
    if (!submitRejected.data.data.newDraftId) throw new Error('Submitting rejected media draft did not resubmit');
    console.log('PASS: rejected media draft can be edited and submitted back to review');

    const withdrawDraft = await createDraft({ title: 'Withdraw This Media' });
    await axios.post(`${API_URL}/media/${withdrawDraft.id}/submit`, {}, { headers: headersFor(users.operatorA) });
    await axios.patch(`${API_URL}/media/${withdrawDraft.id}/withdraw`, {}, { headers: headersFor(users.operatorA) });
    const withdrawn = await axios.get(`${API_URL}/media/drafts/${withdrawDraft.id}`, { headers: headersFor(users.operatorA) });
    if (withdrawn.data.data.status !== 'WITHDRAWN') throw new Error('Withdraw did not set media draft status');
    console.log('PASS: withdraw works');

    await expectHttpFailure('Devotee media upload denied', () =>
      axios.post(`${API_URL}/media`, {
        temple_id: 99351,
        file_url: 'https://example.com/nope.jpg'
      }, { headers: headersFor(users.devotee) })
    );

    const [auditRows] = await db.query(
      `SELECT action_type FROM audit_logs WHERE entity_type = 'media' AND entity_id = 99351`
    );
    const actions = auditRows.map((row) => row.action_type);
    for (const action of ['MEDIA_DRAFT_CREATED', 'MEDIA_UPDATED', 'MEDIA_SUBMITTED', 'MEDIA_WITHDRAWN', 'MEDIA_RESUBMITTED', 'MEDIA_APPROVED', 'MEDIA_REJECTED', 'MEDIA_PUBLISHED']) {
      if (!actions.includes(action)) throw new Error(`${action} platform audit log missing`);
    }
    console.log('PASS: RBAC, tenant isolation, and audit logging work');

    console.log('All Phase 10 media governance tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Phase 10 media governance test failed:', err.response?.data || err.stack || err.message);
    cleanup().finally(() => process.exit(1));
  });
