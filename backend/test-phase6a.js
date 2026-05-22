/**
 * Phase 6A Integration Test Suite
 * Validates:
 * 1. Trustee Assigns Operator (positive)
 * 2. Trustee Assigns Operator to cross-tenant temple (negative, must fail)
 * 3. Operator access to assigned temple (positive, requireOperatorTempleAccess)
 * 4. Operator access to unassigned temple (negative, must fail 403)
 * 5. Trustee suspends Operator (status sync, users.status = SUSPENDED, is_active = false)
 * 6. Suspended operator JWT immediately blocked (returns 403, invalidating active session)
 * 7. Trustee reactivates Operator
 * 8. Trustee cross-tenant suspension attempt (negative, must fail)
 * 9. Platform audit logging captures all operations
 */

require('dotenv').config();
const { db } = require('./config/db');
const jwt = require('jsonwebtoken');
const TenantAccessModel = require('./models/tenantAccessModel');
const { verifyToken, requireTrusteeOwnership, requireOperatorTempleAccess } = require('./middleware/roleMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

// Helpers
const createMockReq = (token, params = {}, body = {}) => ({
  header: (name) => name === 'Authorization' ? (token ? `Bearer ${token}` : null) : null,
  originalUrl: '/api/test',
  method: 'GET',
  params,
  body,
  query: {}
});

const createMockRes = () => {
  const res = {};
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.body = data;
    return res;
  };
  return res;
};

async function testStep(name, fn) {
  try {
    await fn();
    console.log(`✅ Passed: ${name}`);
  } catch (err) {
    console.error(`❌ Failed: ${name}`);
    console.error(`   Error:`, err.message);
    process.exit(1);
  }
}

