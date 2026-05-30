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
    { id: 1, name: 'Super Admin', email: 'admin@example.com', role: 'admin', status: 'active', password: 'admin123' },
    { id: 2, name: 'Trustee', email: 'trustee@example.com', role: 'trustee', status: 'active', password: 'trustee123' },
    { id: 3, name: 'Operator', email: 'operator@example.com', role: 'operator', status: 'active', password: 'operator123' },
    { id: 4, name: 'Regular User', email: 'user@example.com', role: 'user', status: 'active', password: 'user123' },
  ],
  temples: [
    { id: 1, name: 'Kedarnath Temple', location: 'Uttarakhand', description: 'Holy Shiva temple.', image: 'https://images.unsplash.com/photo-1590766940554-634a7ed41450?q=80&w=600', created_at: new Date() },
    { id: 2, name: 'Badrinath Temple', location: 'Uttarakhand', description: 'Vishnu temple.', image: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=600', created_at: new Date() },
    { id: 3, name: 'Somnath Temple', location: 'Gujarat', description: 'Jyotirlinga shrine.', image: 'https://images.unsplash.com/photo-1564507592333-c60657eaa0af?q=80&w=600', created_at: new Date() },
  ],
  bookings: [
    { id: 1, user_id: 4, temple_id: 1, room_id: 1, date: '2026-05-15', status: 'confirmed', created_at: new Date() }
  ],
  donations: [
    { id: 1, user_id: 4, temple_id: 2, amount: 1001.00, status: 'success', created_at: new Date() }
  ],
  approvals: [
    { id: 1, temple_id: 1, update_type: 'Profile Update', description: 'Updating temple contact info.', status: 'pending', submitted_by: 3, created_at: new Date() }
  ],
  trustee_applications: [],
  notifications: []
};

