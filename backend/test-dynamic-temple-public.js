/**
 * Dynamic Temple Public/Tenant Architecture Regression
 *
 * Validates that public/devotee temple detail rendering uses DB-backed
 * published temples while trustee/operator tenant isolation remains intact.
 */

require('dotenv').config();
const jwt = require('jsonwebtoken');
const { db } = require('./config/db');

const BASE_URL = process.env.TEST_API_URL || 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123';

let passed = 0;
let failed = 0;

const tokenFor = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '1h' }
);

async function req(path, token = null) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function test(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL: ${name}${detail ? ` - ${detail}` : ''}`);
  }
}

async function getFixtures() {
  const [[publicTemple]] = await db.query(
    `SELECT id, slug
     FROM temples
     WHERE status IN ('published', 'ACTIVE') AND visibility = 'public'
     ORDER BY id ASC
     LIMIT 1`
  );
  const [[privateTemple]] = await db.query(
    `SELECT id, slug
     FROM temples
     WHERE NOT (status IN ('published', 'ACTIVE') AND visibility = 'public')
     ORDER BY id ASC
     LIMIT 1`
  );
  const [[devotee]] = await db.query(
    `SELECT id, email, role
     FROM users
     WHERE UPPER(role) IN ('DEVOTEE', 'USER')
     ORDER BY id ASC
     LIMIT 1`
  );
  const [[trustee]] = await db.query(
    `SELECT id, email, role
     FROM users
     WHERE UPPER(role) = 'TRUSTEE'
     ORDER BY id ASC
     LIMIT 1`
  );
  const [[otherPrivateTemple]] = trustee ? await db.query(
    `SELECT t.id
     FROM temples t
     WHERE NOT (
       t.owner_trustee_id = ?
       OR EXISTS (
         SELECT 1 FROM trustee_temples tt
         WHERE tt.temple_id = t.id
           AND tt.trustee_id = ?
           AND tt.ownership_status IN ('active', 'ACTIVE')
       )
     )
     ORDER BY t.id DESC
     LIMIT 1`,
    [trustee.id, trustee.id]
  ) : [[]];

  return { publicTemple, privateTemple, devotee, trustee, otherPrivateTemple };
}

async function main() {
  console.log('--- Dynamic Temple Public/Tenant Regression ---');
  const { publicTemple, privateTemple, devotee, trustee, otherPrivateTemple } = await getFixtures();

  test('Published public temple fixture exists', !!publicTemple);
  test('Devotee fixture exists', !!devotee);
  test('Trustee fixture exists', !!trustee);
  if (!publicTemple || !devotee || !trustee) process.exit(1);

  const publicList = await req('/temples');
  test('GET /temples public list returns 200', publicList.status === 200, JSON.stringify(publicList.data));
  const publicRows = publicList.data?.data || publicList.data || [];
  test('Public list includes published DB temple', publicRows.some((temple) => Number(temple.id) === Number(publicTemple.id)));
  test('Public list does not expose owner trustee email', publicRows.every((temple) => !('owner_trustee_email' in temple)));

  const publicDetail = await req(`/temples/${publicTemple.id}`);
  test('GET /temples/:id public detail returns 200', publicDetail.status === 200, JSON.stringify(publicDetail.data));
  test('Public detail returns requested temple', Number(publicDetail.data?.data?.id) === Number(publicTemple.id));
  test('Public detail does not expose owner trustee email', !('owner_trustee_email' in (publicDetail.data?.data || {})));

  if (publicTemple.slug) {
    const slugDetail = await req(`/temples/${publicTemple.slug}`);
    test('GET /temples/:slug public detail returns 200', slugDetail.status === 200, JSON.stringify(slugDetail.data));
    test('Slug detail returns requested temple', Number(slugDetail.data?.data?.id) === Number(publicTemple.id));
  }

  const publicAlias = await req(`/public/temples/${publicTemple.id}`);
  test('GET /public/temples/:id returns 200', publicAlias.status === 200, JSON.stringify(publicAlias.data));

  const devoteeToken = tokenFor(devotee);
  const devoteeDetail = await req(`/temples/${publicTemple.id}`, devoteeToken);
  test('Authenticated devotee can load published temple detail', devoteeDetail.status === 200, JSON.stringify(devoteeDetail.data));
  test('Authenticated devotee receives public-safe temple payload', !('owner_trustee_email' in (devoteeDetail.data?.data || {})));

  if (privateTemple) {
    const privatePublic = await req(`/temples/${privateTemple.id}`);
    test('Anonymous user cannot load private/unpublished temple detail', privatePublic.status === 403, JSON.stringify(privatePublic.data));
    const privateDevotee = await req(`/temples/${privateTemple.id}`, devoteeToken);
    test('Devotee cannot load private/unpublished temple detail', privateDevotee.status === 403, JSON.stringify(privateDevotee.data));
  }

  const trusteeToken = tokenFor(trustee);
  const trusteeTemples = await req('/temples/my', trusteeToken);
  test('Trustee owned temples endpoint returns 200', trusteeTemples.status === 200, JSON.stringify(trusteeTemples.data));
  const ownedRows = trusteeTemples.data?.data || trusteeTemples.data || [];
  test('Trustee owned temples are dynamic DB records', Array.isArray(ownedRows) && ownedRows.length > 0);

  if (otherPrivateTemple) {
    const crossTenant = await req(`/temples/${otherPrivateTemple.id}`, trusteeToken);
    test('Trustee cannot load out-of-tenant temple detail', crossTenant.status === 403, JSON.stringify(crossTenant.data));
  }

  console.log(`--- Result: ${passed}/${passed + failed} passed ---`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
