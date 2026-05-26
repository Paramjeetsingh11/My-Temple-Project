require('dotenv').config();
const axios = require('axios');
const { db } = require('./config/db');

const API_URL = 'http://localhost:5000/api';
const TEST_PREFIX = `Coordinate Validation ${Date.now()}`;

async function cleanup() {
  const [rows] = await db.query(
    'SELECT id FROM temples WHERE name LIKE ?',
    [`${TEST_PREFIX}%`]
  );
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return;

  await db.query(`DELETE FROM trustee_temples WHERE temple_id IN (${ids.map(() => '?').join(',')})`, ids);
  await db.query(`DELETE FROM audit_logs WHERE entity_type = 'temple' AND entity_id IN (${ids.map(() => '?').join(',')})`, ids).catch(() => {});
  await db.query(`DELETE FROM temples WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
}

async function loginTrustee() {
  const response = await axios.post(`${API_URL}/auth/login`, {
    email: 'trustee@example.com',
    password: 'trustee123',
    isAdmin: true
  });
  return response.data.token;
}

async function createTemple(token, suffix, coordinates) {
  return axios.post(`${API_URL}/temples`, {
    name: `${TEST_PREFIX} ${suffix}`,
    location: 'Validation Sandbox',
    ...coordinates
  }, {
    headers: { Authorization: `Bearer ${token}` }
  });
}

async function assertStoredCoordinates(templeId, expectedLatitude, expectedLongitude) {
  const [rows] = await db.query(
    'SELECT latitude, longitude FROM temples WHERE id = ?',
    [templeId]
  );
  if (!rows.length) throw new Error(`Temple ${templeId} was not created`);

  const latitude = rows[0].latitude === null ? null : Number(rows[0].latitude);
  const longitude = rows[0].longitude === null ? null : Number(rows[0].longitude);

  if (latitude !== expectedLatitude) {
    throw new Error(`Expected latitude ${expectedLatitude}, got ${rows[0].latitude}`);
  }
  if (longitude !== expectedLongitude) {
    throw new Error(`Expected longitude ${expectedLongitude}, got ${rows[0].longitude}`);
  }
}

async function expectValidationError(action, expectedMessage) {
  try {
    await action();
    throw new Error(`Expected validation error: ${expectedMessage}`);
  } catch (error) {
    const status = error.response?.status;
    const message = error.response?.data?.message || error.response?.data?.error || '';
    if (status !== 400 || message !== expectedMessage) {
      throw new Error(`Expected 400 "${expectedMessage}", got ${status} "${message}"`);
    }
  }
}

async function run() {
  console.log('Starting temple coordinate validation tests...');
  await cleanup();

  try {
    const token = await loginTrustee();

    const blankResponse = await createTemple(token, 'Blank Coordinates', {
      latitude: '',
      longitude: ''
    });
    await assertStoredCoordinates(blankResponse.data.data.id, null, null);
    console.log('PASS: blank coordinates are stored as NULL');

    const numericResponse = await createTemple(token, 'Numeric Coordinates', {
      latitude: '18.5204',
      longitude: '73.8567'
    });
    await assertStoredCoordinates(numericResponse.data.data.id, 18.5204, 73.8567);
    console.log('PASS: numeric coordinates are stored correctly');

    await expectValidationError(
      () => createTemple(token, 'Invalid Latitude', { latitude: 'abc', longitude: '' }),
      'Latitude must be a valid number'
    );
    console.log('PASS: invalid latitude is rejected');

    await expectValidationError(
      () => createTemple(token, 'Invalid Longitude', { latitude: '', longitude: 'xyz' }),
      'Longitude must be a valid number'
    );
    console.log('PASS: invalid longitude is rejected');

    console.log('All temple coordinate validation tests passed.');
  } finally {
    await cleanup();
  }
}

run()
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error('Temple coordinate validation tests failed:', error.message);
    await cleanup().catch(() => {});
    process.exit(1);
  });
