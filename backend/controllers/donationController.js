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

const Razorpay = require('razorpay');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_mock',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'mock_secret',
});

exports.createOrder = async (req, res, next) => {
  try {
    const { amount } = req.body;
    const options = {
      amount: amount * 100, // amount in the smallest currency unit
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
    };
    const order = await razorpay.orders.create(options);
    res.json(order);
  } catch (err) {
    console.error('Razorpay Error:', err);
    res.status(500).json({ error: 'Failed to create payment order', details: err.message });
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
