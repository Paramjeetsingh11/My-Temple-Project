const { db } = require('../config/db');

class ApprovalWorkflowModel {
  static async createRequest(requestData) {
    const { request_type, temple_id, submitted_by, payload_json, assigned_trustee_id, resubmitted_from_request_id = null } = requestData;
    const [result] = await db.query(
      `INSERT INTO approval_requests (request_type, temple_id, submitted_by, payload_json, assigned_trustee_id, status, resubmitted_from_request_id) 
       VALUES (?, ?, ?, ?, ?, 'PENDING', ?)`,
      [request_type, temple_id, submitted_by, JSON.stringify(payload_json), assigned_trustee_id, resubmitted_from_request_id]
    );

    await db.query(
      `INSERT INTO content_submissions (request_id, trustee_id, operator_id, temple_id, content_type, payload_json, status, resubmitted_from_request_id)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
      [result.insertId, assigned_trustee_id, submitted_by, temple_id, request_type, JSON.stringify(payload_json), resubmitted_from_request_id]
    ).catch(() => {});

    return result.insertId;
  }

  static async getRequestById(id) {
    const [rows] = await db.query('SELECT * FROM approval_requests WHERE id = ?', [id]);
    return rows[0];
  }

  static async getRequestsByOperator(operatorId) {
    const [rows] = await db.query(
      `SELECT r.*, t.name as temple_name 
       FROM approval_requests r 
       JOIN temples t ON r.temple_id = t.id 
       WHERE r.submitted_by = ? 
       ORDER BY r.created_at DESC`,
      [operatorId]
    );
    return rows;
  }

  static async getReviewQueue(trusteeId) {
    const [rows] = await db.query(
      `SELECT r.*, t.name as temple_name, u.name as submitted_by_name 
       FROM approval_requests r 
       JOIN temples t ON r.temple_id = t.id 
       JOIN users u ON r.submitted_by = u.id 
       WHERE r.assigned_trustee_id = ? AND r.status IN ('PENDING', 'UNDER_REVIEW') 
       ORDER BY r.created_at ASC`,
      [trusteeId]
    );
    return rows;
  }

  static async updateStatus(id, updateData) {
    const fields = [];
    const values = [];

    if (updateData.status) {
      fields.push('status = ?');
      values.push(updateData.status);
    }
    if (updateData.reviewed_by !== undefined) {
      fields.push('reviewed_by = ?');
      values.push(updateData.reviewed_by);
    }
    if (updateData.approved_by !== undefined) {
      fields.push('approved_by = ?');
      values.push(updateData.approved_by);
    }
    if (updateData.remarks !== undefined) {
      fields.push('remarks = ?');
      values.push(updateData.remarks);
    }
    if (updateData.rejection_reason !== undefined) {
      fields.push('rejection_reason = ?');
      values.push(updateData.rejection_reason);
    }

    if (fields.length === 0) return false;

    values.push(id);
    const [result] = await db.query(
      `UPDATE approval_requests SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return result.affectedRows > 0;
  }

  static async updateContentSubmissionStatus(requestId, updateData) {
    const fields = [];
    const values = [];

    if (updateData.status) {
      fields.push('status = ?');
      values.push(updateData.status);
    }
    if (updateData.reviewed_by !== undefined) {
      fields.push('reviewed_by = ?');
      values.push(updateData.reviewed_by);
      fields.push('reviewed_at = NOW()');
    }
    if (updateData.published_by !== undefined) {
      fields.push('published_by = ?');
      values.push(updateData.published_by);
      fields.push('published_at = NOW()');
    }
    if (updateData.rejection_reason !== undefined) {
      fields.push('rejection_reason = ?');
      values.push(updateData.rejection_reason);
    }

    if (fields.length === 0) return false;

    values.push(requestId);
    await db.query(
      `UPDATE content_submissions SET ${fields.join(', ')} WHERE request_id = ?`,
      values
    ).catch(() => {});
    return true;
  }

  static async logAction(logData) {
    const { request_id, action_by, action, previous_status, new_status, remarks } = logData;
    await db.query(
      `INSERT INTO workflow_audit_logs (request_id, action_by, action, previous_status, new_status, remarks) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [request_id, action_by, action, previous_status, new_status, remarks]
    );

    await db.query(
      `INSERT INTO approval_actions (request_id, action_by, action, previous_status, new_status, remarks)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [request_id, action_by, action, previous_status, new_status, remarks]
    ).catch(() => {});
  }

  static async addComment({ request_id, comment_by, comment, visibility = 'internal' }) {
    const [result] = await db.query(
      `INSERT INTO workflow_comments (request_id, comment_by, comment, visibility)
       VALUES (?, ?, ?, ?)`,
      [request_id, comment_by, comment, visibility]
    );
    return result.insertId;
  }

  static async getComments(requestId) {
    const [rows] = await db.query(
      `SELECT c.*, u.name AS comment_by_name, u.role AS comment_by_role
       FROM workflow_comments c
       JOIN users u ON u.id = c.comment_by
       WHERE c.request_id = ?
       ORDER BY c.created_at ASC`,
      [requestId]
    );
    return rows;
  }

  static async getAuditLogs() {
    const [rows] = await db.query(
      `SELECT l.*, u.name as action_by_name, r.request_type, r.temple_id 
       FROM workflow_audit_logs l 
       JOIN users u ON l.action_by = u.id 
       JOIN approval_requests r ON l.request_id = r.id 
       ORDER BY l.created_at DESC`
    );
    return rows;
  }

  static async getAuditLogsByRequest(requestId) {
    const [rows] = await db.query(
      `SELECT l.*, u.name as action_by_name, r.request_type, r.temple_id
       FROM workflow_audit_logs l
       JOIN users u ON l.action_by = u.id
       JOIN approval_requests r ON l.request_id = r.id
       WHERE l.request_id = ?
       ORDER BY l.created_at ASC`,
      [requestId]
    );
    return rows;
  }

  static async getAllRequests() {
    const [rows] = await db.query(
      `SELECT r.*, t.name as temple_name, u.name as submitted_by_name 
       FROM approval_requests r 
       JOIN temples t ON r.temple_id = t.id 
       JOIN users u ON r.submitted_by = u.id 
       ORDER BY r.created_at DESC`
    );
    return rows;
  }
}

module.exports = ApprovalWorkflowModel;
