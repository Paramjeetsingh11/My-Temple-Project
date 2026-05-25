/**
 * Phase 6B.1 Integration Test Suite
 * Verifies temple ownership, lifecycle, tenant isolation, transfer, and audit logs.
 */
require('dotenv').config();
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');
const templeController = require('./controllers/templeController');
const TenantAccessModel = require('./models/tenantAccessModel');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const users = {
  admin: { id: 99600, email: 'phase6b1_admin@example.com', role: 'SUPER_ADMIN' },
  trusteeA: { id: 99601, email: 'phase6b1_trustee_a@example.com', role: 'TRUSTEE' },
  trusteeB: { id: 99602, email: 'phase6b1_trustee_b@example.com', role: 'TRUSTEE' },
  operator: { id: 99603, email: 'phase6b1_operator@example.com', role: 'OPERATOR' }
};

const tokenFor = (user) => jwt.sign(user, JWT_SECRET, { expiresIn: '1h' });
const lifecycleStatus = (status) => ({
  draft: 'DRAFT',
  pending_review: 'PENDING_APPROVAL',
  published: 'ACTIVE',
  archived: 'ARCHIVED'
}[String(status || '').toLowerCase()] || status);

const req = ({ user, params = {}, body = {}, query = {} }) => ({
  user,
  params,
  body,
  query,
  header: (name) => name === 'Authorization' ? `Bearer ${tokenFor(user)}` : null
});

const res = () => {
  const output = {};
  output.status = (code) => {
    output.statusCode = code;
    return output;
  };
  output.json = (body) => {
    output.body = body;
    return output;
  };
  return output;
};

async function step(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error.message);
    process.exit(1);
  }
}

async function cleanup() {
  await db.query('DELETE FROM operator_assignments WHERE trustee_id IN (99601, 99602) OR operator_id = 99603');
  await db.query('DELETE FROM operator_profiles WHERE user_id = 99603 OR trustee_id IN (99601, 99602)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99601, 99602) OR temple_id BETWEEN 99650 AND 99680');
  await db.query('DELETE FROM audit_logs WHERE actor_id IN (99600, 99601, 99602, 99603) OR entity_id BETWEEN 99650 AND 99680');
  await db.query('DELETE FROM temples WHERE id BETWEEN 99650 AND 99680 OR owner_trustee_id IN (99601, 99602)');
  await db.query('DELETE FROM users WHERE id IN (99600, 99601, 99602, 99603)');
}

