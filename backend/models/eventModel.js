const { db } = require('../config/db');

class EventModel {
  static async getAll() {
    const [rows] = await db.query(
      `SELECT e.*, t.name AS temple_name
       FROM events e
       JOIN temples t ON t.id = e.temple_id
       WHERE COALESCE(e.is_deleted, 0) = 0
       ORDER BY e.date ASC, e.id ASC`
    );
    return rows;
  }

  static async getByTemple(templeId) {
    const [rows] = await db.query(
      `SELECT *
       FROM events
       WHERE temple_id = ?
         AND COALESCE(is_deleted, 0) = 0
         AND UPPER(COALESCE(published_status, 'PUBLISHED')) IN ('PUBLISHED', 'ACTIVE')
       ORDER BY date ASC, id ASC`,
      [templeId]
    );
    return rows;
  }

  static async getByTempleForAdmin(templeId) {
    const [rows] = await db.query(
      `SELECT *
       FROM events
       WHERE temple_id = ?
         AND COALESCE(is_deleted, 0) = 0
       ORDER BY date ASC, id ASC`,
      [templeId]
    );
    return rows;
  }

  static async getById(id, includeDeleted = false) {
    let query = 'SELECT * FROM events WHERE id = ?';
    if (!includeDeleted) query += ' AND COALESCE(is_deleted, 0) = 0';
    const [rows] = await db.query(query, [id]);
    return rows[0] || null;
  }

  static async create(data) {
    const {
      temple_id, name, date, description, image, created_by,
      approved_by = null, published_by = null
    } = data;
    const [result] = await db.query(
      `INSERT INTO events
       (temple_id, name, date, description, image, created_by,
        published_status, published_by, published_at, approved_by, approved_at, reviewed_by, version_number, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, NOW(), ?, NOW(), ?, 1, 0)`,
      [
        temple_id,
        name,
        date,
        description || null,
        image || null,
        created_by || null,
        published_by || approved_by || null,
        approved_by || null,
        approved_by || null
      ]
    );
    return result.insertId;
  }

  static async update(id, data) {
    const fields = [];
    const values = [];
    const updatableFields = [
      'name', 'date', 'description', 'image', 'published_status', 'published_by',
      'published_at', 'approved_by', 'approved_at', 'reviewed_by', 'rejected_reason',
      'submitted_at', 'withdrawn_at', 'version_number', 'updated_by', 'is_deleted'
    ];

    for (const field of updatableFields) {
      if (data[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(data[field]);
      }
    }

    if (fields.length === 0) return false;
    values.push(id);
    const [result] = await db.query(
      `UPDATE events SET ${fields.join(', ')} WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
      values
    );
    return result.affectedRows > 0;
  }

  static async softDelete(id, userId) {
    const [result] = await db.query(
      `UPDATE events
       SET is_deleted = 1, published_status = 'ARCHIVED', updated_by = ?
       WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
      [userId, id]
    );
    return result.affectedRows > 0;
  }
}

module.exports = EventModel;
