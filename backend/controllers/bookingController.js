const { db } = require('../config/db');
const { createNotification } = require('./notificationController');

exports.getAllBookings = async (req, res, next) => {
  try {
    const { role, id: userId } = req.user;
    
    let query = `
      SELECT b.*, t.name as temple_name, r.type as room_type, r.price, u.name as user_name
      FROM bookings b
      LEFT JOIN temples t ON b.temple_id = t.id
      LEFT JOIN rooms r ON b.room_id = r.id
      LEFT JOIN users u ON b.user_id = u.id
    `;
    let params = [];
    let conditions = [];

    // Role-based filtering
    const userRole = String(role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      conditions.push('b.temple_id IN (SELECT temple_id FROM trustee_temples WHERE trustee_id = ? AND ownership_status = "active")');
      params.push(userId);
    } else if (userRole === 'OPERATOR') {
      conditions.push('b.temple_id IN (SELECT temple_id FROM operator_assignments WHERE operator_id = ? AND status = "active")');
      params.push(userId);
    } else if (userRole === 'DEVOTEE' || userRole === 'USER') {
      conditions.push('b.user_id = ?');
      params.push(userId);
    }
    // 'admin' (SUPER_ADMIN) sees all

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY b.date DESC';
    const [bookings] = await db.query(query, params);
    
    res.json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch bookings",
      error: err.message
    });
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
      return res.status(400).json({ 
        success: false, 
        message: 'Room already booked for this date' 
      });
    }

    const [result] = await db.query(
      'INSERT INTO bookings (user_id, temple_id, date, room_id, status) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, temple_id, date, room_id, 'pending']
    );

    // Trigger notification
    try {
      await createNotification(req.user.id, `Booking for ${date} has been submitted and is pending approval.`, 'booking');
    } catch (notifErr) {
      console.warn('[NOTIF ERROR] Failed to send booking notification:', notifErr.message);
    }

    res.status(201).json({ 
      success: true,
      message: "Booking submitted successfully",
      data: { id: result.insertId, temple_id, date, room_id, status: 'pending' } 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to create booking",
      error: err.message
    });
  }
};
