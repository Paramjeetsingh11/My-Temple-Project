require('dotenv').config();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const seededUsers = {
  admin: { id: 1, email: 'admin@example.com', role: 'admin' },
  SUPER_ADMIN: { id: 1, email: 'admin@example.com', role: 'SUPER_ADMIN' },
  trustee: { id: 2, email: 'trustee@example.com', role: 'trustee' },
  TRUSTEE: { id: 2, email: 'trustee@example.com', role: 'TRUSTEE' },
  operator: { id: 3, email: 'operator@example.com', role: 'operator' },
  user: { id: 4, email: 'user@example.com', role: 'user' }
};

const mockUser = (role) => seededUsers[role];

const generateToken = (user) => jwt.sign(user, JWT_SECRET, { expiresIn: '1h' });

// Mock Express req/res
const createMockReq = (token) => ({
  header: (name) => name === 'Authorization' ? (token ? `Bearer ${token}` : null) : null,
  originalUrl: '/api/test',
  method: 'GET'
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

const { verifyToken, adminOnly, trusteeOnly, operatorOnly } = require('./middleware/roleMiddleware');

const testMiddleware = async (name, middleware, req, expectedStatus) => {
  const res = createMockRes();
  let nextCalled = false;
  const next = () => { nextCalled = true; };

  await middleware(req, res, next);

  const passed = nextCalled ? 200 === expectedStatus : res.statusCode === expectedStatus;
  console.log(`${passed ? '✅' : '❌'} Test: ${name} | Expected: ${expectedStatus} | Got: ${nextCalled ? 200 : res.statusCode}`);
  
  if (!passed) {
      console.log(`   Detail: ${JSON.stringify(res.body)}`);
      throw new Error(`RBAC test failed: ${name}`);
  }
};

async function runTests() {
  console.log('--- Starting RBAC Middleware Tests ---');

  // Verify that both legacy lowercase and uppercase role tokens normalize correctly to standard uppercase
  const adminToken = generateToken(mockUser('admin'));
  const superAdminToken = generateToken(mockUser('SUPER_ADMIN'));
  const trusteeToken = generateToken(mockUser('trustee'));
  const trusteeUpperToken = generateToken(mockUser('TRUSTEE'));
  const operatorToken = generateToken(mockUser('operator'));
  const userToken = generateToken(mockUser('user'));
  const invalidToken = 'not.a.real.token';

  // 1. verifyToken Tests
  await testMiddleware('verifyToken with valid token', verifyToken, createMockReq(adminToken), 200);
  await testMiddleware('verifyToken with no token', verifyToken, createMockReq(null), 401);
  await testMiddleware('verifyToken with invalid token', verifyToken, createMockReq(invalidToken), 401);

  // 2. adminOnly Tests
  const adminReq = createMockReq(superAdminToken);
  await verifyToken(adminReq, createMockRes(), () => {}); // Pre-verify to attach user
  await testMiddleware('adminOnly - SUPER_ADMIN User', adminOnly, adminReq, 200);

  const adminReqLegacy = createMockReq(adminToken);
  await verifyToken(adminReqLegacy, createMockRes(), () => {}); // Pre-verify to attach user
  await testMiddleware('adminOnly - admin (legacy) User', adminOnly, adminReqLegacy, 200);

  const trusteeReqAsAdmin = createMockReq(trusteeUpperToken);
  await verifyToken(trusteeReqAsAdmin, createMockRes(), () => {});
  await testMiddleware('adminOnly - TRUSTEE User', adminOnly, trusteeReqAsAdmin, 403);

  // 3. trusteeOnly Tests
  const trusteeReq = createMockReq(trusteeUpperToken);
  await verifyToken(trusteeReq, createMockRes(), () => {});
  await testMiddleware('trusteeOnly - TRUSTEE User', trusteeOnly, trusteeReq, 200);

  const trusteeReqLegacy = createMockReq(trusteeToken);
  await verifyToken(trusteeReqLegacy, createMockRes(), () => {});
  await testMiddleware('trusteeOnly - trustee (legacy) User', trusteeOnly, trusteeReqLegacy, 200);

  const operatorReqAsTrustee = createMockReq(operatorToken);
  await verifyToken(operatorReqAsTrustee, createMockRes(), () => {});
  await testMiddleware('trusteeOnly - OPERATOR User', trusteeOnly, operatorReqAsTrustee, 403);

  // 4. operatorOnly Tests
  const operatorReq = createMockReq(operatorToken);
  await verifyToken(operatorReq, createMockRes(), () => {});
  await testMiddleware('operatorOnly - OPERATOR User', operatorOnly, operatorReq, 200);

  const userReqAsOperator = createMockReq(userToken);
  await verifyToken(userReqAsOperator, createMockRes(), () => {});
  await testMiddleware('operatorOnly - Regular User', operatorOnly, userReqAsOperator, 403);

  console.log('--- RBAC Tests Completed ---');
}

runTests()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
