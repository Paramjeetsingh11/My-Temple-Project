const { db } = require('../config/db');
const AuditService = require('../services/auditService');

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
    const isSuperAdmin = String(req.user.role || '').toUpperCase() === 'SUPER_ADMIN' || req.user.role === 'admin';
    if (!isSuperAdmin && req.user.id != id) {
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized to update this profile' 
      });
    }

    let query = 'UPDATE users SET name = ?, email = ?';
    let params = [name, email];
    let previousRole = null;

    if (isSuperAdmin && role) {
      const [existingRows] = await db.query('SELECT role FROM users WHERE id = ?', [id]);
      previousRole = existingRows[0]?.role || null;
      query += ', role = ?';
      params.push(role);
    }

    query += ' WHERE id = ?';
    params.push(id);

    await db.query(query, params);

    if (isSuperAdmin && role && previousRole && String(previousRole).toUpperCase() !== String(role).toUpperCase()) {
      await AuditService.logAction({
        actorId: req.user.id,
        actorRole: req.user.role,
        actionType: 'PERMISSION_CHANGED',
        entityType: 'user',
        entityId: Number(id),
        metadata: { previousRole, newRole: role }
      });
    }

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