async function runAllTests() {
  console.log('\n==================================================');
  console.log('   STARTING PHASE 6A INTEGRATION TESTS (AUTO)   ');
  console.log('==================================================\n');

  // ──────────────────────────────────────────────
  // 1. SETUP TEST DATABASE STATE
  // ──────────────────────────────────────────────
  console.log('[Setup] Preparing fresh sandbox state...');
  
  // Clear any existing test records to ensure clean run
  await db.query('DELETE FROM operator_assignments WHERE assigned_by IN (99901, 99902) OR trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM operator_profiles WHERE user_id = 99903 OR trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM temples WHERE id IN (99951, 99952)');
  await db.query('DELETE FROM users WHERE id IN (99900, 99901, 99902, 99903)');
  await db.query('DELETE FROM audit_logs WHERE actor_id IN (99900, 99901, 99902, 99903)');

  // Insert Users
  // Super Admin
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES (99900, 'Test Admin', 'test_admin@example.com', 'SUPER_ADMIN', 'hash', 1, 'ACTIVE', 1)`
  );
  // Trustee 1
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES (99901, 'Test Trustee 1', 'test_trustee1@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1)`
  );
  // Trustee 2
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES (99902, 'Test Trustee 2', 'test_trustee2@example.com', 'TRUSTEE', 'hash', 1, 'ACTIVE', 1)`
  );
  // Operator
  await db.query(
    `INSERT INTO users (id, name, email, role, password, is_verified, status, is_active)
     VALUES (99903, 'Test Operator', 'test_operator@example.com', 'OPERATOR', 'hash', 1, 'ACTIVE', 1)`
  );

  // Insert Temples — status must match ENUM('draft','pending_review','published','archived')
  // Temple 1
  await db.query(
    `INSERT INTO temples (id, name, location, description, status)
     VALUES (99951, 'Ecosystem Temple 1', 'Location 1', 'Desc 1', 'published')`
  );
  // Temple 2
  await db.query(
    `INSERT INTO temples (id, name, location, description, status)
     VALUES (99952, 'Cross Tenant Temple 2', 'Location 2', 'Desc 2', 'published')`
  );

  // Establish Trustee Ownerships
  await db.query('INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status) VALUES (99901, 99951, "active")');
  await db.query('INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status) VALUES (99902, 99952, "active")');

  // Generate standard JWTs
  const trustee1Token = jwt.sign({ id: 99901, email: 'test_trustee1@example.com', role: 'TRUSTEE' }, JWT_SECRET);
  const trustee2Token = jwt.sign({ id: 99902, email: 'test_trustee2@example.com', role: 'TRUSTEE' }, JWT_SECRET);
  const operatorToken = jwt.sign({ id: 99903, email: 'test_operator@example.com', role: 'OPERATOR' }, JWT_SECRET);

  console.log('[Setup] Test sandbox environment ready.\n');

  // ──────────────────────────────────────────────
  // 2. RUN TESTS
  // ──────────────────────────────────────────────

  await testStep('Case 1: Trustee 1 assigns Operator to Temple 1 (Ecosystem match)', async () => {
    const assignmentId = await TenantAccessModel.assignOperator({
      trusteeId: 99901,
      operatorId: 99903,
      templeId: 99951
    });

    if (!assignmentId) throw new Error('Assignment ID not generated');
    
    // Verify database entries
    const [opRows] = await db.query('SELECT * FROM operator_profiles WHERE user_id = 99903');
    if (opRows.length === 0 || opRows[0].status !== 'active') {
      throw new Error('Operator profile not updated to active');
    }
    
    const [assignRows] = await db.query('SELECT * FROM operator_assignments WHERE operator_id = 99903 AND temple_id = 99951');
    if (assignRows.length === 0 || assignRows[0].status !== 'active') {
      throw new Error('Operator assignment not updated to active');
    }
  });

  await testStep('Case 2: Trustee 1 tries to assign Operator to Temple 2 (Cross-Tenant negative test)', async () => {
    try {
      await TenantAccessModel.assignOperator({
        trusteeId: 99901,
        operatorId: 99903,
        templeId: 99952 // Owned by Trustee 2
      });
      throw new Error('Ecosystem isolation breach: allowed trustee to assign operator to external temple');
    } catch (err) {
      if (!err.message.includes('Unauthorized: temple does not belong to this trustee ecosystem')) {
        throw err;
      }
    }
  });

  await testStep('Case 3: Operator accesses assigned Temple 1 (requireOperatorTempleAccess positive test)', async () => {
    const req = createMockReq(operatorToken, { id: 99951 });
    const res = createMockRes();
    let nextCalled = false;

    // Run auth middleware first to parse user
    await verifyToken(req, res, () => {});
    await requireOperatorTempleAccess(req, res, () => {
      nextCalled = true;
    });

    if (!nextCalled) {
      throw new Error(`Access denied for assigned temple. Code: ${res.statusCode}, Body: ${JSON.stringify(res.body)}`);
    }
  });

  await testStep('Case 4: Operator accesses unassigned Temple 2 (requireOperatorTempleAccess negative test)', async () => {
    const req = createMockReq(operatorToken, { id: 99952 });
    const res = createMockRes();
    let nextCalled = false;

    await verifyToken(req, res, () => {});
    await requireOperatorTempleAccess(req, res, () => {
      nextCalled = true;
    });

    if (nextCalled) {
      throw new Error('Ecosystem isolation breach: operator accessed unassigned temple');
    }
    if (res.statusCode !== 403) {
      throw new Error(`Expected 403 but got ${res.statusCode}`);
    }
  });

  await testStep('Case 5: Trustee 1 suspends the Operator', async () => {
    const trusteeController = require('./controllers/trusteeController');
    const req = {
      user: { id: 99901, email: 'test_trustee1@example.com', role: 'TRUSTEE' },
      params: { id: 99903 }
    };
    const res = createMockRes();

    await trusteeController.suspendOperator(req, res);

    if (res.statusCode && res.statusCode !== 200) {
      throw new Error(`Suspension failed: ${JSON.stringify(res.body)}`);
    }

    // Verify user table update
    const [userRows] = await db.query('SELECT status, is_active FROM users WHERE id = 99903');
    if (userRows[0].status !== 'SUSPENDED' || userRows[0].is_active !== 0) {
      throw new Error('User table did not sync to SUSPENDED status');
    }

    // Verify operator profiles update
    const [profileRows] = await db.query('SELECT status, suspended_at FROM operator_profiles WHERE user_id = 99903');
    if (profileRows[0].status !== 'inactive' || !profileRows[0].suspended_at) {
      throw new Error('Operator profile did not sync to inactive or suspended_at is null');
    }

    // Verify assignments are inactive
    const [assignRows] = await db.query('SELECT status FROM operator_assignments WHERE operator_id = 99903');
    if (assignRows[0].status !== 'inactive') {
      throw new Error('Operator assignment was not inactivated');
    }
  });

  await testStep('Case 6: Suspended operator session immediately blocked on API call (Session Invalidation)', async () => {
    const req = createMockReq(operatorToken, { id: 99951 });
    const res = createMockRes();
    let nextCalled = false;

    // verifyToken should block suspended users immediately
    await verifyToken(req, res, () => {
      nextCalled = true;
    });

    if (nextCalled) {
      throw new Error('Security breach: suspended user token allowed to bypass verifyToken middleware');
    }
    if (res.statusCode !== 403) {
      throw new Error(`Expected 403 for suspended token but got ${res.statusCode}`);
    }
    if (res.body?.error !== 'Account suspended') {
      throw new Error(`Expected error body "Account suspended" but got: ${JSON.stringify(res.body)}`);
    }
  });

  await testStep('Case 7: Trustee 1 reactivates the Operator', async () => {
    const trusteeController = require('./controllers/trusteeController');
    const req = {
      user: { id: 99901, email: 'test_trustee1@example.com', role: 'TRUSTEE' },
      params: { id: 99903 }
    };
    const res = createMockRes();

    await trusteeController.reactivateOperator(req, res);

    if (res.statusCode && res.statusCode !== 200) {
      throw new Error(`Reactivation failed: ${JSON.stringify(res.body)}`);
    }

    // Verify user table update
    const [userRows] = await db.query('SELECT status, is_active FROM users WHERE id = 99903');
    if (userRows[0].status !== 'ACTIVE' || userRows[0].is_active !== 1) {
      throw new Error('User table did not sync to ACTIVE status');
    }

    // Verify operator profiles update
    const [profileRows] = await db.query('SELECT status, suspended_at FROM operator_profiles WHERE user_id = 99903');
    if (profileRows[0].status !== 'active' || profileRows[0].suspended_at !== null) {
      throw new Error('Operator profile did not sync to active or suspended_at is not null');
    }

    // Verify assignments are active
    const [assignRows] = await db.query('SELECT status FROM operator_assignments WHERE operator_id = 99903');
    if (assignRows[0].status !== 'active') {
      throw new Error('Operator assignment was not reactivated');
    }
  });

  await testStep('Case 8: Trustee 2 attempts cross-tenant suspension of Trustee 1 operator', async () => {
    const trusteeController = require('./controllers/trusteeController');
    const req = {
      user: { id: 99902, email: 'test_trustee2@example.com', role: 'TRUSTEE' }, // Trustee 2
      params: { id: 99903 } // Operator in Trustee 1's ecosystem
    };
    const res = createMockRes();

    await trusteeController.suspendOperator(req, res);

    if (res.statusCode !== 403) {
      throw new Error(`Expected 403 cross-tenant denial, but got status ${res.statusCode || 200}`);
    }
  });

  await testStep('Case 9: Platform audit logs captured all privileged actions correctly', async () => {
    const AuditService = require('./services/auditService');
    const logs = await AuditService.getLogs({ actorId: 99901 });

    if (logs.length < 2) {
      throw new Error(`Expected at least 2 audit logs for Trustee 1, but found: ${logs.length}`);
    }

    const suspensionLog = logs.find(l => l.action_type === 'OPERATOR_SUSPENDED');
    const reactivationLog = logs.find(l => l.action_type === 'OPERATOR_REACTIVATED');

    if (!suspensionLog) throw new Error('OPERATOR_SUSPENDED audit log not found');
    if (!reactivationLog) throw new Error('OPERATOR_REACTIVATED audit log not found');

    if (suspensionLog.actor_role !== 'TRUSTEE' || suspensionLog.entity_type !== 'operator' || suspensionLog.entity_id !== 99903) {
      throw new Error(`Invalid suspension log data: ${JSON.stringify(suspensionLog)}`);
    }
    if (reactivationLog.actor_role !== 'TRUSTEE' || reactivationLog.entity_type !== 'operator' || reactivationLog.entity_id !== 99903) {
      throw new Error(`Invalid reactivation log data: ${JSON.stringify(reactivationLog)}`);
    }
  });

  // ──────────────────────────────────────────────
  // 3. TEARDOWN / CLEANUP
  // ──────────────────────────────────────────────
  console.log('\n[Teardown] Cleaning up test sandbox state...');
  await db.query('DELETE FROM operator_assignments WHERE assigned_by IN (99901, 99902) OR trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM operator_profiles WHERE user_id = 99903 OR trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM trustee_temples WHERE trustee_id IN (99901, 99902)');
  await db.query('DELETE FROM temples WHERE id IN (99951, 99952)');
  await db.query('DELETE FROM users WHERE id IN (99900, 99901, 99902, 99903)');
  await db.query('DELETE FROM audit_logs WHERE actor_id IN (99900, 99901, 99902, 99903)');

  console.log('\n==================================================');
  console.log('   ALL PHASE 6A TESTS PASSED SUCCESSFULLY!       ');
  console.log('==================================================\n');
  process.exit(0);
}

runAllTests().catch(err => {
  console.error('Fatal Test Run Error:', err);
  process.exit(1);
});
