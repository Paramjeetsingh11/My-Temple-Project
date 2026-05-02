const { db } = require('../config/db');

exports.getAllBookings = async (req, res, next) => {
  try {
    // If admin/trustee, fetch all. If user, fetch only theirs.
    let query = `
      SELECT b.*, t.name as temple_name, u.name as user_name 
      FROM bookings b 
      JOIN temples t ON b.temple_id = t.id 
      JOIN users u ON b.user_id = u.id 
      ORDER BY b.created_at DESC
    `;
    let params = [];
    
    if (req.user.role === 'user') {
      query = `
        SELECT b.*, t.name as temple_name, u.name as user_name 
        FROM bookings b 
        JOIN temples t ON b.temple_id = t.id 
        JOIN users u ON b.user_id = u.id 
        WHERE b.user_id = ?
        ORDER BY b.created_at DESC
      `;
      params = [req.user.id];
    }
    
    const [bookings] = await db.query(query, params);
    res.json(bookings);
  } catch (err) {
    next(err);
  }
};

exports.createBooking = async (req, res, next) => {
  try {
    const { temple_id, room_id, date } = req.body;
    const [result] = await db.query(
      'INSERT INTO bookings (user_id, temple_id, room_id, date) VALUES (?, ?, ?, ?)',
      [req.user.id, temple_id, room_id || null, date]
    );
    res.status(201).json({ id: result.insertId, user_id: req.user.id, temple_id, room_id, date, status: 'pending' });
  } catch (err) {
    next(err);
  }
};
