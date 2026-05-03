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
  query: async (sql, params) => {
    const s = sql.toLowerCase();
    // Simple stateful mock for testing
    if (s.includes('insert into bookings')) {
      const newBooking = { id: MOCK_DATA.bookings.length + 1, user_id: params[0], temple_id: params[1], room_id: params[2], date: params[3], status: 'pending' };
      MOCK_DATA.bookings.push(newBooking);
      return [{ insertId: newBooking.id }, []];
    }
    if (s.includes('insert into donations')) {
      const newDonation = { id: MOCK_DATA.donations.length + 1, user_id: params[0], temple_id: params[1], amount: params[2], status: 'success' };
      MOCK_DATA.donations.push(newDonation);
      return [{ insertId: newDonation.id }, []];
    }
    if (s.includes('select * from bookings where room_id = ? and date = ?')) {
      const existing = MOCK_DATA.bookings.filter(b => b.room_id == params[0] && b.date == params[1]);
      return [existing, []];
    }
    if (s.includes('update users set role = ? where id = ?')) {
      const user = MOCK_DATA.users.find(u => u.id == params[1]);
      if (user) user.role = params[0];
      return [{ affectedRows: 1 }, []];
    }
    if (s.includes('update users set name = ?, email = ? where id = ?')) {
      const user = MOCK_DATA.users.find(u => u.id == params[2]);
      if (user) {
        user.name = params[0];
        user.email = params[1];
      }
      return [{ affectedRows: 1 }, []];
    }

    // Check for counts
    if (s.includes('count')) {
      if (s.includes('temples')) return [[{ count: MOCK_DATA.temples.length }], []];
      if (s.includes('users')) return [[{ count: MOCK_DATA.users.length }], []];
      if (s.includes('bookings')) return [[{ count: MOCK_DATA.bookings.length }], []];
      return [[{ count: 0 }], []];
    }
    if (s.includes('sum(amount)')) {
      return [[{ total: MOCK_DATA.donations.reduce((sum, d) => sum + d.amount, 0) }], []];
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
    if (isMock) return mockDb.query(args[0], args[1]);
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
