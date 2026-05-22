/**
 * Audit Logging Service — Phase 6A
 * Centralized audit trail for all critical administrative actions.
 * Writes to both legacy columns (user_id, action) and new Phase 6A columns
 * (actor_id, actor_role, action_type) for backward compatibility.
 */
const { db } = require('../config/db');

class AuditService {
  /**
   * Log an auditable action.
   * @param {Object} params
   * @param {number} params.actorId      - The user performing the action
   * @param {string} params.actorRole    - Role of the actor (SUPER_ADMIN, TRUSTEE, OPERATOR)
   * @param {string} params.actionType   - Action category (TRUSTEE_VERIFIED, OPERATOR_ASSIGNED, etc.)
   * @param {string} params.entityType   - Entity being acted upon (trustee, operator, temple, etc.)
   * @param {number} [params.entityId]   - ID of the entity
   * @param {Object} [params.metadata]   - Additional context data
   */
  static async logAction({ actorId, actorRole, actionType, entityType, entityId = null, metadata = null }) {
    try {
      // Build a human-readable action string for the legacy 'action' column
      const actionStr = `${actionType} on ${entityType}${entityId ? ` #${entityId}` : ''}`;

      await db.query(
        `INSERT INTO audit_logs 
         (user_id, actor_id, actor_role, action, action_type, entity_type, entity_id, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          actorId,
          actorId,
          actorRole,
          actionStr,
          actionType,
          entityType,
          entityId,
          metadata ? JSON.stringify(metadata) : null
        ]
      );

      if (process.env.NODE_ENV !== 'production') {
        console.log(`[AUDIT] ${actorRole}(${actorId}) → ${actionType} → ${entityType}${entityId ? '#' + entityId : ''}`);
      }
    } catch (err) {
      // Audit logging should never crash the main operation
      console.error('[AUDIT ERROR] Failed to write audit log:', err.message);
    }
  }

  /**
   * Get audit logs with optional filters.
   */
  static async getLogs({ entityType, entityId, actorId, actionType, limit = 50 } = {}) {
    let sql = `SELECT al.*, u.name as actor_name, u.email as actor_email
               FROM audit_logs al
               LEFT JOIN users u ON u.id = al.actor_id
               WHERE 1=1`;
    const params = [];

    if (entityType) {
      sql += ' AND al.entity_type = ?';
      params.push(entityType);
    }
    if (entityId) {
      sql += ' AND al.entity_id = ?';
      params.push(entityId);
    }
    if (actorId) {
      sql += ' AND al.actor_id = ?';
      params.push(actorId);
    }
    if (actionType) {
      sql += ' AND al.action_type = ?';
      params.push(actionType);
    }

    sql += ' ORDER BY al.created_at DESC LIMIT ?';
    params.push(limit);

    const [rows] = await db.query(sql, params);
    return rows;
  }
}

module.exports = AuditService;
