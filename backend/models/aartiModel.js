const { db } = require('../config/db');

class AartiModel {
  static async getAll() {
    const [rows] = await db.query(
      `SELECT a.*, t.name as temple_name
       FROM aarti_schedules a
       JOIN temples t ON a.temple_id = t.id
       WHERE a.is_deleted = FALSE
         AND a.status = "active"
         AND UPPER(COALESCE(a.published_status, "PUBLISHED")) IN ("PUBLISHED", "ACTIVE")
       ORDER BY a.temple_id ASC, a.start_time ASC`
    );
    return rows;
  }

  static async getById(id, includeDeleted = false) {
    let query = 'SELECT a.*, t.name as temple_name FROM aarti_schedules a JOIN temples t ON a.temple_id = t.id WHERE a.id = ?';
    if (!includeDeleted) {
      query += ' AND a.is_deleted = FALSE';
    }
    const [rows] = await db.query(query, [id]);
    return rows[0];
  }

  static async getByTemple(templeId) {
    const [rows] = await db.query(
      `SELECT *
       FROM aarti_schedules
       WHERE temple_id = ?
         AND status = "active"
         AND is_deleted = FALSE
         AND UPPER(COALESCE(published_status, "PUBLISHED")) IN ("PUBLISHED", "ACTIVE")
       ORDER BY start_time ASC`,
      [templeId]
    );
    return rows;
  }

  static async create(data) {
    const {
      temple_id, aarti_name, start_time, end_time, description, created_by,
      schedule_type, recurrence_pattern, valid_from, valid_until
    } = data;
    const [result] = await db.query(
      `INSERT INTO aarti_schedules
       (temple_id, aarti_name, start_time, end_time, description, created_by,
        schedule_type, recurrence_pattern, valid_from, valid_until,
        status, published_status, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'PUBLISHED', FALSE)`,
      [
        temple_id, aarti_name, start_time, end_time, description, created_by,
        schedule_type || 'DAILY',
        recurrence_pattern != null ? JSON.stringify(recurrence_pattern) : null,
        valid_from   || null,
        valid_until  || null
      ]
    );
    return result.insertId;
  }

  static async update(id, data) {
    const fields = [];
    const values = [];

    const updatableFields = [
      'aarti_name', 'start_time', 'end_time', 'description', 'status', 'updated_by',
      'schedule_type', 'recurrence_pattern', 'valid_from', 'valid_until'
    ];

    for (const field of updatableFields) {
      if (data[field] !== undefined) {
        fields.push(`${field} = ?`);
        // Serialize recurrence_pattern objects to JSON string for the DB
        values.push(
          field === 'recurrence_pattern' && data[field] !== null && typeof data[field] === 'object'
            ? JSON.stringify(data[field])
            : data[field]
        );
      }
    }

    if (fields.length === 0) return false;

    values.push(id);
    const [result] = await db.query(
      `UPDATE aarti_schedules SET ${fields.join(', ')} WHERE id = ? AND is_deleted = FALSE`,
      values
    );
    return result.affectedRows > 0;
  }

  static async softDelete(id, updated_by) {
    const [result] = await db.query(
      'UPDATE aarti_schedules SET is_deleted = TRUE, updated_by = ? WHERE id = ?',
      [updated_by, id]
    );
    return result.affectedRows > 0;
  }
}

module.exports = AartiModel;
