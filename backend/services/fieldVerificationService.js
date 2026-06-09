const bcrypt = require('bcryptjs');
const { db } = require('../config/db');
const AuditService = require('./auditService');
const NotificationService = require('./notificationService');

const REQUEST_STATUSES = new Set([
  'PENDING_ASSIGNMENT',
  'ASSIGNED',
  'IN_PROGRESS',
  'REPORT_SUBMITTED',
  'VERIFIED',
  'NEEDS_CORRECTION',
  'REJECTED'
]);

const RECOMMENDATIONS = new Set(['VERIFIED', 'NEEDS_CORRECTION', 'REJECTED']);

const normalizeRole = (role) => String(role || '').toUpperCase();
const normalizeStatus = (status) => String(status || '').toUpperCase();
const normalizeOptionalCoordinate = (value, label) => {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  if (!normalized) return null;
  const numberValue = Number(normalized);
  if (!Number.isFinite(numberValue)) {
    const error = new Error(`${label} must be a valid number`);
    error.statusCode = 400;
    throw error;
  }
  return numberValue;
};

const getUploadedFileUrl = (file) => {
  if (file.path && /^https?:\/\//i.test(file.path)) return file.path;
  if (file.secure_url) return file.secure_url;
  if (file.filename) {
    const baseUrl = process.env.BACKEND_PUBLIC_URL || process.env.API_BASE_URL || 'http://localhost:5000';
    return `${baseUrl.replace(/\/$/, '')}/uploads/${file.filename}`;
  }
  return file.path || file.filename;
};

const publicStatusLabel = (status) => {
  switch (normalizeStatus(status)) {
    case 'ASSIGNED':
      return 'Awaiting Verification';
    case 'IN_PROGRESS':
      return 'Verification In Progress';
    case 'NEEDS_CORRECTION':
      return 'Correction Required';
    case 'VERIFIED':
      return 'Verified';
    case 'REJECTED':
      return 'Rejected';
    case 'REPORT_SUBMITTED':
      return 'Verification Submitted';
    default:
      return 'Awaiting Verification';
  }
};

class FieldVerificationService {
  static async logVerificationAction({ actor, actionType, requestId = null, metadata = {} }) {
    await db.query(
      `INSERT INTO field_verification_audit_logs
       (request_id, actor_id, actor_role, action_type, metadata)
       VALUES (?, ?, ?, ?, ?)`,
      [requestId, actor?.id || null, normalizeRole(actor?.role), actionType, JSON.stringify(metadata)]
    ).catch((error) => console.error('[FIELD VERIFICATION AUDIT ERROR]', error.message));

    await AuditService.logAction({
      actorId: actor?.id || null,
      actorRole: normalizeRole(actor?.role),
      actionType,
      entityType: 'field_verification',
      entityId: requestId,
      metadata
    });
  }

  static async getRequestById(id) {
    const [rows] = await db.query(
      `SELECT fvr.*, t.name AS temple_name, t.location AS temple_location, t.latitude AS temple_latitude,
              t.longitude AS temple_longitude, t.owner_trustee_id, t.trustee_id AS legacy_trustee_id,
              trustee.name AS trustee_name, trustee.email AS trustee_email,
              officer.name AS officer_name, officer.email AS officer_email,
              reviewer.name AS reviewed_by_name
       FROM field_verification_requests fvr
       JOIN temples t ON t.id = fvr.temple_id
       LEFT JOIN users trustee ON trustee.id = COALESCE(fvr.trustee_id, t.owner_trustee_id, t.trustee_id)
       LEFT JOIN users officer ON officer.id = fvr.officer_id
       LEFT JOIN users reviewer ON reviewer.id = fvr.reviewed_by
       WHERE fvr.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  static async assertOfficerAssigned(requestId, officerId) {
    const request = await this.getRequestById(requestId);
    if (!request) {
      const error = new Error('Verification request not found');
      error.statusCode = 404;
      throw error;
    }
    if (Number(request.officer_id) !== Number(officerId)) {
      const error = new Error('Unauthorized: verification request is outside your assigned scope');
      error.statusCode = 403;
      throw error;
    }
    return request;
  }

  static async getOfficers() {
    const [rows] = await db.query(
      `SELECT vo.*, u.name, u.email,
              COUNT(fvr.id) AS assigned_count,
              SUM(CASE WHEN fvr.status IN ('ASSIGNED','IN_PROGRESS','REPORT_SUBMITTED') THEN 1 ELSE 0 END) AS active_count
       FROM verification_officers vo
       JOIN users u ON u.id = vo.user_id
       LEFT JOIN field_verification_requests fvr ON fvr.officer_id = vo.user_id
       GROUP BY vo.id, u.id
       ORDER BY vo.created_at DESC`
    );
    return rows;
  }

  static async createOfficer(actor, data) {
    const name = String(data.name || '').trim();
    const email = String(data.email || '').trim().toLowerCase();
    if (!name || !email) {
      const error = new Error('Officer name and email are required');
      error.statusCode = 400;
      throw error;
    }

    const tempPassword = process.env.NODE_ENV !== 'production'
      ? 'Temp@123'
      : `Verifier@${new Date().getFullYear()}${Math.random().toString(36).slice(2, 6)}`;
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    let userId;
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      userId = existing[0].id;
      await db.query(
        'UPDATE users SET name = ?, role = "FIELD_VERIFICATION_OFFICER", status = "ACTIVE", is_active = TRUE, is_verified = TRUE WHERE id = ?',
        [name, userId]
      );
    } else {
      const [result] = await db.query(
        `INSERT INTO users (name, email, password, role, status, is_active, is_verified)
         VALUES (?, ?, ?, 'FIELD_VERIFICATION_OFFICER', 'ACTIVE', TRUE, TRUE)`,
        [name, email, hashedPassword]
      );
      userId = result.insertId;
    }

    await db.query(
      `INSERT INTO verification_officers (user_id, phone, service_area, status, created_by)
       VALUES (?, ?, ?, 'ACTIVE', ?)
       ON DUPLICATE KEY UPDATE phone = VALUES(phone), service_area = VALUES(service_area), status = 'ACTIVE'`,
      [userId, data.phone || null, data.service_area || data.serviceArea || null, actor.id]
    );

    await this.logVerificationAction({
      actor,
      actionType: 'VERIFICATION_OFFICER_CREATED',
      metadata: { officerUserId: userId, email }
    });

    return { userId, tempPassword };
  }

  static async setOfficerStatus(actor, officerUserId, status) {
    const nextStatus = normalizeStatus(status) === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await db.query('UPDATE verification_officers SET status = ? WHERE user_id = ?', [nextStatus, officerUserId]);
    await db.query(
      'UPDATE users SET status = ?, is_active = ? WHERE id = ?',
      [nextStatus === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED', nextStatus === 'ACTIVE', officerUserId]
    );
    await this.logVerificationAction({
      actor,
      actionType: nextStatus === 'ACTIVE' ? 'VERIFICATION_OFFICER_ACTIVATED' : 'VERIFICATION_OFFICER_DEACTIVATED',
      metadata: { officerUserId: Number(officerUserId) }
    });
  }

  static async listRequests({ trusteeId } = {}) {
    const params = [];
    let sql = `
      SELECT fvr.*, t.name AS temple_name, t.location AS temple_location, t.verification_status,
             trustee.name AS trustee_name, trustee.email AS trustee_email,
             officer.name AS officer_name, officer.email AS officer_email,
             report.recommendation, report.notes AS report_notes, report.latitude AS report_latitude, report.longitude AS report_longitude
      FROM field_verification_requests fvr
      JOIN temples t ON t.id = fvr.temple_id
      LEFT JOIN users trustee ON trustee.id = COALESCE(fvr.trustee_id, t.owner_trustee_id, t.trustee_id)
      LEFT JOIN users officer ON officer.id = fvr.officer_id
      LEFT JOIN field_verification_reports report ON report.request_id = fvr.id
      WHERE 1=1`;

    if (trusteeId) {
      sql += ` AND (fvr.trustee_id = ? OR t.owner_trustee_id = ? OR t.trustee_id = ?)`;
      params.push(trusteeId, trusteeId, trusteeId);
    }

    sql += ' ORDER BY fvr.created_at DESC';
    const [rows] = await db.query(sql, params);
    return rows;
  }

  static async listUnverifiedTemples() {
    const [rows] = await db.query(
      `SELECT t.*
       FROM temples t
       WHERE COALESCE(t.verification_status, 'PENDING_ASSIGNMENT') <> 'VERIFIED'
       ORDER BY t.created_at DESC`
    );
    return rows;
  }

  static async createRequest(actor, templeId) {
    const [temples] = await db.query('SELECT * FROM temples WHERE id = ?', [templeId]);
    const temple = temples[0];
    if (!temple) {
      const error = new Error('Temple not found');
      error.statusCode = 404;
      throw error;
    }

    const [existing] = await db.query(
      `SELECT id FROM field_verification_requests
       WHERE temple_id = ? AND status NOT IN ('VERIFIED','REJECTED')
       ORDER BY id DESC LIMIT 1`,
      [templeId]
    );
    if (existing.length > 0) {
      const error = new Error('An active verification request already exists for this temple');
      error.statusCode = 409;
      throw error;
    }

    const trusteeId = temple.owner_trustee_id || temple.trustee_id || null;
    const [result] = await db.query(
      `INSERT INTO field_verification_requests (temple_id, trustee_id, status, requested_by)
       VALUES (?, ?, 'PENDING_ASSIGNMENT', ?)`,
      [templeId, trusteeId, actor.id]
    );
    await db.query(
      'UPDATE temples SET verification_status = "PENDING_ASSIGNMENT", verification_request_id = ? WHERE id = ?',
      [result.insertId, templeId]
    );

    await this.logVerificationAction({
      actor,
      requestId: result.insertId,
      actionType: 'VERIFICATION_REQUEST_CREATED',
      metadata: { templeId: Number(templeId), trusteeId }
    });
    await NotificationService.notifySuperAdmins({
      title: 'Verification Request Created',
      message: `Field verification request created for ${temple.name}.`,
      notificationType: 'VERIFICATION_REQUEST_CREATED',
      relatedEntityType: 'FIELD_VERIFICATION',
      relatedEntityId: result.insertId,
      actorId: actor.id,
      actorRole: actor.role
    }).catch(() => {});

    return result.insertId;
  }

  static async assignRequest(actor, requestId, officerId) {
    const request = await this.getRequestById(requestId);
    if (!request) {
      const error = new Error('Verification request not found');
      error.statusCode = 404;
      throw error;
    }

    const [officers] = await db.query(
      `SELECT vo.user_id, vo.status, u.name
       FROM verification_officers vo
       JOIN users u ON u.id = vo.user_id
       WHERE vo.user_id = ? AND UPPER(u.role) = 'FIELD_VERIFICATION_OFFICER'`,
      [officerId]
    );
    if (officers.length === 0 || officers[0].status !== 'ACTIVE') {
      const error = new Error('Active verification officer not found');
      error.statusCode = 400;
      throw error;
    }

    await db.query(
      `UPDATE field_verification_requests
       SET officer_id = ?, assigned_by = ?, assigned_at = NOW(), status = 'ASSIGNED'
       WHERE id = ?`,
      [officerId, actor.id, requestId]
    );
    await db.query('UPDATE temples SET verification_status = "ASSIGNED" WHERE id = ?', [request.temple_id]);

    await this.logVerificationAction({
      actor,
      requestId,
      actionType: 'VERIFICATION_ASSIGNED',
      metadata: { officerId: Number(officerId), templeId: request.temple_id }
    });
    await NotificationService.createForUsers([officerId, request.trustee_id], {
      title: 'Verification Request Assigned',
      message: `Field verification has been assigned for ${request.temple_name}.`,
      notificationType: 'VERIFICATION_ASSIGNED',
      relatedEntityType: 'FIELD_VERIFICATION',
      relatedEntityId: requestId,
      actorId: actor.id,
      actorRole: actor.role
    }).catch(() => {});

    return this.getRequestById(requestId);
  }

  static async getOfficerAssignments(officerId) {
    const [rows] = await db.query(
      `SELECT fvr.*, t.name AS temple_name, t.location AS temple_location, t.latitude AS temple_latitude,
              t.longitude AS temple_longitude, trustee.name AS trustee_name
       FROM field_verification_requests fvr
       JOIN temples t ON t.id = fvr.temple_id
       LEFT JOIN users trustee ON trustee.id = COALESCE(fvr.trustee_id, t.owner_trustee_id, t.trustee_id)
       WHERE fvr.officer_id = ?
       ORDER BY FIELD(fvr.status, 'ASSIGNED','IN_PROGRESS','REPORT_SUBMITTED','NEEDS_CORRECTION','VERIFIED','REJECTED'), fvr.created_at DESC`,
      [officerId]
    );
    return rows;
  }

  static async getRequestDetails(actor, requestId) {
    const role = normalizeRole(actor.role);
    let request;
    if (role === 'FIELD_VERIFICATION_OFFICER') {
      request = await this.assertOfficerAssigned(requestId, actor.id);
    } else {
      request = await this.getRequestById(requestId);
    }
    if (!request) {
      const error = new Error('Verification request not found');
      error.statusCode = 404;
      throw error;
    }

    const [reports] = await db.query('SELECT * FROM field_verification_reports WHERE request_id = ?', [requestId]);
    const [photos] = await db.query('SELECT * FROM field_verification_photos WHERE request_id = ? ORDER BY uploaded_at DESC', [requestId]);
    return { ...request, report: reports[0] || null, photos };
  }

  static async startRequest(actor, requestId) {
    const request = await this.assertOfficerAssigned(requestId, actor.id);
    if (request.status === 'ASSIGNED') {
      await db.query(
        'UPDATE field_verification_requests SET status = "IN_PROGRESS", started_at = COALESCE(started_at, NOW()) WHERE id = ?',
        [requestId]
      );
      await db.query('UPDATE temples SET verification_status = "IN_PROGRESS" WHERE id = ?', [request.temple_id]);
      await this.logVerificationAction({
        actor,
        requestId,
        actionType: 'VERIFICATION_STARTED',
        metadata: { templeId: request.temple_id }
      });
      await NotificationService.createForUsers([request.trustee_id], {
        title: 'Verification Started',
        message: `Field verification has started for ${request.temple_name}.`,
        notificationType: 'VERIFICATION_STARTED',
        relatedEntityType: 'FIELD_VERIFICATION',
        relatedEntityId: requestId,
        actorId: actor.id,
        actorRole: actor.role
      }).catch(() => {});
    }
  }

  static async uploadPhotos(actor, requestId, files, body = {}) {
    const request = await this.assertOfficerAssigned(requestId, actor.id);
    if (!files || files.length === 0) {
      const error = new Error('At least one photo is required');
      error.statusCode = 400;
      throw error;
    }

    await this.startRequest(actor, requestId);
    const latitude = normalizeOptionalCoordinate(body.latitude, 'Latitude');
    const longitude = normalizeOptionalCoordinate(body.longitude, 'Longitude');
    const ids = [];
    for (const file of files) {
      const fileUrl = getUploadedFileUrl(file);
      const [result] = await db.query(
        `INSERT INTO field_verification_photos (request_id, officer_id, file_url, caption, latitude, longitude)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [requestId, actor.id, fileUrl, body.caption || null, latitude, longitude]
      );
      ids.push(result.insertId);
    }

    await this.logVerificationAction({
      actor,
      requestId,
      actionType: 'VERIFICATION_PHOTOS_UPLOADED',
      metadata: { templeId: request.temple_id, count: ids.length }
    });
    return ids;
  }

  static async submitReport(actor, requestId, data) {
    const request = await this.assertOfficerAssigned(requestId, actor.id);
    const recommendation = normalizeStatus(data.recommendation);
    if (!RECOMMENDATIONS.has(recommendation)) {
      const error = new Error('Recommendation must be VERIFIED, NEEDS_CORRECTION, or REJECTED');
      error.statusCode = 400;
      throw error;
    }

    await this.startRequest(actor, requestId);
    const latitude = normalizeOptionalCoordinate(data.latitude, 'Latitude');
    const longitude = normalizeOptionalCoordinate(data.longitude, 'Longitude');
    await db.query(
      `INSERT INTO field_verification_reports
       (request_id, officer_id, temple_exists, address_correct, gps_location_correct,
        temple_photos_verified, trustee_information_matches, temple_operational,
        latitude, longitude, notes, recommendation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        temple_exists = VALUES(temple_exists),
        address_correct = VALUES(address_correct),
        gps_location_correct = VALUES(gps_location_correct),
        temple_photos_verified = VALUES(temple_photos_verified),
        trustee_information_matches = VALUES(trustee_information_matches),
        temple_operational = VALUES(temple_operational),
        latitude = VALUES(latitude),
        longitude = VALUES(longitude),
        notes = VALUES(notes),
        recommendation = VALUES(recommendation),
        submitted_at = NOW()`,
      [
        requestId,
        actor.id,
        Boolean(data.temple_exists),
        Boolean(data.address_correct),
        Boolean(data.gps_location_correct),
        Boolean(data.temple_photos_verified),
        Boolean(data.trustee_information_matches),
        Boolean(data.temple_operational),
        latitude,
        longitude,
        data.notes || null,
        recommendation
      ]
    );
    await db.query('UPDATE field_verification_requests SET status = "REPORT_SUBMITTED" WHERE id = ?', [requestId]);
    await db.query('UPDATE temples SET verification_status = "REPORT_SUBMITTED" WHERE id = ?', [request.temple_id]);

    await this.logVerificationAction({
      actor,
      requestId,
      actionType: 'VERIFICATION_REPORT_SUBMITTED',
      metadata: { recommendation, templeId: request.temple_id, latitude, longitude }
    });
    await this.logVerificationAction({
      actor,
      requestId,
      actionType: 'VERIFICATION_GPS_SUBMITTED',
      metadata: { latitude, longitude }
    });
    await NotificationService.notifySuperAdmins({
      title: 'Verification Report Submitted',
      message: `${actor.email} submitted a ${recommendation} report for ${request.temple_name}.`,
      notificationType: 'VERIFICATION_REPORT_SUBMITTED',
      relatedEntityType: 'FIELD_VERIFICATION',
      relatedEntityId: requestId,
      actorId: actor.id,
      actorRole: actor.role
    }).catch(() => {});

    return this.getRequestDetails(actor, requestId);
  }

  static async finalDecision(actor, requestId, decision, notes = null) {
    const status = normalizeStatus(decision);
    if (!['VERIFIED', 'NEEDS_CORRECTION', 'REJECTED'].includes(status)) {
      const error = new Error('Decision must be VERIFIED, NEEDS_CORRECTION, or REJECTED');
      error.statusCode = 400;
      throw error;
    }

    const request = await this.getRequestById(requestId);
    if (!request) {
      const error = new Error('Verification request not found');
      error.statusCode = 404;
      throw error;
    }

    await db.query(
      'UPDATE field_verification_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      [status, actor.id, requestId]
    );
    await db.query(
      `UPDATE temples
       SET verification_status = ?, verified_at = CASE WHEN ? = 'VERIFIED' THEN NOW() ELSE verified_at END,
           verified_by = CASE WHEN ? = 'VERIFIED' THEN ? ELSE verified_by END
       WHERE id = ?`,
      [status, status, status, actor.id, request.temple_id]
    );

    const actionType = status === 'VERIFIED'
      ? 'VERIFICATION_APPROVED'
      : status === 'REJECTED'
        ? 'VERIFICATION_REJECTED'
        : 'VERIFICATION_CORRECTION_REQUESTED';
    await this.logVerificationAction({
      actor,
      requestId,
      actionType,
      metadata: { templeId: request.temple_id, notes }
    });
    await NotificationService.createForUsers([request.officer_id, request.trustee_id], {
      title: status === 'VERIFIED' ? 'Verification Approved' : status === 'REJECTED' ? 'Verification Rejected' : 'Correction Requested',
      message: notes || `Field verification for ${request.temple_name} is now ${publicStatusLabel(status)}.`,
      notificationType: actionType,
      relatedEntityType: 'FIELD_VERIFICATION',
      relatedEntityId: requestId,
      actorId: actor.id,
      actorRole: actor.role
    }).catch(() => {});

    return this.getRequestDetails(actor, requestId);
  }

  static async getTrusteeStatus(trusteeId) {
    const rows = await this.listRequests({ trusteeId });
    return rows.map((row) => ({
      ...row,
      display_status: publicStatusLabel(row.status),
      verifier_comments: row.report_notes || null
    }));
  }

  static async submitTrusteeCorrection(actor, requestId, responseText) {
    const request = await this.getRequestById(requestId);
    if (!request) {
      const error = new Error('Verification request not found');
      error.statusCode = 404;
      throw error;
    }
    if (![request.trustee_id, request.owner_trustee_id, request.legacy_trustee_id].map(Number).includes(Number(actor.id))) {
      const error = new Error('Unauthorized: verification request is outside your trustee ecosystem');
      error.statusCode = 403;
      throw error;
    }
    if (request.status !== 'NEEDS_CORRECTION') {
      const error = new Error('Only correction-required requests can receive trustee responses');
      error.statusCode = 400;
      throw error;
    }

    await db.query(
      `UPDATE field_verification_requests
       SET trustee_response = ?, trustee_responded_at = NOW(), status = 'IN_PROGRESS'
       WHERE id = ?`,
      [responseText || null, requestId]
    );
    await db.query('UPDATE temples SET verification_status = "IN_PROGRESS" WHERE id = ?', [request.temple_id]);
    await this.logVerificationAction({
      actor,
      requestId,
      actionType: 'VERIFICATION_CORRECTION_RESPONDED',
      metadata: { templeId: request.temple_id }
    });
    await NotificationService.createForUsers([request.officer_id], {
      title: 'Correction Response Submitted',
      message: `${request.trustee_name || 'Trustee'} responded to the correction request for ${request.temple_name}.`,
      notificationType: 'VERIFICATION_CORRECTION_RESPONDED',
      relatedEntityType: 'FIELD_VERIFICATION',
      relatedEntityId: requestId,
      actorId: actor.id,
      actorRole: actor.role
    }).catch(() => {});
  }

  static async getPublicVerification(templeId) {
    const [rows] = await db.query(
      `SELECT id, name, verification_status, verified_at
       FROM temples
       WHERE id = ? OR slug = ?
       LIMIT 1`,
      [templeId, templeId]
    );
    const temple = rows[0];
    if (!temple) return null;
    return {
      temple_id: temple.id,
      temple_name: temple.name,
      verification_status: temple.verification_status || 'PENDING_ASSIGNMENT',
      display_status: publicStatusLabel(temple.verification_status),
      verified: temple.verification_status === 'VERIFIED',
      verified_at: temple.verified_at
    };
  }
}

FieldVerificationService.REQUEST_STATUSES = REQUEST_STATUSES;

module.exports = FieldVerificationService;
