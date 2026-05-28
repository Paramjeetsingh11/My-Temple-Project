/**
 * Phase 7 — Aarti Management Governance Test Suite
 * Tests: Draft creation, submission, approval, rejection, withdraw, resubmit,
 *        version history, conflict validation, RBAC enforcement.
 *
 * Run: node test-phase7-aarti.js
 */

require('dotenv').config();
const BASE_URL = process.env.TEST_API_URL || 'http://localhost:5000/api';

let operatorToken = '';
let trusteeToken = '';
let superAdminToken = '';
let createdDraftId = null;
let secondDraftId = null;
let approvedAartiId = null;
let testTempleId = null;
let lifecycleSlot = { start_time: '04:30', end_time: '05:30' };
let rejectionSlot = { start_time: '20:00', end_time: '21:00' };
let directSlot = { start_time: '22:00', end_time: '23:00' };

const PASS = '\x1b[32m✓ PASS\x1b[0m';
const FAIL = '\x1b[31m✗ FAIL\x1b[0m';
const INFO = '\x1b[36mℹ INFO\x1b[0m';
const WARN = '\x1b[33m⚠ WARN\x1b[0m';

let passed = 0;
let failed = 0;
let warnings = 0;

async function req(method, path, body = null, token = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${path}`, opts);
  let data;
  try { data = await res.json(); } catch { data = {}; }
  return { status: res.status, data };
}

function test(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  ${PASS}  ${name}`);
  } else {
    failed++;
    console.log(`  ${FAIL}  ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function info(msg) { console.log(`  ${INFO}  ${msg}`); }
function warn(msg) { warnings++; console.log(`  ${WARN}  ${msg}`); }
function section(title) { console.log(`\n\x1b[1m━━━ ${title} ━━━\x1b[0m`); }

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function minutesToTime(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

function findFreeSlot(existing, preferredStart, duration = 45, used = []) {
  const occupied = existing
    .map((item) => [timeToMinutes(item.start_time), timeToMinutes(item.end_time)])
    .filter(([start, end]) => start !== null && end !== null && end > start);
  const usedRanges = used.map((slot) => [timeToMinutes(slot.start_time), timeToMinutes(slot.end_time)]);
  const preferred = timeToMinutes(preferredStart) ?? 300;

  for (let offset = 0; offset < 24 * 60; offset += 15) {
    const start = (preferred + offset) % (24 * 60);
    const end = start + duration;
    if (end > 24 * 60) continue;
    const conflictsLive = occupied.some(([busyStart, busyEnd]) => overlaps(start, end, busyStart, busyEnd));
    const conflictsUsed = usedRanges.some(([usedStart, usedEnd]) => overlaps(start, end, usedStart, usedEnd));
    if (!conflictsLive && !conflictsUsed) {
      return { start_time: minutesToTime(start), end_time: minutesToTime(end) };
    }
  }

  throw new Error('No free aarti time slot found for repeatable Phase 7 validation');
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 1 — Authentication
// ─────────────────────────────────────────────────────────────────────────────
async function testAuth() {
  section('1. Authentication — Obtain tokens for all roles');

  // Super Admin
  const sa = await req('POST', '/auth/login', { email: process.env.TEST_SUPERADMIN_EMAIL || 'admin@tirtha.com', password: process.env.TEST_SUPERADMIN_PASS || 'Admin@123', isAdmin: true });
  test('Super Admin login returns 200', sa.status === 200);
  superAdminToken = sa.data?.token || sa.data?.data?.token || '';
  test('Super Admin token received', !!superAdminToken);

  // Trustee
  const tr = await req('POST', '/auth/login', { email: process.env.TEST_TRUSTEE_EMAIL || 'trustee@tirtha.com', password: process.env.TEST_TRUSTEE_PASS || 'Trustee@123', isAdmin: true });
  test('Trustee login returns 200', tr.status === 200, JSON.stringify(tr.data));
  trusteeToken = tr.data?.token || tr.data?.data?.token || '';
  test('Trustee token received', !!trusteeToken);

  // Operator
  const op = await req('POST', '/auth/login', { email: process.env.TEST_OPERATOR_EMAIL || 'operator@tirtha.com', password: process.env.TEST_OPERATOR_PASS || 'Operator@123', isAdmin: true });
  test('Operator login returns 200', op.status === 200, JSON.stringify(op.data));
  operatorToken = op.data?.token || op.data?.data?.token || '';
  test('Operator token received', !!operatorToken);
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 2 — Temple Fixture
// ─────────────────────────────────────────────────────────────────────────────
async function testTempleFixture() {
  section('2. Temple Fixture — Obtain assigned temple for operator');
  const r = await req('GET', '/operator/temples', null, operatorToken);
  test('GET /operator/temples returns 200', r.status === 200);
  const temples = Array.isArray(r.data) ? r.data : (r.data?.data ?? []);
  if (temples.length > 0) {
    testTempleId = temples[0].id;
    info(`Using temple ID: ${testTempleId} (${temples[0].name})`);
    test('Temple ID obtained', !!testTempleId);

    const schedules = await req('GET', `/aarti/temple/${testTempleId}`);
    const existingAartis = Array.isArray(schedules.data?.data) ? schedules.data.data : (Array.isArray(schedules.data) ? schedules.data : []);
    lifecycleSlot = findFreeSlot(existingAartis, '04:30', 45);
    rejectionSlot = findFreeSlot(existingAartis, '20:00', 45, [lifecycleSlot]);
    directSlot = findFreeSlot(existingAartis, '22:00', 45, [lifecycleSlot, rejectionSlot]);
    info(`Using free slots: lifecycle ${lifecycleSlot.start_time}-${lifecycleSlot.end_time}, rejection ${rejectionSlot.start_time}-${rejectionSlot.end_time}, direct ${directSlot.start_time}-${directSlot.end_time}`);
  } else {
    warn('No temples assigned to operator. Draft creation tests will be skipped.');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 3 — Public API (no auth)
// ─────────────────────────────────────────────────────────────────────────────
async function testPublicAPI() {
  section('3. Public API — Unauthenticated access');
  const r = await req('GET', `/aarti/temple/1`);
  test('GET /aarti/temple/:id is public (200 or 404)', [200, 404].includes(r.status));

  const pubR = await req('GET', `/public/temples/1/aarti`);
  test('GET /public/temples/:id/aarti is public (200 or 404)', [200, 404].includes(pubR.status));
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 4 — RBAC Guards
// ─────────────────────────────────────────────────────────────────────────────
async function testRBAC() {
  section('4. RBAC — Unauthenticated and wrong-role access');

  // Unauthenticated draft actions
  const r1 = await req('POST', '/aarti/999/submit');
  test('POST /aarti/:id/submit without token returns 401', r1.status === 401);

  const r2 = await req('POST', '/aarti/999/approve');
  test('POST /aarti/:id/approve without token returns 401', r2.status === 401);

  const r3 = await req('GET', '/aarti/drafts/my');
  test('GET /aarti/drafts/my without token returns 401', r3.status === 401);

  const r4 = await req('GET', '/aarti/review/queue');
  test('GET /aarti/review/queue without token returns 401', r4.status === 401);

  // Operator cannot access review queue
  if (operatorToken) {
    const r5 = await req('GET', '/aarti/review/queue', null, operatorToken);
    test('Operator cannot access review queue (403)', r5.status === 403);
  }

  // Operator cannot approve
  if (operatorToken) {
    const r6 = await req('POST', '/aarti/999/approve', { notes: 'test' }, operatorToken);
    test('Operator cannot approve draft (403)', r6.status === 403);
  }

  // Trustee cannot access operator drafts queue
  if (trusteeToken) {
    const r7 = await req('GET', '/aarti/drafts/my', null, trusteeToken);
    test('Trustee cannot access operator drafts (403)', r7.status === 403);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 5 — Operator Draft Lifecycle
// ─────────────────────────────────────────────────────────────────────────────
async function testDraftLifecycle() {
  section('5. Operator — Draft Lifecycle (Create → Submit → Withdraw → Resubmit)');
  if (!testTempleId) { warn('Skipping — no assigned temple'); return; }

  // Create draft
  const c = await req('POST', '/aarti', {
    temple_id: testTempleId,
    content: { aarti_name: 'Phase7 Test Aarti', start_time: lifecycleSlot.start_time, end_time: lifecycleSlot.end_time, description: 'Phase 7 automated test' }
  }, operatorToken);
  test('Operator: POST /aarti creates draft (201)', c.status === 201, JSON.stringify(c.data));
  const draft = c.data?.data || c.data;
  createdDraftId = draft?.id;
  test('Draft ID returned', !!createdDraftId);
  test('Draft status is DRAFT', draft?.status === 'DRAFT', `status=${draft?.status}`);

  // Update draft
  if (createdDraftId) {
    const u = await req('PUT', `/aarti/${createdDraftId}`, {
      content: { aarti_name: 'Phase7 Updated Aarti', start_time: lifecycleSlot.start_time, end_time: lifecycleSlot.end_time, description: 'Updated description' }
    }, operatorToken);
    test('Operator: PUT /aarti/:id updates draft (200)', u.status === 200, JSON.stringify(u.data));
  }

  // Get my drafts
  const d = await req('GET', '/aarti/drafts/my', null, operatorToken);
  test('GET /aarti/drafts/my returns 200', d.status === 200);
  const drafts = Array.isArray(d.data) ? d.data : (d.data?.data ?? []);
  test('Drafts list contains created draft', drafts.some(dr => dr.id === createdDraftId));

  // Submit draft
  if (createdDraftId) {
    const s = await req('POST', `/aarti/${createdDraftId}/submit`, null, operatorToken);
    test('POST /aarti/:id/submit submits draft (200)', s.status === 200, JSON.stringify(s.data));
    const result = s.data?.data || s.data;
    test('Submit returns requestId', !!result?.requestId, JSON.stringify(result));
  }

  // Cannot submit again (already SUBMITTED)
  if (createdDraftId) {
    const s2 = await req('POST', `/aarti/${createdDraftId}/submit`, null, operatorToken);
    test('Cannot submit SUBMITTED draft (400)', s2.status === 400, JSON.stringify(s2.data));
  }

  // Withdraw
  if (createdDraftId) {
    const w = await req('PATCH', `/aarti/${createdDraftId}/withdraw`, null, operatorToken);
    test('PATCH /aarti/:id/withdraw withdraws draft (200)', w.status === 200, JSON.stringify(w.data));
  }

  // Re-submit after withdraw
  if (createdDraftId) {
    const rs = await req('POST', `/aarti/${createdDraftId}/submit`, null, operatorToken);
    test('Can re-submit WITHDRAWN draft (200)', rs.status === 200, JSON.stringify(rs.data));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 6 — Trustee Approval
// ─────────────────────────────────────────────────────────────────────────────
async function testTrusteeApproval() {
  section('6. Trustee — Review Queue & Approval');
  if (!trusteeToken) { warn('Skipping — no trustee token'); return; }

  // Review queue
  const q = await req('GET', '/aarti/review/queue', null, trusteeToken);
  test('GET /aarti/review/queue returns 200', q.status === 200);
  const queue = Array.isArray(q.data) ? q.data : (q.data?.data ?? []);
  info(`Review queue has ${queue.length} item(s)`);

  if (queue.length > 0 && createdDraftId) {
    // Approve our test draft if it's in the queue
    const ourDraft = queue.find(d => d.id === createdDraftId);
    if (ourDraft) {
      const a = await req('POST', `/aarti/${createdDraftId}/approve`, { notes: 'Approved by Phase7 test' }, trusteeToken);
      test('Trustee: POST /aarti/:id/approve returns 200', a.status === 200, JSON.stringify(a.data));
      const result = a.data?.data || a.data;
      test('Approve returns versionNumber', !!result?.versionNumber, JSON.stringify(result));
      approvedAartiId = result?.aartiId;
      test('Approve returns aartiId', !!approvedAartiId);
    } else {
      warn(`Test draft #${createdDraftId} is not in review queue (may have wrong trustee). Testing with first queue item.`);
      const firstDraft = queue[0];
      info(`Attempting review of draft #${firstDraft.id} (status: ${firstDraft.status})`);
    }
  } else if (!createdDraftId) {
    warn('Skipping approval test — draft was not created');
  } else {
    warn('Skipping approval test — review queue is empty (trustee may not own test temple)');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 7 — Trustee Rejection & Operator Resubmit
// ─────────────────────────────────────────────────────────────────────────────
async function testPublishSynchronization() {
  section('6A. Publishing Synchronization - Approved draft appears live');
  if (!approvedAartiId || !createdDraftId || !testTempleId) {
    warn('Skipping - no approved Aarti from trustee approval test');
    return;
  }

  const liveRes = await req('GET', `/aarti/temple/${testTempleId}`);
  test('Live Schedule API returns 200 after approval', liveRes.status === 200, JSON.stringify(liveRes.data));
  const liveRows = Array.isArray(liveRes.data) ? liveRes.data : (liveRes.data?.data ?? []);
  const liveAarti = liveRows.find((aarti) => Number(aarti.id) === Number(approvedAartiId));
  test('Approved draft appears in Live Schedule immediately', !!liveAarti, `approvedAartiId=${approvedAartiId}`);
  if (liveAarti) {
    test('Live Aarti is active', liveAarti.status === 'active', `status=${liveAarti.status}`);
    test(
      'Live Aarti published_status is published',
      ['PUBLISHED', 'ACTIVE'].includes(String(liveAarti.published_status || '').toUpperCase()),
      `published_status=${liveAarti.published_status}`
    );
    test('Live Aarti temple_id matches draft temple', Number(liveAarti.temple_id) === Number(testTempleId), `temple_id=${liveAarti.temple_id}`);
  }

  const publicRes = await req('GET', `/public/temples/${testTempleId}/aarti`);
  test('Public Aarti API returns 200 after approval', publicRes.status === 200, JSON.stringify(publicRes.data));
  const publicRows = Array.isArray(publicRes.data) ? publicRes.data : (publicRes.data?.data ?? []);
  test(
    'Public Aarti API returns approved Aarti',
    publicRows.some((aarti) => Number(aarti.id) === Number(approvedAartiId)),
    `approvedAartiId=${approvedAartiId}`
  );

  const draftsRes = await req('GET', '/aarti/drafts/my', null, operatorToken);
  test('Operator drafts API returns 200 after approval', draftsRes.status === 200, JSON.stringify(draftsRes.data));
  const drafts = Array.isArray(draftsRes.data) ? draftsRes.data : (draftsRes.data?.data ?? []);
  test(
    'Approved draft is removed from My Drafts',
    !drafts.some((draft) => Number(draft.id) === Number(createdDraftId)),
    `createdDraftId=${createdDraftId}`
  );
}

async function testRejectAndResubmit() {
  section('7. Rejection & Resubmit Cycle');
  if (!testTempleId || !operatorToken || !trusteeToken) { warn('Skipping — prerequisites missing'); return; }

  // 1. Create a second draft
  const c = await req('POST', '/aarti', {
    temple_id: testTempleId,
    content: { aarti_name: 'Phase7 Reject Test', start_time: rejectionSlot.start_time, end_time: rejectionSlot.end_time, description: 'To be rejected' }
  }, operatorToken);
  test('Operator creates second draft (201)', c.status === 201, JSON.stringify(c.data?.message || c.data));
  const d2 = c.data?.data || c.data;
  secondDraftId = d2?.id;

  if (!secondDraftId) { warn('Skipping reject/resubmit — draft #2 not created'); return; }

  // 2. Submit
  const s = await req('POST', `/aarti/${secondDraftId}/submit`, null, operatorToken);
  test('Second draft submitted (200)', s.status === 200, JSON.stringify(s.data));

  // 3. Trustee rejects draft #2 (SUBMITTED -> REJECTED)
  const q1 = await req('GET', '/aarti/review/queue', null, trusteeToken);
  const queue1 = Array.isArray(q1.data) ? q1.data : (q1.data?.data ?? []);
  const toReject1 = queue1.find(d => d.id === secondDraftId);
  if (!toReject1) {
    warn(`Draft #${secondDraftId} not in trustee queue — skipping reject/resubmit`);
    return;
  }
  const rj1 = await req('POST', `/aarti/${secondDraftId}/reject`, { reason: 'Schedule overlaps' }, trusteeToken);
  test('Trustee rejects draft #2 (200)', rj1.status === 200, JSON.stringify(rj1.data));

  // 4. Operator edits draft #2
  const editRes = await req('PUT', `/aarti/${secondDraftId}`, {
    content: { aarti_name: 'Phase7 Revised Aarti V2', start_time: rejectionSlot.start_time, end_time: rejectionSlot.end_time, description: 'Adjusted schedule' }
  }, operatorToken);
  test('Operator edits rejected draft (200)', editRes.status === 200, JSON.stringify(editRes.data));

  // 5. Operator resubmits draft #2 using `/submit` route (REJECTED -> RESUBMITTED)
  const rsub1 = await req('POST', `/aarti/${secondDraftId}/submit`, null, operatorToken);
  test('Operator resubmits rejected draft #2 via /submit (200)', rsub1.status === 200, JSON.stringify(rsub1.data));
  const rsub1Data = rsub1.data?.data || rsub1.data;
  const thirdDraftId = rsub1Data?.newDraftId;
  test('Resubmission returned newDraftId', !!thirdDraftId, JSON.stringify(rsub1Data));

  // 6. Verify draft #2 status is RESUBMITTED and draft #3 status is SUBMITTED
  const myDraftsRes = await req('GET', '/aarti/drafts/my', null, operatorToken);
  const myDrafts = Array.isArray(myDraftsRes.data) ? myDraftsRes.data : (myDraftsRes.data?.data ?? []);
  const draft2 = myDrafts.find(d => d.id === secondDraftId);
  const draft3 = myDrafts.find(d => d.id === thirdDraftId);
  test('Old draft #2 status is RESUBMITTED', draft2?.status === 'RESUBMITTED', `status=${draft2?.status}`);
  test('New draft #3 status is SUBMITTED', draft3?.status === 'SUBMITTED', `status=${draft3?.status}`);

  if (!thirdDraftId) return;

  // 7. Trustee rejects draft #3 (RESUBMITTED -> REJECTED workflow validation)
  const q2 = await req('GET', '/aarti/review/queue', null, trusteeToken);
  const queue2 = Array.isArray(q2.data) ? q2.data : (q2.data?.data ?? []);
  const toReject2 = queue2.find(d => d.id === thirdDraftId);
  test('Trustee review queue contains draft #3', !!toReject2);
  
  if (toReject2) {
    const rj2 = await req('POST', `/aarti/${thirdDraftId}/reject`, { reason: 'Incorrect timing format' }, trusteeToken);
    test('Trustee rejects draft #3 (200)', rj2.status === 200, JSON.stringify(rj2.data));
  }

  // 8. Operator edits draft #3
  const editRes3 = await req('PUT', `/aarti/${thirdDraftId}`, {
    content: { aarti_name: 'Phase7 Revised Aarti V3', start_time: rejectionSlot.start_time, end_time: rejectionSlot.end_time, description: 'Final timings' }
  }, operatorToken);
  test('Operator edits rejected draft #3 (200)', editRes3.status === 200, JSON.stringify(editRes3.data));

  // 9. Operator resubmits draft #3 using `/submit` route (REJECTED -> RESUBMITTED)
  const rsub2 = await req('POST', `/aarti/${thirdDraftId}/submit`, null, operatorToken);
  test('Operator resubmits rejected draft #3 via /submit (200)', rsub2.status === 200, JSON.stringify(rsub2.data));
  const rsub2Data = rsub2.data?.data || rsub2.data;
  const fourthDraftId = rsub2Data?.newDraftId;
  test('Resubmission of draft #3 returned fourthDraftId', !!fourthDraftId, JSON.stringify(rsub2Data));

  if (!fourthDraftId) return;

  // 10. Trustee approves draft #4 (RESUBMITTED -> APPROVED workflow validation)
  const q3 = await req('GET', '/aarti/review/queue', null, trusteeToken);
  const queue3 = Array.isArray(q3.data) ? q3.data : (q3.data?.data ?? []);
  const toApprove = queue3.find(d => d.id === fourthDraftId);
  test('Trustee review queue contains draft #4', !!toApprove);

  if (toApprove) {
    const appRes = await req('POST', `/aarti/${fourthDraftId}/approve`, { notes: 'Approved after two resubmissions' }, trusteeToken);
    test('Trustee approves draft #4 (200)', appRes.status === 200, JSON.stringify(appRes.data));
    
    // Store the approved aarti ID so version history checks run on it
    const appData = appRes.data?.data || appRes.data;
    if (appData?.aartiId) {
      approvedAartiId = appData.aartiId;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 8 — Version History
// ─────────────────────────────────────────────────────────────────────────────
async function testVersionHistory() {
  section('8. Version History & Audit Trail');
  if (!approvedAartiId) { warn('Skipping — no approved aarti to check versions for'); return; }

  const v = await req('GET', `/aarti/${approvedAartiId}/versions`, null, superAdminToken);
  test('GET /aarti/:id/versions returns 200', v.status === 200, JSON.stringify(v.data));
  const versions = Array.isArray(v.data?.data) ? v.data.data : (Array.isArray(v.data) ? v.data : []);
  test('Version history has at least 1 entry', versions.length >= 1, `count=${versions.length}`);
  if (versions[0]) {
    test('Version has version_number field', typeof versions[0].version_number === 'number');
    test('Version has previous_value field', 'previous_value' in versions[0]);
    test('Version has new_value field', 'new_value' in versions[0]);
    test('Version has approved_by field', !!versions[0].approved_by);
  }

  const h = await req('GET', `/aarti/${approvedAartiId}/history`, null, superAdminToken);
  test('GET /aarti/:id/history returns 200', h.status === 200);
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 9 — Schedule Conflict Validation
// ─────────────────────────────────────────────────────────────────────────────
async function testConflictValidation() {
  section('9. Schedule Conflict Validation');
  if (!testTempleId || !operatorToken) { warn('Skipping — prerequisites missing'); return; }
  if (!approvedAartiId) { warn('Skipping — no approved aarti to conflict with'); return; }

  const conflictStart = minutesToTime(timeToMinutes(lifecycleSlot.start_time) + 5);
  const conflictEnd = minutesToTime(timeToMinutes(lifecycleSlot.end_time) - 5);

  // Try to create a draft that overlaps with the approved Phase7 Test Aarti.
  const c = await req('POST', '/aarti', {
    temple_id: testTempleId,
    content: { aarti_name: 'Conflict Test Aarti', start_time: conflictStart, end_time: conflictEnd, description: 'Should conflict' }
  }, operatorToken);
  test('Conflicting schedule draft creation returns 400', c.status === 400, JSON.stringify(c.data));
  test('Error message mentions conflict', (c.data?.message || '').toLowerCase().includes('conflict'), c.data?.message);
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 10 — Super Admin Override
// ─────────────────────────────────────────────────────────────────────────────
async function testSuperAdminOverride() {
  section('10. Super Admin — Direct create & delete');
  if (!superAdminToken || !testTempleId) { warn('Skipping — prerequisites missing'); return; }

  // Super Admin can POST directly (no draft workflow)
  const c = await req('POST', '/aarti', {
    temple_id: testTempleId,
    aarti_name: 'SuperAdmin Direct Aarti',
    start_time: directSlot.start_time,
    end_time: directSlot.end_time,
    description: 'Direct create by super admin'
  }, superAdminToken);
  test('Super Admin: direct aarti creation (201)', c.status === 201, JSON.stringify(c.data));
  const newAartiId = c.data?.data?.id || c.data?.data;

  if (newAartiId) {
    // Delete it
    const del = await req('DELETE', `/aarti/${newAartiId}`, null, superAdminToken);
    test('Super Admin: delete aarti (200)', del.status === 200, JSON.stringify(del.data));
  } else {
    warn('Direct aarti ID not found in response; skipping delete test');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 11 — Regression: Existing Phase 5/6 functionality intact
// ─────────────────────────────────────────────────────────────────────────────
async function testRegression() {
  section('11. Regression — Existing Workflow Engine & Temple Content Governance');

  // Workflow routes still alive
  if (superAdminToken) {
    const wf = await req('GET', '/workflow/all', null, superAdminToken);
    test('GET /workflow/all returns 200 or 403', [200, 403].includes(wf.status), `status=${wf.status}`);
  }

  // Temple content drafts route intact
  if (operatorToken) {
    const tc = await req('GET', '/temple-content/drafts/mine', null, operatorToken);
    test('GET /temple-content/drafts/mine returns 200 or 403', [200, 403].includes(tc.status));
  }

  // Content submissions route intact
  if (operatorToken) {
    const cs = await req('GET', '/content-submissions/mine', null, operatorToken);
    test('GET /content-submissions/mine returns 200 or 403', [200, 403].includes(cs.status));
  }

  // Approvals route intact
  if (trusteeToken) {
    const ap = await req('GET', '/content-submissions/review-queue', null, trusteeToken);
    test('GET /content-submissions/review-queue returns 200', ap.status === 200);
  }

  // Temples route intact
  const t = await req('GET', '/temples', null, superAdminToken);
  test('GET /temples returns 200', t.status === 200);

  // Auth route intact
  const bad = await req('POST', '/auth/login', { email: 'bad@bad.com', password: 'bad' });
  test('POST /auth/login with bad creds returns 400 or 401', [400, 401].includes(bad.status));
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n\x1b[1m\x1b[35m╔══════════════════════════════════════════════════╗');
  console.log('║  PHASE 7 — Aarti Management Governance Test Suite  ║');
  console.log('╚══════════════════════════════════════════════════╝\x1b[0m');
  console.log(`  Base URL: ${BASE_URL}`);
  console.log(`  Time:     ${new Date().toLocaleString()}\n`);

  try {
    await testAuth();
    await testTempleFixture();
    await testPublicAPI();
    await testRBAC();
    await testDraftLifecycle();
    await testTrusteeApproval();
    await testPublishSynchronization();
    await testRejectAndResubmit();
    await testVersionHistory();
    await testConflictValidation();
    await testSuperAdminOverride();
    await testRegression();
  } catch (err) {
    console.error('\n\x1b[31m[FATAL]\x1b[0m Uncaught error:', err.message);
    failed++;
  }

  const total = passed + failed;
  const pct   = total ? Math.round((passed / total) * 100) : 0;
  const color = pct === 100 ? '\x1b[32m' : pct >= 80 ? '\x1b[33m' : '\x1b[31m';

  console.log(`\n\x1b[1m━━━ RESULTS ━━━\x1b[0m`);
  console.log(`  ${color}${passed}/${total} tests passed (${pct}%)\x1b[0m`);
  if (warnings) console.log(`  \x1b[33m${warnings} warning(s)\x1b[0m`);
  console.log();

  if (failed > 0) {
    console.log('\x1b[31m  Some tests failed. Review output above.\x1b[0m\n');
    process.exit(1);
  } else {
    console.log('\x1b[32m  All tests passed. Phase 7 backend is healthy.\x1b[0m\n');
    process.exit(0);
  }
}

main();
