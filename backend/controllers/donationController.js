const { db } = require('../config/db');

exports.getAllDonations = async (req, res, next) => {
  try {
    let query = `
      SELECT d.*, t.name as temple_name, u.name as user_name 
      FROM donations d 
      JOIN temples t ON d.temple_id = t.id 
      JOIN users u ON d.user_id = u.id 
      ORDER BY d.created_at DESC
    `;
    let params = [];
    
    if (req.user.role === 'user') {
      query = `
        SELECT d.*, t.name as temple_name, u.name as user_name 
        FROM donations d 
        JOIN temples t ON d.temple_id = t.id 
        JOIN users u ON d.user_id = u.id 
        WHERE d.user_id = ?
        ORDER BY d.created_at DESC
      `;
      params = [req.user.id];
    }
    
    const [donations] = await db.query(query, params);
    res.json(donations);
  } catch (err) {
    next(err);
  }
};

exports.createDonation = async (req, res, next) => {
  try {
    const { temple_id, amount } = req.body;
    // Simulate successful mock payment
    const [result] = await db.query(
      'INSERT INTO donations (user_id, temple_id, amount, status) VALUES (?, ?, ?, ?)',
      [req.user.id, temple_id, amount, 'success']
    );
    res.status(201).json({ id: result.insertId, user_id: req.user.id, temple_id, amount, status: 'success' });
  } catch (err) {
    next(err);
  }
};
