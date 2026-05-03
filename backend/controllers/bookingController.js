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
    const userId = req.user.id;

    if (!temple_id || !date) {
      return res.status(400).json({ error: 'Temple ID and Date are required' });
    }

    // 1. Prevent past date bookings
    const bookingDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (bookingDate < today) {
      return res.status(400).json({ error: 'Cannot book for a past date' });
    }

    // 2. Check for conflicts
    const [existing] = await db.query(
      'SELECT * FROM bookings WHERE room_id = ? AND date = ? AND status != "cancelled"',
      [room_id, date]
    );

    if (existing && existing.length > 0) {
      return res.status(400).json({ error: 'Room already booked for this date' });
    }

    const [result] = await db.query(
      'INSERT INTO bookings (user_id, temple_id, room_id, date) VALUES (?, ?, ?, ?)',
      [userId, temple_id, room_id, date]
    );

    res.status(201).json({ id: result.insertId, user_id: userId, temple_id, room_id, date, status: 'pending' });
  } catch (err) {
    console.error('Booking Error:', err);
    res.status(500).json({ error: 'Internal server error', details: err.message });
  }
};
