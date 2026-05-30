const { db } = require('../config/db');

class MediaGovernanceModel {
  static async createDraft({ templeId, uploadedBy, mediaId = null, content }) {
    const [result] = await db.query(
      `INSERT INTO media_drafts
       (temple_id, media_id, uploaded_by, file_url, file_type, media_type, title, description, tags)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        templeId,
        mediaId,
        uploadedBy,
        content.file_url,
        content.file_type || null,
        content.media_type || 'GALLERY_PHOTO',
        content.title || null,
        content.description || null,
        JSON.stringify(content.tags || [])
      ]
    );
    return result.insertId;
  }

  static async updateDraft(draftId, content) {
    const [result] = await db.query(
      `UPDATE media_drafts
       SET file_url = ?, file_type = ?, media_type = ?, title = ?, description = ?, tags = ?
       WHERE id = ? AND status IN ('DRAFT','WITHDRAWN','REJECTED')`,
      [
        content.file_url,
        content.file_type || null,
        content.media_type || 'GALLERY_PHOTO',
        content.title || null,
        content.description || null,
        JSON.stringify(content.tags || []),
        draftId
      ]
    );
    return result.affectedRows > 0;
  }

  static async getDraftById(draftId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS uploaded_by_name
       FROM media_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.uploaded_by
       WHERE d.id = ?`,
      [draftId]
    );
    return rows[0] || null;
  }

