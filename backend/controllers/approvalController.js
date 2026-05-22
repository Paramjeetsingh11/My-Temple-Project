const { db } = require('../config/db');
const { createNotification } = require('./notificationController');

exports.getAllApprovals = async (req, res, next) => {
  try {
    const [approvals] = await db.query(`
      SELECT a.*, t.name as temple_name, u.name as submitted_by_name 
      FROM approvals a 
      JOIN temples t ON a.temple_id = t.id 
      JOIN users u ON a.submitted_by = u.id 
      ORDER BY a.created_at DESC
    `);
    res.json(approvals);
  } catch (err) {
    next(err);
  }
};

exports.createApproval = async (req, res, next) => {
  try {
    const { temple_id, update_type, description } = req.body;
    const [result] = await db.query(
      'INSERT INTO approvals (temple_id, update_type, description, submitted_by) VALUES (?, ?, ?, ?)',
      [temple_id, update_type, description, req.user.id]
    );
    res.status(201).json({ id: result.insertId, temple_id, update_type, description, status: 'pending' });
  } catch (err) {
    next(err);
  }
};

exports.approve = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [approval] = await db.query('SELECT status, submitted_by FROM approvals WHERE id = ?', [id]);
    
    if (approval.length === 0) return res.status(404).json({ error: 'Approval request not found' });

    let nextStatus = 'admin_approved';
    
    // Workflow: Trustee approves first (if submitted by operator), then Admin
    const userRole = String(req.user.role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      nextStatus = 'trustee_approved';
    } else if (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') {
      nextStatus = 'admin_approved';
    }

    await db.query('UPDATE approvals SET status = ? WHERE id = ?', [nextStatus, id]);
    
    await createNotification(
      approval[0].submitted_by, 
      `Your update request #${id} has been ${nextStatus.replace('_', ' ')}.`, 
      'approval'
    );

    res.json({ success: true, status: nextStatus });
  } catch (err) {
    next(err);
  }
};

exports.reject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [approval] = await db.query('SELECT submitted_by FROM approvals WHERE id = ?', [id]);

    if (approval.length === 0) return res.status(404).json({ error: 'Approval request not found' });

    await db.query('UPDATE approvals SET status = ? WHERE id = ?', ['rejected', id]);

    await createNotification(
      approval[0].submitted_by, 
      `Your update request #${id} has been rejected by ${req.user.role}.`, 
      'approval'
    );

    res.json({ success: true, status: 'rejected' });
  } catch (err) {
    next(err);
  }
};