async function run() {
  console.log('Starting Phase 6B.1 tests...');
  await cleanup();

  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES
     (99600, 'Phase 6B1 Admin', 'phase6b1_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1),
     (99601, 'Trustee A', 'phase6b1_trustee_a@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99602, 'Trustee B', 'phase6b1_trustee_b@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1),
     (99603, 'Operator A', 'phase6b1_operator@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1)`
  );

  let templeAId;
  let templeBId;

  await step('Temple creation assigns owner and DRAFT status', async () => {
    const response = res();
    await templeController.createTemple(req({
      user: users.trusteeA,
      body: { name: 'Phase 6B1 Badrinath', location: 'Uttarakhand', state: 'Uttarakhand', country: 'India' }
    }), response);

    if (response.statusCode !== 201) throw new Error(`Expected 201, got ${response.statusCode}`);
    templeAId = response.body.data.id;

    const [rows] = await db.query('SELECT owner_trustee_id, status FROM temples WHERE id = ?', [templeAId]);
    if (rows[0].owner_trustee_id !== users.trusteeA.id) throw new Error('owner_trustee_id was not set');
    if (lifecycleStatus(rows[0].status) !== 'DRAFT') throw new Error(`Expected DRAFT, got ${rows[0].status}`);
  });

  await step('Second trustee owns a separate temple', async () => {
    const response = res();
    await templeController.createTemple(req({
      user: users.trusteeB,
      body: { name: 'Phase 6B1 Kedarnath', location: 'Uttarakhand' }
    }), response);
    templeBId = response.body.data.id;
    const ownsA = await TenantAccessModel.isTrusteeTempleOwner(users.trusteeA.id, templeAId);
    const ownsB = await TenantAccessModel.isTrusteeTempleOwner(users.trusteeB.id, templeBId);
    if (!ownsA || !ownsB) throw new Error('Trustee ownership lookup failed');
  });

  await step('Trustee cannot view or edit another trustee temple', async () => {
    const viewResponse = res();
    await templeController.getTempleById(req({ user: users.trusteeA, params: { id: templeBId } }), viewResponse);
    if (viewResponse.statusCode !== 403) throw new Error(`Expected view 403, got ${viewResponse.statusCode}`);

    const editResponse = res();
    await templeController.updateTemple(req({
      user: users.trusteeA,
      params: { id: templeBId },
      body: { name: 'Illegal Edit', location: 'Nowhere' }
    }), editResponse);
    if (editResponse.statusCode !== 403) throw new Error(`Expected edit 403, got ${editResponse.statusCode}`);
  });

  await step('Approval workflow moves DRAFT to PENDING_APPROVAL to ACTIVE', async () => {
    const submitResponse = res();
    await templeController.submitTemple(req({ user: users.trusteeA, params: { id: templeAId } }), submitResponse);
    if (submitResponse.body.data.status !== 'PENDING_APPROVAL') throw new Error('Submit did not set PENDING_APPROVAL');

    const approveResponse = res();
    await templeController.approveTemple(req({ user: users.admin, params: { id: templeAId } }), approveResponse);
    if (approveResponse.body.data.status !== 'ACTIVE') throw new Error('Approve did not set ACTIVE');
  });

  await step('Suspension, reactivation, and archive workflow works', async () => {
    const suspendResponse = res();
    await templeController.suspendTemple(req({ user: users.admin, params: { id: templeAId } }), suspendResponse);
    if (suspendResponse.body.data.status !== 'SUSPENDED') throw new Error('Suspend did not set SUSPENDED');

    const reactivateResponse = res();
    await templeController.reactivateTemple(req({ user: users.admin, params: { id: templeAId } }), reactivateResponse);
    if (reactivateResponse.body.data.status !== 'ACTIVE') throw new Error('Reactivate did not set ACTIVE');

    const archiveResponse = res();
    await templeController.archiveTemple(req({ user: users.admin, params: { id: templeAId } }), archiveResponse);
    if (archiveResponse.body.data.status !== 'ARCHIVED') throw new Error('Archive did not set ARCHIVED');
  });

  await step('Operators access only assigned temples', async () => {
    await TenantAccessModel.assignOperator({ trusteeId: users.trusteeB.id, operatorId: users.operator.id, templeId: templeBId });
    const canAssigned = await TenantAccessModel.isOperatorAssigned(users.operator.id, templeBId);
    const canUnassigned = await TenantAccessModel.isOperatorAssigned(users.operator.id, templeAId);
    if (!canAssigned) throw new Error('Operator assignment not active');
    if (canUnassigned) throw new Error('Operator was assigned to a cross-tenant temple');
  });

  await step('Super Admin can transfer ownership and audit it', async () => {
    const transferResponse = res();
    await templeController.transferTemple(req({
      user: users.admin,
      params: { id: templeBId },
      body: { new_owner_trustee_id: users.trusteeA.id }
    }), transferResponse);
    if (transferResponse.body.data.owner_trustee_id !== users.trusteeA.id) throw new Error('Transfer response owner mismatch');

    const trusteeAOwnsTempleB = await TenantAccessModel.isTrusteeTempleOwner(users.trusteeA.id, templeBId);
    const trusteeBOwnsTempleB = await TenantAccessModel.isTrusteeTempleOwner(users.trusteeB.id, templeBId);
    if (!trusteeAOwnsTempleB || trusteeBOwnsTempleB) throw new Error('Ownership transfer isolation failed');
  });

  await step('Audit logs capture all Phase 6B.1 temple events', async () => {
    const [logs] = await db.query(
      `SELECT action_type FROM audit_logs
       WHERE entity_type = 'temple' AND entity_id IN (?, ?)
       ORDER BY created_at ASC`,
      [templeAId, templeBId]
    );
    const actions = logs.map((log) => log.action_type);
    for (const action of [
      'TEMPLE_CREATED',
      'TEMPLE_SUBMITTED',
      'TEMPLE_APPROVED',
      'TEMPLE_SUSPENDED',
      'TEMPLE_REACTIVATED',
      'TEMPLE_ARCHIVED',
      'TEMPLE_TRANSFERRED'
    ]) {
      if (!actions.includes(action)) throw new Error(`${action} audit log missing`);
    }
  });

  await cleanup();
  console.log('All Phase 6B.1 tests passed.');
  process.exit(0);
}

run().catch(async (error) => {
  console.error('Fatal Phase 6B.1 test error:', error);
  await cleanup().catch(() => {});
  process.exit(1);
});
