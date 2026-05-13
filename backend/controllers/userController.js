const { db } = require('../config/db');

exports.getAllUsers = async (req, res) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role, created_at FROM users');
    res.json({
      success: true,
      message: "Users retrieved successfully",
      data: users
    });
  } catch (err) {
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch users', 
      error: err.message 
    });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role } = req.body;

    // RBAC: Only admin can change roles. Users can only change their own name/email.
    if (req.user.role !== 'admin' && req.user.id != id) {
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized to update this profile' 
      });
    }

    let query = 'UPDATE users SET name = ?, email = ?';
    let params = [name, email];

    if (req.user.role === 'admin' && role) {
      query += ', role = ?';
      params.push(role);
    }

    query += ' WHERE id = ?';
    params.push(id);

    await db.query(query, params);
    res.json({ 
      success: true,
      message: 'User updated successfully' 
    });
  } catch (err) {
    res.status(500).json({ 
      success: false,
      message: 'Failed to update user', 
      error: err.message 
    });
  }
};
