const { db } = require('../config/db');

class AssignmentModel {
  static async createAssignment(data) {
    const { temple_id, user_id, assigned_role } = data;
    const [result] = await db.query(
      'INSERT INTO temple_assignments (temple_id, user_id, assigned_role) VALUES (?, ?, ?)',
      [temple_id, user_id, assigned_role]
    );
    return result.insertId;
  }

  static async getAssignments() {
    const [rows] = await db.query(
      `SELECT a.*, t.name as temple_name, u.name as user_name, u.email as user_email, u.role as user_role 
       FROM temple_assignments a 
       JOIN temples t ON a.temple_id = t.id 
       JOIN users u ON a.user_id = u.id 
       ORDER BY a.created_at DESC`
    );
    return rows;
  }

  static async getAssignmentById(id) {
    const [rows] = await db.query('SELECT * FROM temple_assignments WHERE id = ?', [id]);
    return rows[0];
  }

  static async updateAssignment(id, data) {
    const { temple_id, user_id, assigned_role } = data;
    await db.query(
      'UPDATE temple_assignments SET temple_id = ?, user_id = ?, assigned_role = ? WHERE id = ?',
      [temple_id, user_id, assigned_role, id]
    );
    return true;
  }

  static async deleteAssignment(id) {
    await db.query('DELETE FROM temple_assignments WHERE id = ?', [id]);
    return true;
  }

  static async getAssignmentsByUser(userId) {
    const [rows] = await db.query(
      `SELECT a.*, t.name as temple_name 
       FROM temple_assignments a 
       JOIN temples t ON a.temple_id = t.id 
       WHERE a.user_id = ?`,
      [userId]
    );
    return rows;
  }

  static async getTrusteeForTemple(templeId) {
    const [rows] = await db.query(
      'SELECT user_id FROM temple_assignments WHERE temple_id = ? AND assigned_role = "trustee" LIMIT 1',
      [templeId]
    );
    return rows[0] ? rows[0].user_id : null;
  }

  static async isOperatorAssigned(userId, templeId) {
    const [rows] = await db.query(
      'SELECT id FROM temple_assignments WHERE user_id = ? AND temple_id = ? AND assigned_role = "operator"',
      [userId, templeId]
    );
    return rows.length > 0;
  }

  static async isTrusteeAssigned(userId, templeId) {
    const [rows] = await db.query(
      'SELECT id FROM temple_assignments WHERE user_id = ? AND temple_id = ? AND assigned_role = "trustee"',
      [userId, templeId]
    );
    return rows.length > 0;
  }
}

module.exports = AssignmentModel;
