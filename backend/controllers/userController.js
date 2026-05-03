const { db } = require('../config/db');

exports.getAllUsers = async (req, res) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role, status FROM users');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users', details: err.message });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, status } = req.body;

    // RBAC: Only admin can change roles/status. Users can only change their own name/email.
    if (req.user.role !== 'admin' && req.user.id != id) {
      return res.status(403).json({ error: 'Unauthorized to update this profile' });
    }

    let query = 'UPDATE users SET name = ?, email = ?';
    let params = [name, email];

    if (req.user.role === 'admin') {
      query += ', role = ?, status = ?';
      params.push(role, status);
    }

    query += ' WHERE id = ?';
    params.push(id);

    await db.query(query, params);
    res.json({ message: 'User updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user', details: err.message });
  }
};