  static async getDraftsByOperator(operatorId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name
       FROM media_drafts d
       JOIN temples t ON t.id = d.temple_id
       WHERE d.uploaded_by = ? AND d.status <> 'APPROVED'
       ORDER BY d.updated_at DESC`,
      [operatorId]
    );
    return rows;
  }

  static async getReviewQueue(trusteeId) {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS uploaded_by_name,
              r.status AS request_status, r.created_at AS request_created_at
       FROM media_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.uploaded_by
       JOIN approval_requests r ON r.id = d.request_id
       WHERE d.assigned_trustee_id = ? AND d.status = 'SUBMITTED' AND r.status IN ('PENDING','UNDER_REVIEW')
       ORDER BY d.submitted_at ASC`,
      [trusteeId]
    );
    return rows;
  }

  static async getAllReviewQueue() {
    const [rows] = await db.query(
      `SELECT d.*, t.name AS temple_name, u.name AS uploaded_by_name,
              r.status AS request_status, r.created_at AS request_created_at,
              tr.name AS assigned_trustee_name
       FROM media_drafts d
       JOIN temples t ON t.id = d.temple_id
       JOIN users u ON u.id = d.uploaded_by
       JOIN approval_requests r ON r.id = d.request_id
       LEFT JOIN users tr ON tr.id = d.assigned_trustee_id
       WHERE d.status = 'SUBMITTED' AND r.status IN ('PENDING','UNDER_REVIEW')
       ORDER BY d.submitted_at ASC`
    );
    return rows;
  }

  static async markSubmitted({ draftId, requestId, submittedBy, assignedTrusteeId }) {
    await db.query(
      `UPDATE media_drafts
       SET request_id = ?, submitted_by = ?, assigned_trustee_id = ?, status = 'SUBMITTED',
           submitted_at = NOW(), withdrawn_at = NULL, reviewed_at = NULL, rejection_reason = NULL
       WHERE id = ?`,
      [requestId, submittedBy, assignedTrusteeId, draftId]
    );
  }

  static async markWithdrawn(draftId) {
    await db.query('UPDATE media_drafts SET status = "WITHDRAWN", withdrawn_at = NOW() WHERE id = ?', [draftId]);
  }

  static async markRejected(draftId, reason, notes) {
    await db.query(
      `UPDATE media_drafts
       SET status = 'REJECTED', rejection_reason = ?, trustee_notes = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [reason, notes || reason || null, draftId]
    );
  }

  static async markResubmitted(oldDraftId, newDraftId) {
    await db.query('UPDATE media_drafts SET status = "RESUBMITTED" WHERE id = ?', [oldDraftId]);
    await db.query('UPDATE media_drafts SET resubmitted_from_draft_id = ? WHERE id = ?', [oldDraftId, newDraftId]);
  }

  static async markApproved(draftId, mediaId, notes) {
    await db.query(
      `UPDATE media_drafts
       SET media_id = ?, status = 'APPROVED', trustee_notes = ?, reviewed_at = NOW(), approved_at = NOW()
       WHERE id = ?`,
      [mediaId, notes || null, draftId]
    );
  }

  static async createPublishedMedia({ templeId, trusteeId, uploadedBy, content, publishedBy }) {
    const [result] = await db.query(
      `INSERT INTO media_assets
       (temple_id, trustee_id, uploaded_by, asset_type, file_type, media_type, url, title, description, tags, status, published_by, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, NOW())`,
      [
        templeId,
        trusteeId || publishedBy,
        uploadedBy,
        this.assetTypeFor(content),
        content.file_type || null,
        content.media_type || 'GALLERY_PHOTO',
        content.file_url,
        content.title || null,
        content.description || null,
        JSON.stringify(content.tags || []),
        publishedBy
      ]
    );
    return result.insertId;
  }

  static async getPublishedByTemple(templeId) {
    const [rows] = await db.query(
      `SELECT ma.*, t.name AS temple_name, u.name AS published_by_name
       FROM media_assets ma
       JOIN temples t ON t.id = ma.temple_id
       LEFT JOIN users u ON u.id = ma.published_by
       WHERE ma.temple_id = ? AND ma.status = 'published'
       ORDER BY ma.published_at DESC, ma.created_at DESC`,
      [templeId]
    );
    return rows;
  }

  static async getAllPublished() {
    const [rows] = await db.query(
      `SELECT ma.*, t.name AS temple_name, u.name AS published_by_name
       FROM media_assets ma
       JOIN temples t ON t.id = ma.temple_id
       LEFT JOIN users u ON u.id = ma.published_by
       WHERE ma.status = 'published'
       ORDER BY ma.published_at DESC, ma.created_at DESC`
    );
    return rows;
  }

  static async getMediaById(mediaId) {
    const [rows] = await db.query(
      `SELECT ma.*, t.name AS temple_name
       FROM media_assets ma
       JOIN temples t ON t.id = ma.temple_id
       WHERE ma.id = ?`,
      [mediaId]
    );
    return rows[0] || null;
  }

  static async insertVersion({ mediaId, draftId, requestId, templeId, versionNumber, snapshot, approvedBy }) {
    await db.query(
      `INSERT INTO media_versions
       (media_id, draft_id, request_id, temple_id, version_number, snapshot_json, approved_by, approved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [mediaId, draftId, requestId, templeId, versionNumber, JSON.stringify(snapshot), approvedBy]
    );
  }

  static async getLatestVersionNumber(mediaId) {
    const [rows] = await db.query(
      'SELECT COALESCE(MAX(version_number), 0) AS latest FROM media_versions WHERE media_id = ?',
      [mediaId]
    );
    return Number(rows[0]?.latest || 0);
  }

  static async getVersions(mediaId) {
    const [rows] = await db.query(
      `SELECT v.*, u.name AS approved_by_name
       FROM media_versions v
       JOIN users u ON u.id = v.approved_by
       WHERE v.media_id = ?
       ORDER BY v.version_number DESC, v.id ASC`,
      [mediaId]
    );
    return rows;
  }

  static async getLatestRequestForMedia(mediaId) {
    const [rows] = await db.query(
      `SELECT r.id
       FROM approval_requests r
       JOIN media_drafts d ON d.request_id = r.id
       WHERE d.media_id = ?
       ORDER BY r.created_at DESC
       LIMIT 1`,
      [mediaId]
    );
    return rows[0] || null;
  }

  static assetTypeFor(content) {
    const fileType = String(content.file_type || '').toLowerCase();
    if (fileType.includes('pdf') || fileType.includes('document')) return 'document';
    return 'image';
  }
}

module.exports = MediaGovernanceModel;
