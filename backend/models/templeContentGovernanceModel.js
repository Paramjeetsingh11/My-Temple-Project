const { db } = require('../config/db');

class TempleContentGovernanceModel {
  static async createDraft({ templeId, createdBy, previousContent, draftContent }) {
    const [result] = await db.query(
      `INSERT INTO temple_content_drafts
       (temple_id, created_by, previous_content_json, draft_content_json)
       VALUES (?, ?, ?, ?)`,
      [templeId, createdBy, JSON.stringify(previousContent), JSON.stringify(draftContent)]
    );
    return result.insertId;
  }

  static async updateDraft(draftId, draftContent) {
    const [result] = await db.query(
      `UPDATE temple_content_drafts
       SET draft_content_json = ?
       WHERE id = ? AND status IN ('DRAFT','WITHDRAWN','REJECTED')`,
      [JSON.stringify(draftContent), draftId]
    );
    return result.affectedRows > 0;
  }

  static async getDraftById(draftId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS submitted_by_name
       FROM temple_content_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.created_by
       WHERE d.id = ?`,
      [draftId]
    );
    return rows[0] || null;
  }

  static async getDraftByRequestId(requestId) {
    const [rows] = await db.query('SELECT * FROM temple_content_drafts WHERE request_id = ?', [requestId]);
    return rows[0] || null;
  }

  static async getDraftsByOperator(operatorId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name
       FROM temple_content_drafts d
       JOIN temples t ON t.id = d.temple_id
       WHERE d.created_by = ?
       ORDER BY d.updated_at DESC`,
      [operatorId]
    );
    return rows;
  }

  static async getReviewQueue(trusteeId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS submitted_by_name, r.status AS request_status, r.created_at AS request_created_at
       FROM temple_content_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.created_by
       JOIN approval_requests r ON r.id = d.request_id
       WHERE d.assigned_trustee_id = ? AND d.status = 'SUBMITTED' AND r.status IN ('PENDING','UNDER_REVIEW')
       ORDER BY d.submitted_at ASC`,
      [trusteeId]
    );
    return rows;
  }

  static async getAllReviewQueue() {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS submitted_by_name, r.status AS request_status, r.created_at AS request_created_at
       FROM temple_content_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.created_by
       JOIN approval_requests r ON r.id = d.request_id
       WHERE d.status = 'SUBMITTED' AND r.status IN ('PENDING','UNDER_REVIEW')
       ORDER BY d.submitted_at ASC`
    );
    return rows;
  }

  static async markSubmitted({ draftId, requestId, submittedBy, assignedTrusteeId }) {
    await db.query(
      `UPDATE temple_content_drafts
       SET request_id = ?, submitted_by = ?, assigned_trustee_id = ?, status = 'SUBMITTED',
           submitted_at = NOW(), withdrawn_at = NULL, reviewed_at = NULL, rejection_reason = NULL
       WHERE id = ?`,
      [requestId, submittedBy, assignedTrusteeId, draftId]
    );
  }

  static async markWithdrawn(draftId) {
    await db.query(
      `UPDATE temple_content_drafts
       SET status = 'WITHDRAWN', withdrawn_at = NOW()
       WHERE id = ?`,
      [draftId]
    );
  }

  static async markRejected(draftId, reason, notes) {
    await db.query(
      `UPDATE temple_content_drafts
       SET status = 'REJECTED', rejection_reason = ?, trustee_notes = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [reason, notes || reason || null, draftId]
    );
  }

  static async markResubmitted(oldDraftId, newDraftId) {
    await db.query(
      `UPDATE temple_content_drafts
       SET status = 'RESUBMITTED'
       WHERE id = ?`,
      [oldDraftId]
    );
    await db.query(
      `UPDATE temple_content_drafts
       SET resubmitted_from_draft_id = ?
       WHERE id = ?`,
      [oldDraftId, newDraftId]
    );
  }

  static async markApproved(draftId, notes) {
    await db.query(
      `UPDATE temple_content_drafts
       SET status = 'APPROVED', trustee_notes = ?, reviewed_at = NOW(), approved_at = NOW()
       WHERE id = ?`,
      [notes || null, draftId]
    );
  }

  static async insertVersionRows({ templeId, draftId, requestId, versionNumber, changes, changedBy, approvedBy }) {
    for (const change of changes) {
      await db.query(
        `INSERT INTO temple_content_versions
         (temple_id, draft_id, request_id, version_number, field_name, previous_value, new_value, changed_by, approved_by, approved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          templeId,
          draftId,
          requestId,
          versionNumber,
          change.field,
          JSON.stringify(change.previousValue ?? null),
          JSON.stringify(change.newValue ?? null),
          changedBy,
          approvedBy
        ]
      );
    }
  }

  static async getLatestVersionNumber(templeId) {
    const [rows] = await db.query(
      'SELECT COALESCE(MAX(version_number), 0) AS latest FROM temple_content_versions WHERE temple_id = ?',
      [templeId]
    );
    return Number(rows[0]?.latest || 0);
  }

  static async getVersions(templeId) {
    const [rows] = await db.query(
      `SELECT v.*, cb.name AS changed_by_name, ab.name AS approved_by_name
       FROM temple_content_versions v
       JOIN users cb ON cb.id = v.changed_by
       JOIN users ab ON ab.id = v.approved_by
       WHERE v.temple_id = ?
       ORDER BY v.version_number DESC, v.id ASC`,
      [templeId]
    );
    return rows;
  }
}

module.exports = TempleContentGovernanceModel;