const mockDb = {
  query: async (sql, params) => {
    const s = sql.toLowerCase().replace(/\s+/g, ' ');
    
    if (s.includes('from users where email = ?')) {
        const user = MOCK_DATA.users.find(u => u.email === params[0]);
        return [user ? [user] : [], []];
    }

    if (s.includes('select id, role from users where email = ?')) {
        const user = MOCK_DATA.users.find(u => u.email === params[0]);
        return [user ? [{ id: user.id, role: user.role }] : [], []];
    }

    if (s.includes('insert into users')) {
        const newUser = {
            id: MOCK_DATA.users.length + 1,
            name: params[0],
            email: params[1],
            password: params[2],
            role: params[3] || 'user',
            is_verified: true,
            created_at: new Date()
        };
        MOCK_DATA.users.push(newUser);
        return [{ insertId: newUser.id }, []];
    }

    if (s.includes('update users set')) {
        let userId;
        if (s.includes('role = ?, is_verified = true where id = ?')) {
            userId = params[1];
            const user = MOCK_DATA.users.find(u => u.id == userId);
            if (user) {
                user.role = params[0];
                user.is_verified = true;
            }
        } else if (s.includes('name = ?, email = ?, role = ?, status = ?')) {
            userId = params[4];
            const user = MOCK_DATA.users.find(u => u.id == userId);
            if (user) {
                user.name = params[0];
                user.email = params[1];
                user.role = params[2];
                user.status = params[3];
            }
        } else if (s.includes('name = ?, email = ?')) {
            userId = params[2];
            const user = MOCK_DATA.users.find(u => u.id == userId);
            if (user) {
                user.name = params[0];
                user.email = params[1];
            }
        }
        return [{ affectedRows: 1 }, []];
    }

    if (s.includes('insert into trustee_applications')) {
        const newApplication = {
            id: MOCK_DATA.trustee_applications.length + 1,
            applicant_name: params[0],
            email: params[1],
            phone: params[2],
            temple_name: params[3],
            temple_location: params[4],
            registration_number: params[5],
            message: params[6],
            status: 'pending',
            created_at: new Date()
        };
        MOCK_DATA.trustee_applications.push(newApplication);
        return [{ insertId: newApplication.id }, []];
    }

    if (s.includes('from trustee_applications where email = ?')) {
        const rows = MOCK_DATA.trustee_applications.filter(a => a.email === params[0]);
        return [rows.slice(-1), []];
    }

    if (s.includes('from trustee_applications where id = ?')) {
        const application = MOCK_DATA.trustee_applications.find(a => a.id == params[0]);
        return [application ? [application] : [], []];
    }

    if (s.includes('from trustee_applications')) {
        return [MOCK_DATA.trustee_applications, []];
    }

    if (s.includes('update trustee_applications')) {
        const application = MOCK_DATA.trustee_applications.find(a => a.id == params[4]);
        if (application) {
            application.status = params[0];
            application.review_notes = params[1];
            application.reviewed_by = params[2];
            application.activated_user_id = params[3] || application.activated_user_id;
            application.reviewed_at = new Date();
        }
        return [{ affectedRows: application ? 1 : 0 }, []];
    }

    if (s.includes('insert into temples')) {
        const newTemple = { 
            id: MOCK_DATA.temples.length + 1, 
            name: params[0], 
            location: params[1], 
            description: params[2], 
            image: params[3], 
            created_by: params[4],
            created_at: new Date() 
        };
        MOCK_DATA.temples.push(newTemple);
        return [{ insertId: newTemple.id }, []];
    }
    if (s.includes('update temples set')) {
        const id = params[params.length - 1];
        const temple = MOCK_DATA.temples.find(t => t.id == id);
        if (temple) {
            if (s.includes('name = ?, location = ?, description = ?, image = ?')) {
                temple.name = params[0];
                temple.location = params[1];
                temple.description = params[2];
                temple.image = params[3];
            } else if (s.includes('image = ?')) {
                temple.image = params[0];
            }
        }
        return [{ affectedRows: 1 }, []];
    }
    if (s.includes('from temples')) {
        let result = [...MOCK_DATA.temples];
        if (s.includes('where name like ? or location like ?')) {
            const q = params[0].replace(/%/g, '').toLowerCase();
            result = result.filter(t => t.name.toLowerCase().includes(q) || t.location.toLowerCase().includes(q));
        }
        return [result, []];
    }

    if (s.includes('from bookings')) {
        const result = MOCK_DATA.bookings.map(b => {
            const temple = MOCK_DATA.temples.find(t => t.id == b.temple_id);
            const user = MOCK_DATA.users.find(u => u.id == b.user_id);
            return { ...b, temple_name: temple?.name || 'Unknown', user_name: user?.name || 'Unknown', room_type: 'Classic Room' };
        });
        if (s.includes('where b.user_id = ?')) {
            return [result.filter(b => b.user_id == params[0]), []];
        }
        return [result, []];
    }
    if (s.includes('insert into bookings')) {
        const newBooking = { id: MOCK_DATA.bookings.length + 1, user_id: params[0], temple_id: params[1], date: params[2], room_id: params[3], status: params[4], created_at: new Date() };
        MOCK_DATA.bookings.push(newBooking);
        return [{ insertId: newBooking.id }, []];
    }

    if (s.includes('from donations')) {
        const result = MOCK_DATA.donations.map(d => {
            const temple = MOCK_DATA.temples.find(t => t.id == d.temple_id);
            const user = MOCK_DATA.users.find(u => u.id == d.user_id);
            return { ...d, temple_name: temple?.name || 'Unknown', user_name: user?.name || 'Unknown' };
        });
        if (s.includes('where d.user_id = ?')) {
            return [result.filter(d => d.user_id == params[0]), []];
        }
        return [result, []];
    }
    if (s.includes('insert into donations')) {
        const newDonation = { id: MOCK_DATA.donations.length + 1, user_id: params[0], temple_id: params[1], amount: params[2], status: params[3], created_at: new Date() };
        MOCK_DATA.donations.push(newDonation);
        return [{ insertId: newDonation.id }, []];
    }

    if (s.includes('from approvals')) {
        const result = MOCK_DATA.approvals.map(a => {
            const temple = MOCK_DATA.temples.find(t => t.id == a.temple_id);
            const user = MOCK_DATA.users.find(u => u.id == a.submitted_by);
            return { ...a, temple_name: temple?.name || 'Unknown', submitted_by_name: user?.name || 'Unknown' };
        });
        return [result, []];
    }
    if (s.includes('update approvals set status = ? where id = ?')) {
        const app = MOCK_DATA.approvals.find(a => a.id == params[1]);
        if (app) app.status = params[0];
        return [{ affectedRows: 1 }, []];
    }

    if (s.includes('insert into notifications')) {
        const usesPhase11Schema = s.includes('notification_type');
        const newNotif = usesPhase11Schema
          ? {
              id: MOCK_DATA.notifications.length + 1,
              user_id: params[0],
              title: params[1],
              message: params[2],
              notification_type: params[3],
              related_entity_type: params[4],
              related_entity_id: params[5],
              is_read: false,
              created_at: new Date()
            }
          : {
              id: MOCK_DATA.notifications.length + 1,
              user_id: params[0],
              title: params[2] || 'Notification',
              message: params[1],
              notification_type: params[2],
              type: params[2],
              is_read: false,
              created_at: new Date()
            };
        MOCK_DATA.notifications.push(newNotif);
        return [{ insertId: newNotif.id }, []];
    }
    if (s.includes('update notifications set is_read = ? where id = ? and user_id = ?')) {
        const notification = MOCK_DATA.notifications.find(n => n.id == params[1] && n.user_id == params[2]);
        if (notification) notification.is_read = Boolean(params[0]);
        return [{ affectedRows: notification ? 1 : 0 }, []];
    }
    if (s.includes('update notifications set is_read = true where user_id = ?')) {
        let count = 0;
        for (const notification of MOCK_DATA.notifications) {
            if (notification.user_id == params[0] && !notification.is_read) {
                notification.is_read = true;
                count += 1;
            }
        }
        return [{ affectedRows: count }, []];
    }
    if (s.includes('delete from notifications where id = ? and user_id = ?')) {
        const before = MOCK_DATA.notifications.length;
        MOCK_DATA.notifications = MOCK_DATA.notifications.filter(n => !(n.id == params[0] && n.user_id == params[1]));
        return [{ affectedRows: before - MOCK_DATA.notifications.length }, []];
    }
    if (s.includes('from notifications')) {
        if (s.includes('count')) {
            const count = MOCK_DATA.notifications.filter(n => n.user_id == params[0] && !n.is_read).length;
            return [[{ count }], []];
        }
        if (params && params.length > 0) {
            let rows = MOCK_DATA.notifications.filter(n => n.user_id == params[0] || n.user_id == null);
            if (params.length > 1) rows = rows.filter(n => n.notification_type === params[1]);
            return [rows, []];
        }
        return [MOCK_DATA.notifications, []];
    }

    if (s.includes('count')) {
        if (s.includes('temples')) return [[{ count: MOCK_DATA.temples.length }], []];
        if (s.includes('users')) return [[{ count: MOCK_DATA.users.length }], []];
        if (s.includes('bookings')) return [[{ count: MOCK_DATA.bookings.length }], []];
        return [[{ count: 0 }], []];
    }
    if (s.includes('sum(amount)')) {
        const total = MOCK_DATA.donations.reduce((sum, d) => sum + parseFloat(d.amount), 0);
        return [[{ total }], []];
    }

    if (s.includes('from users')) return [MOCK_DATA.users, []];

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
        console.warn('DB connection failed, using MOCK fallback');
        isMock = true;
        return mockDb.query(args[0], args[1]);
      }
      throw e;
    }
  };
  return promisePool;
};

module.exports = { db: getDb(), rootDb: getDb() };
