const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');
const TempleContentModel = require('../models/templeContentGovernanceModel');
const TenantAccessModel = require('../models/tenantAccessModel');
const AuditService = require('./auditService');
const NotificationService = require('./notificationService');
const { db } = require('../config/db');
const { STATUS, isValidTransition } = require('../utils/workflowTransitions');

const CONTENT_FIELDS = [
  'description',
  'history',
  'timings',
  'facilities',
  'rules',
  'contact_information',
  'announcements',
  'images_metadata'
];

const JSON_FIELDS = new Set(['facilities', 'contact_information', 'announcements', 'images_metadata']);

const parseJsonMaybe = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const normalizeContent = (content = {}) => {
  const normalized = {};
  for (const field of CONTENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(content, field)) {
      normalized[field] = content[field];
    }
  }
  return normalized;
};

const normalizeDraftRow = (draft) => {
  if (!draft) return draft;
  return {
    ...draft,
    previous_content_json: parseJsonMaybe(draft.previous_content_json),
    draft_content_json: parseJsonMaybe(draft.draft_content_json)
  };
};

class TempleContentGovernanceService {
  static async getCurrentContent(templeId) {
    const [rows] = await db.query(
      `SELECT id, description, history, timings, facilities, rules, contact_information, announcements, images_metadata
       FROM temples
       WHERE id = ?`,
      [templeId]
    );
    if (!rows[0]) throw new Error('Temple not found');

    const current = {};
    for (const field of CONTENT_FIELDS) {
      current[field] = JSON_FIELDS.has(field) ? parseJsonMaybe(rows[0][field]) : rows[0][field];
    }
    return current;
  }

