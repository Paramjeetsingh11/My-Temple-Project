const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');
const AartiGovernanceModel = require('../models/aartiGovernanceModel');
const AartiModel = require('../models/aartiModel');
const TenantAccessModel = require('../models/tenantAccessModel');
const AuditService = require('./auditService');
const NotificationService = require('./notificationService');
const { db } = require('../config/db');
const { STATUS, isValidTransition } = require('../utils/workflowTransitions');

const AARTI_FIELDS = [
  'aarti_name',
  'description',
  'start_time',
  'end_time',
  'schedule_type',
  'recurrence_pattern',
  'valid_from',
  'valid_until'
];

const JSON_FIELDS = new Set(['recurrence_pattern']);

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
  for (const field of AARTI_FIELDS) {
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

class AartiGovernanceService {
  static async getCurrentContent(aartiId) {
    if (!aartiId) return null;
    const aarti = await AartiModel.getById(aartiId);
    if (!aarti) throw new Error('Aarti not found');

    const current = {};
    for (const field of AARTI_FIELDS) {
      current[field] = JSON_FIELDS.has(field) ? parseJsonMaybe(aarti[field]) : aarti[field];
    }
    return current;
  }

  static async validateScheduleConflict(templeId, draftContent, excludeAartiId = null) {
    // Only fetch active / published schedules for conflict validation
    const existing = await AartiModel.getByTemple(templeId);
    
    // Convert new times to minutes since midnight
    const newStart = draftContent.start_time ? this.timeToMinutes(draftContent.start_time) : null;
    const newEnd = draftContent.end_time ? this.timeToMinutes(draftContent.end_time) : null;

    if (newStart === null || newEnd === null) return;

    for (const aarti of existing) {
      if (excludeAartiId && Number(aarti.id) === Number(excludeAartiId)) continue;
      
      const exStart = this.timeToMinutes(aarti.start_time);
      const exEnd = this.timeToMinutes(aarti.end_time);

      if (exStart !== null && exEnd !== null) {
        if ((newStart >= exStart && newStart < exEnd) || 
            (newEnd > exStart && newEnd <= exEnd) ||
            (newStart <= exStart && newEnd >= exEnd)) {
            // For now, strict overlap block. Later could check schedule_type and recurrence.
            throw new Error(`Schedule conflict with existing Aarti: ${aarti.aarti_name} (${aarti.start_time} - ${aarti.end_time})`);
        }
      }
    }
  }

  static timeToMinutes(timeStr) {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  static async createDraft(operatorId, data) {
    const templeId = Number(data.temple_id || data.templeId);
    const aartiId = data.aarti_id ? Number(data.aarti_id) : null;
    const draftContent = normalizeContent(data.content || data.draft_content || data);
    
    if (!templeId || Object.keys(draftContent).length === 0) {
      throw new Error('temple_id and at least one content field are required');
    }

    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, templeId);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    await this.validateScheduleConflict(templeId, draftContent, aartiId);

    const currentContent = await this.getCurrentContent(aartiId);
    const draftId = await AartiGovernanceModel.createDraft({
      templeId,
      aartiId,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent
    });

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_CREATED', templeId, { draftId, aartiId });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async updateDraft(operatorId, draftId, data) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only edit your own aarti drafts');
    }
    if (!['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status)) {
      throw new Error(`Only draft, withdrawn, or rejected drafts can be edited. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const currentDraft = normalizeDraftRow(draft).draft_content_json || {};
    const nextContent = normalizeContent({ ...currentDraft, ...(data.content || data.draft_content || data) });
    if (Object.keys(nextContent).length === 0) throw new Error('At least one content field is required');

    await this.validateScheduleConflict(draft.temple_id, nextContent, draft.aarti_id);

    const updated = await AartiGovernanceModel.updateDraft(draftId, nextContent);
    if (!updated) throw new Error('Draft could not be updated in its current status');

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_UPDATED', draft.temple_id, { draftId, aartiId: draft.aarti_id });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async submitDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only submit your own aarti drafts');
    }
    if (draft.status === 'REJECTED') {
      return this.resubmitDraft(operatorId, draftId, {});
    }
    if (!['DRAFT', 'WITHDRAWN'].includes(draft.status)) {
      throw new Error(`Only draft or withdrawn drafts can be submitted. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const assignedTrusteeId = await TenantAccessModel.getTrusteeForTemple(draft.temple_id);
    if (!assignedTrusteeId) throw new Error('No trustee assigned to this temple. Please contact administrator.');

    const requestId = await ApprovalWorkflowModel.createRequest({
      request_type: 'AARTI_GOVERNANCE_UPDATE',
      temple_id: draft.temple_id,
      submitted_by: operatorId,
      assigned_trustee_id: assignedTrusteeId,
      payload_json: {
        draft_id: Number(draftId),
        aarti_id: draft.aarti_id,
        previous_content: normalizeDraftRow(draft).previous_content_json,
        new_content: normalizeDraftRow(draft).draft_content_json
      }
    });

    await AartiGovernanceModel.markSubmitted({ draftId, requestId, submittedBy: operatorId, assignedTrusteeId });
    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: operatorId,
      action: 'CONTENT_SUBMITTED',
      new_status: STATUS.PENDING,
      remarks: 'Aarti draft submitted for trustee review'
    });
    await NotificationService.notifySubmission({
      trusteeId: assignedTrusteeId,
      operatorId,
      requestId,
      draftId,
      templeId: draft.temple_id,
      kind: 'AARTI_GOVERNANCE_UPDATE'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_SUBMITTED', draft.temple_id, { draftId, requestId });
    return { draftId: Number(draftId), requestId };
  }

  static async withdrawDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only withdraw your own drafts');
    }
    if (draft.status !== 'SUBMITTED') {
      throw new Error(`Only submitted drafts can be withdrawn. Current status: ${draft.status}`);
    }
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request || request.status !== STATUS.PENDING) {
      throw new Error('Only pending requests can be withdrawn');
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await AartiGovernanceModel.markWithdrawn(draftId);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: operatorId,
      action: 'CONTENT_WITHDRAWN',
      previous_status: request.status,
      new_status: STATUS.WITHDRAWN,
      remarks: 'Aarti draft withdrawn by operator'
    });
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'CONTENT_WITHDRAWN', draft.temple_id, { draftId, requestId: draft.request_id });
  }

  static async resubmitDraft(operatorId, draftId, data = {}) {
    const oldDraft = await this.requireDraft(draftId);
    if (Number(oldDraft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only resubmit your own drafts');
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
    
    await this.validateScheduleConflict(oldDraft.temple_id, nextContent, oldDraft.aarti_id);

    const currentContent = await this.getCurrentContent(oldDraft.aarti_id);
    const newDraftId = await AartiGovernanceModel.createDraft({
      templeId: oldDraft.temple_id,
      aartiId: oldDraft.aarti_id,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent: nextContent
    });
    await AartiGovernanceModel.markResubmitted(draftId, newDraftId);

    if (oldDraft.request_id) {
      await ApprovalWorkflowModel.updateStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.updateContentSubmissionStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.logAction({
        request_id: oldDraft.request_id,
        action_by: operatorId,
        action: 'CONTENT_RESUBMITTED',
        previous_status: STATUS.REJECTED,
        new_status: STATUS.RESUBMITTED,
        remarks: `Resubmitted as Aarti draft #${newDraftId}`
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
      throw new Error('Unauthorized: request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.PUBLISHED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.PUBLISHED}`);
    }

    const normalized = normalizeDraftRow(draft);
    const draftContent = normalized.draft_content_json || {};
    
    let aartiIdToVersion = draft.aarti_id;

    // Apply to live aarti_schedules
    if (!draft.aarti_id) {
      // Create new Aarti
      aartiIdToVersion = await AartiModel.create({
        temple_id: draft.temple_id,
        ...draftContent,
        created_by: draft.created_by
      });
      // Update draft to link to newly created aarti_id
      await db.query('UPDATE aarti_drafts SET aarti_id = ? WHERE id = ?', [aartiIdToVersion, draftId]);
    } else {
      // Update existing Aarti
      await AartiModel.update(draft.aarti_id, {
        ...draftContent,
        updated_by: trusteeId
      });
    }

    // Mark as published in DB
    await db.query('UPDATE aarti_schedules SET published_status = "PUBLISHED", published_by = ?, published_at = NOW(), status = "active", is_deleted = FALSE WHERE id = ?', [trusteeId, aartiIdToVersion]);

    const versionNumber = (await AartiGovernanceModel.getLatestVersionNumber(aartiIdToVersion)) + 1;
    await AartiGovernanceModel.insertVersionRow({
      templeId: draft.temple_id,
      aartiId: aartiIdToVersion,
      draftId: Number(draftId),
      requestId: draft.request_id,
      versionNumber,
      previousValue: normalized.previous_content_json || {},
      newValue: draftContent,
      changedBy: draft.created_by,
      approvedBy: trusteeId
    });

    await ApprovalWorkflowModel.updateStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      approved_by: trusteeId,
      remarks: notes || 'Aarti approved'
    });
    
    await AartiGovernanceModel.markApproved(draftId, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'CONTENT_APPROVED',
      previous_status: request.status,
      new_status: STATUS.PUBLISHED,
      remarks: notes || `Aarti V${versionNumber} approved`
    });
    await NotificationService.notifyDecision({
      operatorId: draft.created_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'AARTI_GOVERNANCE_UPDATE',
      approved: true
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'CONTENT_APPROVED', draft.temple_id, { draftId, requestId: draft.request_id, versionNumber });
    return { versionNumber, aartiId: aartiIdToVersion };
  }

  static async rejectDraft(trusteeId, draftId, reason, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted drafts can be rejected. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.REJECTED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.REJECTED}`);
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, {
      status: STATUS.REJECTED,
      reviewed_by: trusteeId,
      rejection_reason: reason
    });
    await AartiGovernanceModel.markRejected(draftId, reason, notes);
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
      kind: 'AARTI_GOVERNANCE_UPDATE',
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
    const rows = await AartiGovernanceModel.getDraftsByOperator(operatorId);
    return rows.map(normalizeDraftRow);
  }

  static async getReviewQueue(trusteeId) {
    const rows = await AartiGovernanceModel.getReviewQueue(trusteeId);
    return rows.map(normalizeDraftRow);
  }

  static async getHistory(actor, aartiId) {
    const [drafts, versions] = await Promise.all([
      db.query(
        `SELECT d.*, u.name AS submitted_by_name
         FROM aarti_drafts d
         JOIN users u ON u.id = d.created_by
         WHERE d.aarti_id = ?
         ORDER BY d.created_at DESC`,
        [aartiId]
      ).then(([rows]) => rows.map(normalizeDraftRow)),
      AartiGovernanceModel.getVersions(aartiId)
    ]);
    return { drafts, versions };
  }

  static async getVersions(actor, aartiId) {
    return AartiGovernanceModel.getVersions(aartiId);
  }

  static async getComments(actor, aartiId) {
    // For comments, we find the latest request tied to this aarti
    const [rows] = await db.query(
      `SELECT r.id FROM approval_requests r
       JOIN aarti_drafts d ON d.request_id = r.id
       WHERE d.aarti_id = ?
       ORDER BY r.created_at DESC LIMIT 1`,
      [aartiId]
    );
    if (!rows[0]) return [];
    
    const [comments] = await db.query(
      `SELECT c.*, u.name AS comment_by_name 
       FROM approval_comments c 
       JOIN users u ON u.id = c.comment_by 
       WHERE c.request_id = ? 
       ORDER BY c.created_at ASC`,
      [rows[0].id]
    );
    return comments;
  }

  static async requireDraft(draftId) {
    const draft = await AartiGovernanceModel.getDraftById(draftId);
    if (!draft) throw new Error('Aarti draft not found');
    return draft;
  }

  static async assertCanAccessDraft(actor, draft) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN') return true;
    if (role === 'OPERATOR') {
      if (Number(draft.created_by) !== Number(actor.id)) throw new Error('Unauthorized: draft does not belong to this operator');
      return true;
    }
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, draft.temple_id);
      if (!ownsTemple || (draft.assigned_trustee_id && Number(draft.assigned_trustee_id) !== Number(actor.id))) {
        throw new Error('Unauthorized: draft does not belong to this trustee ecosystem');
      }
      return true;
    }
    throw new Error('Unauthorized: access denied');
  }

  static async logPlatformAudit(actorId, actorRole, actionType, templeId, metadata) {
    await AuditService.logAction({
      actorId,
      actorRole,
      actionType,
      entityType: 'aarti_schedules',
      entityId: templeId,
      metadata
    });
  }
}

module.exports = AartiGovernanceService;
