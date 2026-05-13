require('dotenv').config();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

const mockUser = (role) => ({
  id: 1,
  email: `test_${role}@example.com`,
  role: role
});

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
  }
};

async function runTests() {
  console.log('--- Starting RBAC Middleware Tests ---');

  const adminToken = generateToken(mockUser('admin'));
  const trusteeToken = generateToken(mockUser('trustee'));
  const operatorToken = generateToken(mockUser('operator'));
  const userToken = generateToken(mockUser('user'));
  const invalidToken = 'not.a.real.token';

  // 1. verifyToken Tests
  await testMiddleware('verifyToken with valid token', verifyToken, createMockReq(adminToken), 200);
  await testMiddleware('verifyToken with no token', verifyToken, createMockReq(null), 401);
  await testMiddleware('verifyToken with invalid token', verifyToken, createMockReq(invalidToken), 401);

  // 2. adminOnly Tests
  const adminReq = createMockReq(adminToken);
  verifyToken(adminReq, {}, () => {}); // Pre-verify to attach user
  await testMiddleware('adminOnly - Admin User', adminOnly, adminReq, 200);

  const trusteeReqAsAdmin = createMockReq(trusteeToken);
  verifyToken(trusteeReqAsAdmin, {}, () => {});
  await testMiddleware('adminOnly - Trustee User', adminOnly, trusteeReqAsAdmin, 403);

  // 3. trusteeOnly Tests
  const trusteeReq = createMockReq(trusteeToken);
  verifyToken(trusteeReq, {}, () => {});
  await testMiddleware('trusteeOnly - Trustee User', trusteeOnly, trusteeReq, 200);

  const operatorReqAsTrustee = createMockReq(operatorToken);
  verifyToken(operatorReqAsTrustee, {}, () => {});
  await testMiddleware('trusteeOnly - Operator User', trusteeOnly, operatorReqAsTrustee, 403);

  // 4. operatorOnly Tests
  const operatorReq = createMockReq(operatorToken);
  verifyToken(operatorReq, {}, () => {});
  await testMiddleware('operatorOnly - Operator User', operatorOnly, operatorReq, 200);

  const userReqAsOperator = createMockReq(userToken);
  verifyToken(userReqAsOperator, {}, () => {});
  await testMiddleware('operatorOnly - Regular User', operatorOnly, userReqAsOperator, 403);

  console.log('--- RBAC Tests Completed ---');
}

runTests().catch(console.error);
