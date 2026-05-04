const { db } = require('../config/db');
const { createNotification } = require('./notificationController');

exports.getAllDonations = async (req, res, next) => {
  try {
    let query = `
      SELECT d.*, t.name as temple_name, u.name as user_name
      FROM donations d
      LEFT JOIN temples t ON d.temple_id = t.id
      LEFT JOIN users u ON d.user_id = u.id
    `;
    let params = [];

    if (req.user.role !== 'admin') {
      query += ' WHERE d.user_id = ?';
      params.push(req.user.id);
    }

    query += ' ORDER BY d.created_at DESC';
    const [donations] = await db.query(query, params);
    res.json(donations);
  } catch (err) {
    next(err);
  }
};

exports.createOrder = async (req, res, next) => {
  try {
    const { amount } = req.body;
    // Mock Razorpay order creation
    const orderId = `order_mock_${Date.now()}`;
    res.json({ id: orderId, amount, currency: 'INR' });
  } catch (err) {
    next(err);
  }
};

exports.createDonation = async (req, res, next) => {
  try {
    const { temple_id, amount, razorpay_order_id } = req.body;
    const [result] = await db.query(
      'INSERT INTO donations (user_id, temple_id, amount, status) VALUES (?, ?, ?, ?)',
      [req.user.id, temple_id, amount, 'success']
    );

    // Trigger notification
    await createNotification(req.user.id, `Thank you for your donation of ₹${amount}.`, 'donation');

    res.status(201).json({ id: result.insertId, temple_id, amount, status: 'success' });
  } catch (err) {
    next(err);
  }
};
