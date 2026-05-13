const { db } = require('../config/db');

exports.assignTemple = async (req, res, next) => {
  const { user_id, temple_id, role } = req.body;
  try {
    await db.query(
      'INSERT INTO temple_assignments (user_id, temple_id, assigned_role) VALUES (?, ?, ?)',
      [user_id, temple_id, role]
    );
    res.json({ message: 'Temple assigned successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'This user is already assigned to this temple' });
    }
    next(err);
  }
};

exports.getAssignments = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT ta.*, u.name as user_name, u.email as user_email, t.name as temple_name 
      FROM temple_assignments ta
      JOIN users u ON ta.user_id = u.id
      JOIN temples t ON ta.temple_id = t.id
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.removeAssignment = async (req, res, next) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM temple_assignments WHERE id = ?', [id]);
    res.json({ message: 'Assignment removed' });
  } catch (err) {
    next(err);
  }
};

exports.getMyAssignments = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT ta.*, t.name as temple_name, t.location, t.image
      FROM temple_assignments ta
      JOIN temples t ON ta.temple_id = t.id
      WHERE ta.user_id = ?
    `, [req.user.id]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};
