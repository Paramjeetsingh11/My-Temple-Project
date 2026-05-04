const { db } = require('../config/db');
const { createNotification } = require('./notificationController');

exports.getAllBookings = async (req, res, next) => {
  try {
    let query = `
      SELECT b.*, t.name as temple_name, r.type as room_type, r.price, u.name as user_name
      FROM bookings b
      LEFT JOIN temples t ON b.temple_id = t.id
      LEFT JOIN rooms r ON b.room_id = r.id
      LEFT JOIN users u ON b.user_id = u.id
    `;
    let params = [];

    if (req.user.role !== 'admin') {
      query += ' WHERE b.user_id = ?';
      params.push(req.user.id);
    }

    query += ' ORDER BY b.date DESC';
    const [bookings] = await db.query(query, params);
    res.json(bookings);
  } catch (err) {
    next(err);
  }
};

exports.createBooking = async (req, res, next) => {
  try {
    const { temple_id, date, room_id } = req.body;
    
    // Check for existing booking for the same room and date
    const [existing] = await db.query(
      'SELECT * FROM bookings WHERE room_id = ? AND date = ? AND status != "cancelled"',
      [room_id, date]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: 'Room already booked for this date' });
    }

    const [result] = await db.query(
      'INSERT INTO bookings (user_id, temple_id, date, room_id, status) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, temple_id, date, room_id, 'pending']
    );

    // Trigger notification
    await createNotification(req.user.id, `Booking for ${date} has been submitted and is pending approval.`, 'booking');

    res.status(201).json({ id: result.insertId, temple_id, date, room_id, status: 'pending' });
  } catch (err) {
    next(err);
  }
};
