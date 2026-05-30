const { db } = require('../config/db');
const AuditService = require('./auditService');

const normalizeType = (type) => String(type || 'SYSTEM_ALERT').toUpperCase();

const ENTITY_LABELS = {
  TEMPLE_CONTENT_UPDATE: 'Temple Content',
  AARTI_GOVERNANCE_UPDATE: 'Aarti',
  EVENT_UPDATE: 'Event',
  MEDIA_GOVERNANCE_UPDATE: 'Media',
  AARTI_ADD: 'Aarti',
  AARTI_EDIT: 'Aarti',
  AARTI_DELETE: 'Aarti',
  TEMPLE_UPDATE: 'Temple Content',
  AARTI_UPDATE: 'Aarti',
  EVENT_SUBMISSION: 'Event',
  TRUSTEE_APPLICATION: 'Trustee Application'
};

class NotificationService {
  static async createNotification({
    userId,
    title,
    message,
    notificationType = 'SYSTEM_ALERT',
    relatedEntityType = null,
    relatedEntityId = null,
    actorId = null,
    actorRole = null
  }) {
    if (!userId || !title || !message) return null;

    const [result] = await db.query(
      `INSERT INTO notifications
       (user_id, title, message, notification_type, related_entity_type, related_entity_id, is_read)
       VALUES (?, ?, ?, ?, ?, ?, FALSE)`,
      [userId, title, message, normalizeType(notificationType), relatedEntityType, relatedEntityId]
    );

    await AuditService.logAction({
      actorId: actorId || userId,
      actorRole: actorRole || 'SYSTEM',
      actionType: 'NOTIFICATION_CREATED',
      entityType: 'notification',
      entityId: result.insertId,
      metadata: {
        userId,
        title,
        notificationType: normalizeType(notificationType),
        relatedEntityType,
        relatedEntityId
      }
    });

    return result.insertId;
  }

  static async createForUsers(userIds, payload) {
    const uniqueIds = [...new Set((userIds || []).filter(Boolean).map(Number))];
    const ids = [];
    for (const userId of uniqueIds) {
      const id = await this.createNotification({ ...payload, userId });
      if (id) ids.push(id);
    }
    return ids;
  }

  static async notifySuperAdmins(payload) {
    const [admins] = await db.query(
      `SELECT id FROM users
       WHERE UPPER(role) IN ('SUPER_ADMIN', 'ADMIN')
         AND (status IS NULL OR status IN ('ACTIVE', 'active'))
         AND (is_active IS NULL OR is_active = TRUE)`
    );
    return this.createForUsers(admins.map((row) => row.id), payload);
  }

  static async getNotifications(userId, { type } = {}) {
    const params = [userId];
    let sql = `
      SELECT id, user_id, title, message, notification_type, related_entity_type,
             related_entity_id, is_read, created_at
      FROM notifications
      WHERE user_id = ?`;

    if (type) {
      sql += ' AND notification_type = ?';
      params.push(normalizeType(type));
    }

    sql += ' ORDER BY created_at DESC, id DESC';
    const [rows] = await db.query(sql, params);
    return rows;
  }

  static async getUnreadCount(userId) {
    const [rows] = await db.query(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = FALSE',
      [userId]
    );
    return Number(rows[0]?.count || 0);
  }

  static async markRead(actor, id, isRead = true) {
    const [result] = await db.query(
      'UPDATE notifications SET is_read = ? WHERE id = ? AND user_id = ?',
      [Boolean(isRead), id, actor.id]
    );
    if (result.affectedRows === 0) return false;

    await AuditService.logAction({
      actorId: actor.id,
      actorRole: actor.role,
      actionType: isRead ? 'NOTIFICATION_READ' : 'NOTIFICATION_UNREAD',
      entityType: 'notification',
      entityId: Number(id),
      metadata: { userId: actor.id }
    });
    return true;
  }

  static async markAllRead(actor) {
    const [result] = await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
      [actor.id]
    );
    if (result.affectedRows > 0) {
      await AuditService.logAction({
        actorId: actor.id,
        actorRole: actor.role,
        actionType: 'NOTIFICATION_READ',
        entityType: 'notification',
        entityId: null,
        metadata: { userId: actor.id, count: result.affectedRows, bulk: true }
      });
    }
    return result.affectedRows;
  }

  static async deleteNotification(actor, id) {
    const [result] = await db.query(
      'DELETE FROM notifications WHERE id = ? AND user_id = ?',
      [id, actor.id]
    );
    if (result.affectedRows === 0) return false;

    await AuditService.logAction({
      actorId: actor.id,
      actorRole: actor.role,
      actionType: 'NOTIFICATION_DELETED',
      entityType: 'notification',
      entityId: Number(id),
      metadata: { userId: actor.id }
    });
    return true;
  }

  static async notifySubmission({ trusteeId, operatorId, requestId, draftId, templeId, kind }) {
    const label = ENTITY_LABELS[kind] || kind || 'Content';
    return this.createNotification({
      userId: trusteeId,
      title: `New ${label} Submission`,
      message: `A new ${label.toLowerCase()} submission is ready for review.`,
      notificationType: `${String(label).replace(/\s+/g, '_').toUpperCase()}_SUBMITTED`,
      relatedEntityType: kind,
      relatedEntityId: requestId || draftId || templeId,
      actorId: operatorId,
      actorRole: 'OPERATOR'
    });
  }

  static async notifyDecision({ operatorId, trusteeId, requestId, draftId, kind, approved, reason }) {
    const label = ENTITY_LABELS[kind] || kind || 'Draft';
    const action = approved ? 'Approved' : 'Rejected';
    return this.createNotification({
      userId: operatorId,
      title: `Draft ${action}`,
      message: approved
        ? `Your ${label.toLowerCase()} draft was approved.`
        : `Your ${label.toLowerCase()} draft was rejected.${reason ? ` Reason: ${reason}` : ''}`,
      notificationType: approved ? 'DRAFT_APPROVED' : 'DRAFT_REJECTED',
      relatedEntityType: kind,
      relatedEntityId: requestId || draftId,
      actorId: trusteeId,
      actorRole: 'TRUSTEE'
    });
  }

  static async notifyComment({ actor, request, commentId }) {
    const actorRole = String(actor?.role || '').toUpperCase();
    let recipientId = null;
    let title = 'Workflow Comment Added';

    if (actorRole === 'TRUSTEE') {
      recipientId = request.submitted_by;
      title = 'Trustee Comment Added';
    } else if (actorRole === 'OPERATOR') {
      recipientId = request.assigned_trustee_id;
      title = 'Operator Comment Added';
    } else if (actorRole === 'SUPER_ADMIN') {
      recipientId = request.assigned_trustee_id || request.submitted_by;
      title = 'Super Admin Comment Added';
    }

    if (!recipientId || Number(recipientId) === Number(actor.id)) return null;

    return this.createNotification({
      userId: recipientId,
      title,
      message: `A new comment was added to workflow request #${request.id}.`,
      notificationType: 'WORKFLOW_COMMENT_ADDED',
      relatedEntityType: request.request_type,
      relatedEntityId: request.id || commentId,
      actorId: actor.id,
      actorRole: actorRole || 'SYSTEM'
    });
  }
}

module.exports = NotificationService;