  static async createDraft(operatorId, data) {
    const templeId = Number(data.temple_id || data.templeId);
    const draftContent = normalizeContent(data.content || data.draft_content || data);
    if (!templeId || Object.keys(draftContent).length === 0) {
      throw new Error('temple_id and at least one content field are required');
    }

    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, templeId);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const currentContent = await this.getCurrentContent(templeId);
    const draftId = await TempleContentModel.createDraft({
      templeId,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent
    });

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_CREATED', templeId, { draftId });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async updateDraft(operatorId, draftId, data) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only edit your own content drafts');
    }
    if (!['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status)) {
      throw new Error(`Only draft, withdrawn, or rejected content can be edited. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const currentDraft = normalizeDraftRow(draft).draft_content_json || {};
    const nextContent = normalizeContent({ ...currentDraft, ...(data.content || data.draft_content || data) });
    if (Object.keys(nextContent).length === 0) throw new Error('At least one content field is required');

    const updated = await TempleContentModel.updateDraft(draftId, nextContent);
    if (!updated) throw new Error('Draft could not be updated in its current status');

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_UPDATED', draft.temple_id, { draftId });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async submitDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only submit your own content drafts');
    }
    if (draft.status === 'REJECTED') {
      return this.resubmitDraft(operatorId, draftId);
    }
    if (!['DRAFT', 'WITHDRAWN'].includes(draft.status)) {
      throw new Error(`Only draft or withdrawn content can be submitted. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const assignedTrusteeId = await TenantAccessModel.getTrusteeForTemple(draft.temple_id);
    if (!assignedTrusteeId) throw new Error('No trustee assigned to this temple. Please contact administrator.');

    const requestId = await ApprovalWorkflowModel.createRequest({
      request_type: 'TEMPLE_CONTENT_UPDATE',
      temple_id: draft.temple_id,
      submitted_by: operatorId,
      assigned_trustee_id: assignedTrusteeId,
      payload_json: {
        draft_id: Number(draftId),
        previous_content: normalizeDraftRow(draft).previous_content_json,
        new_content: normalizeDraftRow(draft).draft_content_json
      }
    });

    await TempleContentModel.markSubmitted({ draftId, requestId, submittedBy: operatorId, assignedTrusteeId });
    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: operatorId,
      action: 'CONTENT_SUBMITTED',
      new_status: STATUS.PENDING,
      remarks: 'Temple content draft submitted for trustee review'
    });
    await NotificationService.notifySubmission({
      trusteeId: assignedTrusteeId,
      operatorId,
      requestId,
      draftId,
      templeId: draft.temple_id,
      kind: 'TEMPLE_CONTENT_UPDATE'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_SUBMITTED', draft.temple_id, { draftId, requestId });
    return { draftId: Number(draftId), requestId };
  }

  static async withdrawDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only withdraw your own content drafts');
    }
    if (draft.status !== 'SUBMITTED') {
      throw new Error(`Only submitted drafts can be withdrawn. Current status: ${draft.status}`);
    }
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request || request.status !== STATUS.PENDING) {
      throw new Error('Only pending content requests can be withdrawn');
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await TempleContentModel.markWithdrawn(draftId);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: operatorId,
      action: 'CONTENT_WITHDRAWN',
      previous_status: request.status,
      new_status: STATUS.WITHDRAWN,
      remarks: 'Temple content draft withdrawn by operator'
    });
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_WITHDRAWN', draft.temple_id, { draftId, requestId: draft.request_id });
  }

  static async resubmitDraft(operatorId, draftId, data = {}) {
    const oldDraft = await this.requireDraft(draftId);
    if (Number(oldDraft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only resubmit your own content drafts');
    }
    if (!['REJECTED', 'WITHDRAWN'].includes(oldDraft.status)) {
      throw new Error(`Only rejected or withdrawn drafts can be resubmitted. Current status: ${oldDraft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, oldDraft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const oldNormalized = normalizeDraftRow(oldDraft);
    const nextContent = normalizeContent({
      ...(oldNormalized.draft_content_json || {}),
      ...(data.content || data.draft_content || data)
    });
    const currentContent = await this.getCurrentContent(oldDraft.temple_id);
    const newDraftId = await TempleContentModel.createDraft({
      templeId: oldDraft.temple_id,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent: nextContent
    });
    await TempleContentModel.markResubmitted(draftId, newDraftId);

    if (oldDraft.request_id) {
      await ApprovalWorkflowModel.updateStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.updateContentSubmissionStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.logAction({
        request_id: oldDraft.request_id,
        action_by: operatorId,
        action: 'CONTENT_RESUBMITTED',
        previous_status: STATUS.REJECTED,
        new_status: STATUS.RESUBMITTED,
        remarks: `Resubmitted as content draft #${newDraftId}`
      });
    }

    const submission = await this.submitDraft(operatorId, newDraftId);
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_RESUBMITTED', oldDraft.temple_id, { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId });
    return { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId };
  }

  static async approveDraft(trusteeId, draftId, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted drafts can be approved. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: content request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.PUBLISHED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.PUBLISHED}`);
    }

    const normalized = normalizeDraftRow(draft);
    const changes = this.diffContent(normalized.previous_content_json || {}, normalized.draft_content_json || {});
    const versionNumber = (await TempleContentModel.getLatestVersionNumber(draft.temple_id)) + 1;

    await this.applyContentToTemple(draft.temple_id, normalized.draft_content_json || {});
    if (changes.length > 0) {
      await TempleContentModel.insertVersionRows({
        templeId: draft.temple_id,
        draftId: Number(draftId),
        requestId: draft.request_id,
        versionNumber,
        changes,
        changedBy: draft.created_by,
        approvedBy: trusteeId
      });
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      approved_by: trusteeId,
      remarks: notes || 'Temple content approved'
    });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      published_by: trusteeId
    });
    await TempleContentModel.markApproved(draftId, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'CONTENT_APPROVED',
      previous_status: request.status,
      new_status: STATUS.PUBLISHED,
      remarks: notes || `Temple content V${versionNumber} approved`
    });
    await NotificationService.notifyDecision({
      operatorId: draft.created_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'TEMPLE_CONTENT_UPDATE',
      approved: true
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'CONTENT_APPROVED', draft.temple_id, { draftId, requestId: draft.request_id, versionNumber });
    return { versionNumber, changes };
  }

  static async rejectDraft(trusteeId, draftId, reason, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted drafts can be rejected. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: content request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.REJECTED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.REJECTED}`);
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, {
      status: STATUS.REJECTED,
      reviewed_by: trusteeId,
      rejection_reason: reason
    });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, {
      status: STATUS.REJECTED,
      reviewed_by: trusteeId,
      rejection_reason: reason
    });
    await TempleContentModel.markRejected(draftId, reason, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'CONTENT_REJECTED',
      previous_status: request.status,
      new_status: STATUS.REJECTED,
      remarks: reason
    });
    await NotificationService.notifyDecision({
      operatorId: draft.created_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'TEMPLE_CONTENT_UPDATE',
      approved: false,
      reason
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'CONTENT_REJECTED', draft.temple_id, { draftId, requestId: draft.request_id, reason });
  }

  static async getDraftForActor(actor, draftId) {
    const draft = await this.requireDraft(draftId);
    await this.assertCanAccessDraft(actor, draft);
    return normalizeDraftRow(draft);
  }

  static async getOperatorDrafts(operatorId) {
    const rows = await TempleContentModel.getDraftsByOperator(operatorId);
    return rows.map(normalizeDraftRow);
  }

  static async getReviewQueue(actor) {
    const role = String(actor?.role || '').toUpperCase();
    const rows = role === 'SUPER_ADMIN'
      ? await TempleContentModel.getAllReviewQueue()
      : await TempleContentModel.getReviewQueue(actor.id || actor);
    return rows.map(normalizeDraftRow);
  }

  static async addComment(actor, draftId, comment) {
    const ApprovalWorkflowService = require('./approvalWorkflowService');
    const draft = await this.getDraftForActor(actor, draftId);
    if (!draft.request_id) throw new Error('Draft has not been submitted yet');
    const commentId = await ApprovalWorkflowService.addComment(actor, draft.request_id, comment);
    return { commentId, requestId: draft.request_id };
  }

  static async getDraftWorkflowHistory(actor, draftId) {
    const ApprovalWorkflowService = require('./approvalWorkflowService');
    const draft = await this.getDraftForActor(actor, draftId);
    if (!draft.request_id) {
      return { draft, request: null, comments: [], auditLogs: [] };
    }
    return ApprovalWorkflowService.getRequestHistory(actor, draft.request_id);
  }

  static async compareDraft(actor, draftId) {
    const draft = await this.getDraftForActor(actor, draftId);
    return {
      draft,
      oldContent: draft.previous_content_json || {},
      newContent: draft.draft_content_json || {},
      changes: this.diffContent(draft.previous_content_json || {}, draft.draft_content_json || {})
    };
  }

  static async getVersions(actor, templeId) {
    await this.assertCanAccessTemple(actor, templeId);
    return TempleContentModel.getVersions(templeId);
  }

  static async getHistory(actor, templeId) {
    await this.assertCanAccessTemple(actor, templeId);
    const [drafts, versions] = await Promise.all([
      db.query(
        `SELECT d.*, u.name AS submitted_by_name
         FROM temple_content_drafts d
         JOIN users u ON u.id = d.created_by
         WHERE d.temple_id = ?
         ORDER BY d.created_at DESC`,
        [templeId]
      ).then(([rows]) => rows.map(normalizeDraftRow)),
      TempleContentModel.getVersions(templeId)
    ]);
    return { drafts, versions };
  }

  static async compareVersions(actor, templeId, fromVersion, toVersion) {
    await this.assertCanAccessTemple(actor, templeId);
    const versions = await TempleContentModel.getVersions(templeId);
    const fromRows = versions.filter((v) => Number(v.version_number) === Number(fromVersion));
    const toRows = versions.filter((v) => Number(v.version_number) === Number(toVersion));
    return {
      fromVersion: Number(fromVersion),
      toVersion: Number(toVersion),
      changes: CONTENT_FIELDS.map((field) => ({
        field,
        fromValue: parseJsonMaybe(fromRows.find((v) => v.field_name === field)?.new_value),
        toValue: parseJsonMaybe(toRows.find((v) => v.field_name === field)?.new_value)
      }))
    };
  }

  static async requireDraft(draftId) {
    const draft = await TempleContentModel.getDraftById(draftId);
    if (!draft) throw new Error('Content draft not found');
    return draft;
  }

  static async assertCanAccessDraft(actor, draft) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN') return true;
    if (role === 'OPERATOR') {
      if (Number(draft.created_by) !== Number(actor.id)) throw new Error('Unauthorized: content draft does not belong to this operator');
      return true;
    }
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, draft.temple_id);
      if (!ownsTemple || (draft.assigned_trustee_id && Number(draft.assigned_trustee_id) !== Number(actor.id))) {
        throw new Error('Unauthorized: content draft does not belong to this trustee ecosystem');
      }
      return true;
    }
    throw new Error('Unauthorized: content governance access denied');
  }

  static async assertCanAccessTemple(actor, templeId) {
    const allowed = await TenantAccessModel.canAccessTemple(actor, templeId);
    if (!allowed) throw new Error('Unauthorized: temple is outside your scope');
  }

  static diffContent(previousContent, newContent) {
    const changes = [];
    for (const field of CONTENT_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(newContent, field)) continue;
      const previousValue = previousContent[field] ?? null;
      const newValue = newContent[field] ?? null;
      if (JSON.stringify(previousValue) !== JSON.stringify(newValue)) {
        changes.push({ field, previousValue, newValue });
      }
    }
    return changes;
  }

  static async applyContentToTemple(templeId, content) {
    const fields = [];
    const values = [];
    for (const field of CONTENT_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(content, field)) continue;
      fields.push(`\`${field}\` = ?`);
      values.push(JSON_FIELDS.has(field) ? JSON.stringify(content[field] ?? null) : content[field]);
    }
    if (fields.length === 0) return;
    values.push(templeId);
    await db.query(
      `UPDATE temples
       SET ${fields.join(', ')}, last_reviewed_at = NOW(), published_at = NOW(), status = 'published', visibility = 'public'
       WHERE id = ?`,
      values
    );
  }

  static async logPlatformAudit(actorId, actorRole, actionType, templeId, metadata) {
    await AuditService.logAction({
      actorId,
      actorRole,
      actionType,
      entityType: 'temple_content',
      entityId: templeId,
      metadata
    });
  }
}

module.exports = TempleContentGovernanceService;
