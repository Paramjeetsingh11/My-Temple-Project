const { db } = require('../config/db');
const { createNotification } = require('./notificationController');
const Razorpay = require('razorpay');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_mock',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'mock_secret',
});

exports.getAllDonations = async (req, res, next) => {
  try {
    const { role, id: userId } = req.user;
    
    let query = `
      SELECT d.*, t.name as temple_name, u.name as user_name
      FROM donations d
      LEFT JOIN temples t ON d.temple_id = t.id
      LEFT JOIN users u ON d.user_id = u.id
    `;
    let params = [];
    let conditions = [];

    // Role-based filtering
    const userRole = String(role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      conditions.push('d.temple_id IN (SELECT temple_id FROM trustee_temples WHERE trustee_id = ? AND ownership_status = "active")');
      params.push(userId);
    } else if (userRole === 'OPERATOR') {
      conditions.push('d.temple_id IN (SELECT temple_id FROM operator_assignments WHERE operator_id = ? AND status = "active")');
      params.push(userId);
    } else if (userRole === 'DEVOTEE' || userRole === 'USER') {
      conditions.push('d.user_id = ?');
      params.push(userId);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY d.created_at DESC';
    const [donations] = await db.query(query, params);
    
    res.json({
      success: true,
      message: "Donations retrieved successfully",
      data: donations
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch donations",
      error: err.message
    });
  }
};

exports.createOrder = async (req, res, next) => {
  try {
    const { amount } = req.body;
    const options = {
      amount: amount * 100,
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
    };
    const order = await razorpay.orders.create(options);
    res.json(order); // Razorpay order object is returned as is for their frontend SDK
  } catch (err) {
    res.status(500).json({ 
      success: false,
      message: 'Failed to create payment order', 
      error: err.message 
    });
  }
};

exports.createDonation = async (req, res, next) => {
  try {
    const { temple_id, amount } = req.body;
    const [result] = await db.query(
      'INSERT INTO donations (user_id, temple_id, amount, status) VALUES (?, ?, ?, ?)',
      [req.user.id, temple_id, amount, 'success']
    );

    try {
      await createNotification(req.user.id, `Thank you for your donation of ₹${amount}.`, 'donation');
    } catch (notifErr) {
      console.warn('[NOTIF ERROR] Failed to send donation notification:', notifErr.message);
    }

    res.status(201).json({ 
      success: true,
      message: "Donation recorded successfully",
      data: { id: result.insertId, temple_id, amount, status: 'success' } 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to record donation",
      error: err.message
    });
  }
};
