require('dotenv').config();
const mysql = require('mysql2');

const config = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool;
let isMock = false;

const MOCK_DATA = {
  users: [
    { id: 1, name: 'Super Admin', email: 'admin@example.com', role: 'admin', status: 'active' },
    { id: 2, name: 'Trustee', email: 'trustee@example.com', role: 'trustee', status: 'active' },
    { id: 3, name: 'Operator', email: 'operator@example.com', role: 'operator', status: 'active' },
    { id: 4, name: 'Regular User', email: 'user@example.com', role: 'user', status: 'active' },
  ],
  temples: [
    { id: 1, name: 'Kedarnath Temple', location: 'Uttarakhand', description: 'Holy Shiva temple.', image: 'https://example.com/k.jpg' },
    { id: 2, name: 'Badrinath Temple', location: 'Uttarakhand', description: 'Vishnu temple.', image: 'https://example.com/b.jpg' },
    { id: 3, name: 'Somnath Temple', location: 'Gujarat', description: 'Jyotirlinga shrine.', image: 'https://example.com/s.jpg' },
  ],
  bookings: [{ id: 1, user_id: 4, temple_id: 1, status: 'confirmed' }],
  donations: [{ id: 1, user_id: 4, temple_id: 2, amount: 1001.00, status: 'success' }],
  approvals: [{ id: 1, temple_id: 1, status: 'pending', temple_name: 'Kedarnath' }]
};

const mockDb = {
  query: async (sql) => {
    const s = sql.toLowerCase();
    console.log('[MOCK DB] Query:', s.substring(0, 50));
    
    // Check for counts first
    if (s.includes('count')) {
      if (s.includes('temples')) return [[{ count: MOCK_DATA.temples.length }], []];
      if (s.includes('users')) return [[{ count: MOCK_DATA.users.length }], []];
      if (s.includes('bookings')) return [[{ count: MOCK_DATA.bookings.length }], []];
      return [[{ count: 0 }], []];
    }
    if (s.includes('sum(amount)')) {
      return [[{ total: 1001 }], []];
    }
    
    // Table selects
    if (s.includes('from users')) return [MOCK_DATA.users, []];
    if (s.includes('from temples')) return [MOCK_DATA.temples, []];
    if (s.includes('from bookings')) return [MOCK_DATA.bookings, []];
    if (s.includes('from donations')) return [MOCK_DATA.donations, []];
    if (s.includes('from approvals')) return [MOCK_DATA.approvals, []];
    
    return [[], []];
  }
};

const getDb = () => {
  if (!pool) {
    pool = mysql.createPool(config);
  }
  const promisePool = pool.promise();
  const originalQuery = promisePool.query.bind(promisePool);
  
  promisePool.query = async (...args) => {
    if (isMock) return mockDb.query(args[0]);
    try {
      return await originalQuery(...args);
    } catch (e) {
      if (e.code === 'ER_ACCESS_DENIED_ERROR' || e.code === 'ECONNREFUSED' || e.code === 'ER_BAD_DB_ERROR') {
        console.error('DB Error, switching to MOCK');
        isMock = true;
        return mockDb.query(args[0]);
      }
      throw e;
    }
  };
  return promisePool;
};

module.exports = { db: getDb(), rootDb: getDb() };
