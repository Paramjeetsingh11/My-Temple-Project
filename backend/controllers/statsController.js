const { db } = require('../config/db');

exports.getStats = async (req, res, next) => {
  try {
    const [templesCount] = await db.query('SELECT COUNT(*) as count FROM temples');
    const [usersCount] = await db.query('SELECT COUNT(*) as count FROM users');
    const [bookingsCount] = await db.query('SELECT COUNT(*) as count FROM bookings');
    const [donationsSum] = await db.query('SELECT SUM(amount) as total FROM donations WHERE status = "success"');

    res.setHeader('X-Debug-Stats', 'true');
    res.json({
      temples: templesCount?.[0]?.count || 0,
      users: usersCount?.[0]?.count || 0,
      bookings: bookingsCount?.[0]?.count || 0,
      donations: donationsSum?.[0]?.total || 0,
      chartData: [
        { name: 'Jan', value: 400 },
        { name: 'Feb', value: 300 },
        { name: 'Mar', value: 200 },
        { name: 'Apr', value: 278 },
        { name: 'May', value: 189 },
      ]
    });
  } catch (err) {
    next(err);
  }
};
