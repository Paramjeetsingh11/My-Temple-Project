const jwt = require('jsonwebtoken');
const { db } = require('../config/db');

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    
    // MVP Mock logic: normally you'd hash the password and compare
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const user = users[0];
    if (user.password !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const payload = {
      id: user.id,
      role: user.role
    };
    
    const token = jwt.sign(payload, process.env.JWT_SECRET || 'super_secret_jwt_key_123', { expiresIn: '1d' });
    
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.user.id]);
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(users[0]);
  } catch (err) {
    next(err);
  }
};
