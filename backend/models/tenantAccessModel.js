const { db } = require('../config/db');

class TenantAccessModel {
  static async getTrusteeTemples(trusteeId) {
    const [rows] = await db.query(
      `SELECT t.*
       FROM temples t
       JOIN trustee_temples tt ON tt.temple_id = t.id
       WHERE tt.trustee_id = ? AND tt.ownership_status = 'active'
       ORDER BY t.created_at DESC`,
      [trusteeId]
    );
    return rows;
  }

  static async getOperatorTemples(operatorId) {
    const [rows] = await db.query(
      `SELECT t.*, oa.trustee_id
       FROM temples t
       JOIN operator_assignments oa ON oa.temple_id = t.id
       WHERE oa.operator_id = ? AND oa.status = 'active'
       ORDER BY t.created_at DESC`,
      [operatorId]
    );
    return rows;
  }

  static async isTrusteeTempleOwner(trusteeId, templeId) {
    const [rows] = await db.query(
      `SELECT id FROM trustee_temples
       WHERE trustee_id = ? AND temple_id = ? AND ownership_status = 'active'`,
      [trusteeId, templeId]
    );
    return rows.length > 0;
  }

  static async isOperatorAssigned(operatorId, templeId) {
    const [rows] = await db.query(
      `SELECT id FROM operator_assignments
       WHERE operator_id = ? AND temple_id = ? AND status = 'active'`,
      [operatorId, templeId]
    );
    return rows.length > 0;
  }

  static async getTrusteeForTemple(templeId) {
    const [rows] = await db.query(
      `SELECT trustee_id FROM trustee_temples
       WHERE temple_id = ? AND ownership_status = 'active'
       LIMIT 1`,
      [templeId]
    );
    return rows[0] ? rows[0].trustee_id : null;
  }

  static async getOperatorsByTrustee(trusteeId) {
    const [rows] = await db.query(
      `SELECT oa.*, u.name as operator_name, u.email as operator_email, t.name as temple_name
       FROM operator_assignments oa
       JOIN users u ON u.id = oa.operator_id
       JOIN temples t ON t.id = oa.temple_id
       WHERE oa.trustee_id = ? AND oa.status != 'removed'
       ORDER BY oa.created_at DESC`,
      [trusteeId]
    );
    return rows;
  }

  static async getOperatorAssignmentById(assignmentId) {
    const [rows] = await db.query('SELECT * FROM operator_assignments WHERE id = ?', [assignmentId]);
    return rows[0] || null;
  }

  static async updateOperatorAssignmentStatus(assignmentId, status) {
    await db.query('UPDATE operator_assignments SET status = ? WHERE id = ?', [status, assignmentId]);
  }

  static async updateOperatorProfileStatus(operatorId, status, suspendedAt = null) {
    await db.query(
      'UPDATE operator_profiles SET status = ?, suspended_at = ? WHERE user_id = ?',
      [status, suspendedAt, operatorId]
    );
  }

  static async updateUserStatus(userId, status, isActive) {
    await db.query('UPDATE users SET status = ?, is_active = ? WHERE id = ?', [status, isActive, userId]);
  }

  static async assignOperator({ trusteeId, operatorId, templeId }) {
    const ownsTemple = await this.isTrusteeTempleOwner(trusteeId, templeId);
    if (!ownsTemple) {
      throw new Error('Unauthorized: temple does not belong to this trustee ecosystem');
    }

    await db.query(
      `INSERT INTO operator_profiles (user_id, trustee_id, status, invited_by)
       VALUES (?, ?, 'active', ?)
       ON DUPLICATE KEY UPDATE trustee_id = VALUES(trustee_id), status = 'active', invited_by = VALUES(invited_by)`,
      [operatorId, trusteeId, trusteeId]
    );

    const [result] = await db.query(
      `INSERT INTO operator_assignments (trustee_id, operator_id, temple_id, assigned_by, status)
       VALUES (?, ?, ?, ?, 'active')
       ON DUPLICATE KEY UPDATE trustee_id = VALUES(trustee_id), assigned_by = VALUES(assigned_by), status = 'active'`,
      [trusteeId, operatorId, templeId, trusteeId]
    );
    return result.insertId;
  }

  static async removeOperatorAssignment(trusteeId, assignmentId) {
    const [result] = await db.query(
      `UPDATE operator_assignments
       SET status = 'removed'
       WHERE id = ? AND trustee_id = ?`,
      [assignmentId, trusteeId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = TenantAccessModel;
