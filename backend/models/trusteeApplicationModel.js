const { db } = require('../config/db');

const PUBLIC_FIELDS = [
  'applicant_name',
  'email',
  'phone',
  'temple_name',
  'temple_location',
  'registration_number',
  'message'
];

class TrusteeApplicationModel {
  static async create(data) {
    const values = PUBLIC_FIELDS.map((field) => data[field] || null);
    const [result] = await db.query(
      `INSERT INTO trustee_applications
        (applicant_name, email, phone, temple_name, temple_location, registration_number, message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      values
    );
    return result.insertId;
  }

  static async findByEmail(email) {
    const [rows] = await db.query(
      'SELECT * FROM trustee_applications WHERE email = ? ORDER BY created_at DESC LIMIT 1',
      [email]
    );
    return rows[0];
  }

  static async getAll() {
    const [rows] = await db.query(
      `SELECT ta.*, reviewer.name as reviewed_by_name, activated.name as activated_user_name
       FROM trustee_applications ta
       LEFT JOIN users reviewer ON reviewer.id = ta.reviewed_by
       LEFT JOIN users activated ON activated.id = ta.activated_user_id
       ORDER BY ta.created_at DESC`
    );
    return rows;
  }

  static async getById(id) {
    const [rows] = await db.query('SELECT * FROM trustee_applications WHERE id = ?', [id]);
    return rows[0];
  }

  static async updateReview(id, data) {
    const { status, review_notes, reviewed_by, activated_user_id = null } = data;
    await db.query(
      `UPDATE trustee_applications
       SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = NOW(),
           activated_user_id = COALESCE(?, activated_user_id)
       WHERE id = ?`,
      [status, review_notes || null, reviewed_by, activated_user_id, id]
    );
  }
}

module.exports = TrusteeApplicationModel;
