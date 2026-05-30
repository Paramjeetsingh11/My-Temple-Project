const { db } = require('../config/db');

const parseMaybeJson = (value) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const normalizeRows = (rows) => rows.map((row) => ({
  ...row,
  payload_json: parseMaybeJson(row.payload_json),
  previous_value: parseMaybeJson(row.previous_value),
  new_value: parseMaybeJson(row.new_value)
}));

class PublishedContentModel {
  static scopeClause(actor, alias = 't') {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      return { clause: '', params: [] };
    }

    return {
      clause: ` AND (
        ${alias}.owner_trustee_id = ?
        OR EXISTS (
          SELECT 1 FROM trustee_temples tt
          WHERE tt.temple_id = ${alias}.id
            AND tt.trustee_id = ?
            AND COALESCE(tt.ownership_status, 'active') IN ('active', 'ACTIVE')
        )
      )`,
      params: [actor.id, actor.id]
    };
  }

  static async getWorkflowPublications(actor) {
    const scope = this.scopeClause(actor, 't');
    const [rows] = await db.query(
      `SELECT
         cs.id,
         cs.request_id,
         cs.temple_id,
         t.name AS temple_name,
         cs.content_type,
         cs.payload_json,
         cs.published_by,
         publisher.name AS published_by_name,
         cs.published_at,
         cs.status
       FROM content_submissions cs
       JOIN temples t ON t.id = cs.temple_id
       LEFT JOIN users publisher ON publisher.id = cs.published_by
       WHERE cs.status = 'PUBLISHED'
         AND cs.published_at IS NOT NULL
         ${scope.clause}
       ORDER BY cs.published_at DESC, cs.id DESC`,
      scope.params
    );
    return normalizeRows(rows);
  }

  static async getTempleContentVersions(actor) {
    const scope = this.scopeClause(actor, 't');
    const [rows] = await db.query(
      `SELECT
         v.id,
         v.temple_id,
         t.name AS temple_name,
         v.request_id,
         v.version_number,
         v.field_name,
         v.previous_value,
         v.new_value,
         v.changed_by,
         changer.name AS changed_by_name,
         v.approved_by,
         approver.name AS approved_by_name,
         v.approved_at
       FROM temple_content_versions v
       JOIN temples t ON t.id = v.temple_id
       JOIN users changer ON changer.id = v.changed_by
       JOIN users approver ON approver.id = v.approved_by
       WHERE 1 = 1
         ${scope.clause}
       ORDER BY v.approved_at DESC, v.id DESC`,
      scope.params
    );
    return normalizeRows(rows);
  }

  static async getAartiVersions(actor) {
    const scope = this.scopeClause(actor, 't');
    const [rows] = await db.query(
      `SELECT
         v.id,
         v.temple_id,
         t.name AS temple_name,
         v.aarti_id,
         v.request_id,
         v.version_number,
         v.previous_value,
         v.new_value,
         v.changed_by,
         changer.name AS changed_by_name,
         v.approved_by,
         approver.name AS approved_by_name,
         v.approved_at
       FROM aarti_versions v
       JOIN temples t ON t.id = v.temple_id
       JOIN users changer ON changer.id = v.changed_by
       JOIN users approver ON approver.id = v.approved_by
       WHERE 1 = 1
         ${scope.clause}
       ORDER BY v.approved_at DESC, v.id DESC`,
      scope.params
    );
    return normalizeRows(rows);
  }

  static async getEventVersions(actor) {
    const scope = this.scopeClause(actor, 't');
    const [rows] = await db.query(
      `SELECT
         v.id,
         v.temple_id,
         t.name AS temple_name,
         v.event_id,
         e.name AS event_name,
         e.date AS event_date,
         e.published_status,
         e.published_at,
         v.request_id,
         v.version_number,
         v.previous_value,
         v.new_value,
         v.changed_by,
         changer.name AS changed_by_name,
         v.approved_by,
         approver.name AS approved_by_name,
         v.approved_at
       FROM event_versions v
       JOIN temples t ON t.id = v.temple_id
       JOIN events e ON e.id = v.event_id
       JOIN users changer ON changer.id = v.changed_by
       JOIN users approver ON approver.id = v.approved_by
       WHERE COALESCE(e.is_deleted, 0) = 0
         AND UPPER(COALESCE(e.published_status, 'PUBLISHED')) IN ('PUBLISHED', 'ACTIVE')
         ${scope.clause}
       ORDER BY v.approved_at DESC, v.id DESC`,
      scope.params
    );
    return normalizeRows(rows);
  }

  static async getMediaPublications(actor) {
    const scope = this.scopeClause(actor, 't');
    const [rows] = await db.query(
      `SELECT
         ma.id,
         ma.temple_id,
         t.name AS temple_name,
         ma.asset_type,
         ma.file_type,
         ma.media_type,
         ma.url AS file_url,
         ma.title,
         ma.description,
         ma.tags,
         ma.uploaded_by,
         uploader.name AS uploaded_by_name,
         ma.published_by,
         publisher.name AS published_by_name,
         ma.published_at,
         ma.status
       FROM media_assets ma
       JOIN temples t ON t.id = ma.temple_id
       LEFT JOIN users uploader ON uploader.id = ma.uploaded_by
       LEFT JOIN users publisher ON publisher.id = ma.published_by
       WHERE ma.status = 'published'
         ${scope.clause}
       ORDER BY ma.published_at DESC, ma.id DESC`,
      scope.params
    );
    return rows.map((row) => ({ ...row, tags: parseMaybeJson(row.tags) }));
  }
}

module.exports = PublishedContentModel;
