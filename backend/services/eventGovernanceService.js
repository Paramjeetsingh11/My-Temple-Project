const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');
const EventGovernanceModel = require('../models/eventGovernanceModel');
const EventModel = require('../models/eventModel');
const TenantAccessModel = require('../models/tenantAccessModel');
const AuditService = require('./auditService');
const NotificationService = require('./notificationService');
const { db } = require('../config/db');
const { STATUS, isValidTransition } = require('../utils/workflowTransitions');

const EVENT_FIELDS = ['name', 'date', 'description', 'image'];

const parseJsonMaybe = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const normalizeDate = (value) => {
  if (!value) return value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
};

const normalizeContent = (content = {}) => {
  const normalized = {};
  for (const field of EVENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(content, field)) {
      normalized[field] = field === 'date' ? normalizeDate(content[field]) : content[field];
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

class EventGovernanceService {
  static async getLiveEventsByTemple(templeId) {
    return EventModel.getByTemple(templeId);
  }

  static async getEventsByTempleForActor(actor, templeId) {
    const role = String(actor?.role || '').toUpperCase();
    if (!actor || role === 'DEVOTEE' || role === 'USER') {
      return EventModel.getByTemple(templeId);
    }
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      return EventModel.getByTempleForAdmin(templeId);
    }
    const canAccess = await TenantAccessModel.canAccessTemple(actor, templeId);
    if (!canAccess) throw new Error('Unauthorized: temple is outside your scope');
    return EventModel.getByTempleForAdmin(templeId);
  }

  static async getAllEventsForActor(actor) {
    const role = String(actor?.role || '').toUpperCase();
    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
      throw new Error('Unauthorized: only super admins can list all events');
    }
    return EventModel.getAll();
  }

  static async getCurrentContent(eventId) {
    if (!eventId) return null;
    const event = await EventModel.getById(eventId);
    if (!event) throw new Error('Event not found');

    const current = {};
    for (const field of EVENT_FIELDS) {
      current[field] = field === 'date' ? normalizeDate(event[field]) : event[field];
    }
    return current;
  }

  static async createDraft(operatorId, data) {
    const templeId = Number(data.temple_id || data.templeId);
    const eventId = data.event_id ? Number(data.event_id) : null;
    const draftContent = normalizeContent(data.content || data.draft_content || data);

    if (!templeId || Object.keys(draftContent).length === 0) {
      throw new Error('temple_id and at least one event field are required');
    }
    if (!draftContent.name || !draftContent.date) {
      throw new Error('Event name and date are required');
    }

    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, templeId);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const currentContent = await this.getCurrentContent(eventId);
    const draftId = await EventGovernanceModel.createDraft({
      templeId,
      eventId,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent
    });

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'EVENT_DRAFT_CREATED', templeId, { draftId, eventId });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async updateDraft(operatorId, draftId, data) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only edit your own event drafts');
    }
    if (!['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status)) {
      throw new Error(`Only draft, withdrawn, or rejected event drafts can be edited. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const currentDraft = normalizeDraftRow(draft).draft_content_json || {};
    const nextContent = normalizeContent({ ...currentDraft, ...(data.content || data.draft_content || data) });
    if (!nextContent.name || !nextContent.date) throw new Error('Event name and date are required');

    const updated = await EventGovernanceModel.updateDraft(draftId, nextContent);
    if (!updated) throw new Error('Draft could not be updated in its current status');

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'EVENT_DRAFT_UPDATED', draft.temple_id, { draftId, eventId: draft.event_id });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async createDirect(userId, role, data) {
    const templeId = Number(data.temple_id || data.templeId);
    const userRole = String(role || '').toUpperCase();
    const content = normalizeContent(data.content || data);
    if (!templeId || !content.name || !content.date) throw new Error('temple_id, name, and date are required');

    if (userRole !== 'SUPER_ADMIN') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(userId, templeId);
      if (!ownsTemple) throw new Error('Unauthorized: You are not assigned to this temple.');
    }

    const eventId = await EventModel.create({
      temple_id: templeId,
      ...content,
      created_by: userId,
      approved_by: userId,
      published_by: userId
    });
    await EventGovernanceModel.insertVersionRow({
      templeId,
      eventId,
      draftId: null,
      requestId: null,
      versionNumber: 1,
      previousValue: {},
      newValue: content,
      changedBy: userId,
      approvedBy: userId
    });
    await this.logPlatformAudit(userId, userRole, 'EVENT_PUBLISHED_DIRECT', templeId, { eventId });
    return { eventId };
  }

  static async updateDirect(userId, role, eventId, data) {
    const event = await EventModel.getById(eventId);
    if (!event) throw new Error('Event not found');
    const userRole = String(role || '').toUpperCase();
    if (userRole !== 'SUPER_ADMIN') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(userId, event.temple_id);
      if (!ownsTemple) throw new Error('Unauthorized: You are not assigned to this temple.');
    }
    const content = normalizeContent(data.content || data);
    const previousContent = await this.getCurrentContent(eventId);
    await EventModel.update(eventId, {
      ...content,
      updated_by: userId,
      approved_by: userId,
      approved_at: new Date(),
      reviewed_by: userId,
      published_by: userId,
      published_at: new Date()
    });
    const newContent = normalizeContent({ ...previousContent, ...content });
    const versionNumber = (await EventGovernanceModel.getLatestVersionNumber(eventId)) + 1;
    await EventModel.update(eventId, { version_number: versionNumber });
    await EventGovernanceModel.insertVersionRow({
      templeId: event.temple_id,
      eventId: Number(eventId),
      draftId: null,
      requestId: null,
      versionNumber,
      previousValue: previousContent,
      newValue: newContent,
      changedBy: userId,
      approvedBy: userId
    });
    await this.logPlatformAudit(userId, userRole, 'EVENT_UPDATED_DIRECT', event.temple_id, { eventId });
    return { eventId: Number(eventId), versionNumber };
  }

  static async submitDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only submit your own event drafts');
    }
    if (draft.status === 'REJECTED') {
      return this.resubmitDraft(operatorId, draftId, {});
    }
    if (!['DRAFT', 'WITHDRAWN'].includes(draft.status)) {
      throw new Error(`Only draft or withdrawn event drafts can be submitted. Current status: ${draft.status}`);
    }

    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const assignedTrusteeId = await TenantAccessModel.getTrusteeForTemple(draft.temple_id);
    if (!assignedTrusteeId) throw new Error('No trustee assigned to this temple. Please contact administrator.');

    const normalized = normalizeDraftRow(draft);
    const requestId = await ApprovalWorkflowModel.createRequest({
      request_type: 'EVENT_UPDATE',
      temple_id: draft.temple_id,
      submitted_by: operatorId,
      assigned_trustee_id: assignedTrusteeId,
      payload_json: {
        draft_id: Number(draftId),
        event_id: draft.event_id,
        previous_content: normalized.previous_content_json,
        new_content: normalized.draft_content_json
      }
    });

    await EventGovernanceModel.markSubmitted({ draftId, requestId, submittedBy: operatorId, assignedTrusteeId });
    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: operatorId,
      action: 'EVENT_SUBMITTED',
      new_status: STATUS.PENDING,
      remarks: 'Event draft submitted for trustee review'
    });
    await NotificationService.notifySubmission({
      trusteeId: assignedTrusteeId,
      operatorId,
      requestId,
      draftId,
      templeId: draft.temple_id,
      kind: 'EVENT_UPDATE'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'EVENT_SUBMITTED', draft.temple_id, { draftId, requestId });
    return { draftId: Number(draftId), requestId };
  }

  static async withdrawDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only withdraw your own event drafts');
    }
    if (draft.status !== 'SUBMITTED') {
      throw new Error(`Only submitted event drafts can be withdrawn. Current status: ${draft.status}`);
    }
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request || request.status !== STATUS.PENDING) throw new Error('Only pending event requests can be withdrawn');

    await ApprovalWorkflowModel.updateStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await EventGovernanceModel.markWithdrawn(draftId);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: operatorId,
      action: 'EVENT_WITHDRAWN',
      previous_status: request.status,
      new_status: STATUS.WITHDRAWN,
      remarks: 'Event draft withdrawn by operator'
    });
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'EVENT_WITHDRAWN', draft.temple_id, { draftId, requestId: draft.request_id });
  }

  static async resubmitDraft(operatorId, draftId, data = {}) {
    const oldDraft = await this.requireDraft(draftId);
    if (Number(oldDraft.created_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only resubmit your own event drafts');
    }
    if (!['REJECTED', 'WITHDRAWN'].includes(oldDraft.status)) {
      throw new Error(`Only rejected or withdrawn event drafts can be resubmitted. Current status: ${oldDraft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, oldDraft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const oldNormalized = normalizeDraftRow(oldDraft);
    const nextContent = normalizeContent({
      ...(oldNormalized.draft_content_json || {}),
      ...(data.content || data.draft_content || data)
    });
    const currentContent = await this.getCurrentContent(oldDraft.event_id);
    const newDraftId = await EventGovernanceModel.createDraft({
      templeId: oldDraft.temple_id,
      eventId: oldDraft.event_id,
      createdBy: operatorId,
      previousContent: currentContent,
      draftContent: nextContent
    });
    await EventGovernanceModel.markResubmitted(draftId, newDraftId);

    if (oldDraft.request_id) {
      await ApprovalWorkflowModel.updateStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.updateContentSubmissionStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.logAction({
        request_id: oldDraft.request_id,
        action_by: operatorId,
        action: 'EVENT_RESUBMITTED',
        previous_status: STATUS.REJECTED,
        new_status: STATUS.RESUBMITTED,
        remarks: `Resubmitted as event draft #${newDraftId}`
      });
    }

    const submission = await this.submitDraft(operatorId, newDraftId);
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'EVENT_RESUBMITTED', oldDraft.temple_id, { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId });
    return { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId };
  }

  static async approveDraft(trusteeId, draftId, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted event drafts can be approved. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: event request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.PUBLISHED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.PUBLISHED}`);
    }

    const normalized = normalizeDraftRow(draft);
    const draftContent = normalized.draft_content_json || {};
    let eventIdToVersion = draft.event_id;

    if (!draft.event_id) {
      eventIdToVersion = await EventModel.create({
        temple_id: draft.temple_id,
        ...draftContent,
        created_by: draft.created_by,
        approved_by: trusteeId,
        published_by: trusteeId
      });
      await db.query('UPDATE event_drafts SET event_id = ? WHERE id = ?', [eventIdToVersion, draftId]);
    } else {
      await EventModel.update(draft.event_id, {
        ...draftContent,
        updated_by: trusteeId,
        approved_by: trusteeId,
        approved_at: new Date(),
        reviewed_by: trusteeId,
        published_by: trusteeId,
        published_at: new Date(),
        published_status: 'PUBLISHED'
      });
    }

    const versionNumber = (await EventGovernanceModel.getLatestVersionNumber(eventIdToVersion)) + 1;
    await EventModel.update(eventIdToVersion, { version_number: versionNumber, published_status: 'PUBLISHED' });
    await EventGovernanceModel.insertVersionRow({
      templeId: draft.temple_id,
      eventId: eventIdToVersion,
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
      remarks: notes || 'Event approved'
    });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      published_by: trusteeId
    });
    await EventGovernanceModel.markApproved(draftId, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'EVENT_APPROVED',
      previous_status: request.status,
      new_status: STATUS.PUBLISHED,
      remarks: notes || `Event V${versionNumber} approved`
    });
    await NotificationService.notifyDecision({
      operatorId: draft.created_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'EVENT_UPDATE',
      approved: true
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'EVENT_APPROVED', draft.temple_id, { draftId, requestId: draft.request_id, versionNumber });
    return { versionNumber, eventId: eventIdToVersion };
  }

  static async rejectDraft(trusteeId, draftId, reason, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted event drafts can be rejected. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: event request does not belong to this trustee ecosystem');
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
    await EventGovernanceModel.markRejected(draftId, reason, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'EVENT_REJECTED',
      previous_status: request.status,
      new_status: STATUS.REJECTED,
      remarks: reason
    });
    await NotificationService.notifyDecision({
      operatorId: draft.created_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'EVENT_UPDATE',
      approved: false,
      reason
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'EVENT_REJECTED', draft.temple_id, { draftId, requestId: draft.request_id, reason });
  }

  static async getDraftForActor(actor, draftId) {
    const draft = await this.requireDraft(draftId);
    await this.assertCanAccessDraft(actor, draft);
    return normalizeDraftRow(draft);
  }

  static async getOperatorDrafts(operatorId) {
    const rows = await EventGovernanceModel.getDraftsByOperator(operatorId);
    return rows.map(normalizeDraftRow);
  }

  static async getReviewQueue(trusteeId) {
    const rows = await EventGovernanceModel.getReviewQueue(trusteeId);
    return rows.map(normalizeDraftRow);
  }

  static async getReviewQueueForActor(actor) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      const rows = await EventGovernanceModel.getAllReviewQueue();
      return rows.map(normalizeDraftRow);
    }
    if (role === 'TRUSTEE') return this.getReviewQueue(actor.id);
    throw new Error('Unauthorized: event review queue is trustee-only');
  }

  static async getVersions(actor, eventId) {
    await this.assertCanAccessEvent(actor, eventId);
    return EventGovernanceModel.getVersions(eventId);
  }

  static async getHistory(actor, eventId) {
    await this.assertCanAccessEvent(actor, eventId);
    const [drafts, versions] = await Promise.all([
      db.query(
        `SELECT d.*, u.name AS submitted_by_name
         FROM event_drafts d
         JOIN users u ON u.id = d.created_by
         WHERE d.event_id = ?
         ORDER BY d.created_at DESC`,
        [eventId]
      ).then(([rows]) => rows.map(normalizeDraftRow)),
      EventGovernanceModel.getVersions(eventId)
    ]);
    return { drafts, versions };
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

  static async getComments(actor, eventId) {
    await this.assertCanAccessEvent(actor, eventId);
    const latestRequest = await EventGovernanceModel.getLatestRequestForEvent(eventId);
    if (!latestRequest) return [];
    const [rows] = await db.query(
      `SELECT c.*, u.name AS comment_by_name, u.role AS comment_by_role
       FROM workflow_comments c
       JOIN users u ON u.id = c.comment_by
       WHERE c.request_id = ?
       ORDER BY c.created_at ASC`,
      [latestRequest.id]
    );
    return rows;
  }

  static async requireDraft(draftId) {
    const draft = await EventGovernanceModel.getDraftById(draftId);
    if (!draft) throw new Error('Event draft not found');
    return draft;
  }

  static async assertCanAccessDraft(actor, draft) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') return true;
    if (role === 'OPERATOR') {
      if (Number(draft.created_by) !== Number(actor.id)) throw new Error('Unauthorized: event draft does not belong to this operator');
      return true;
    }
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, draft.temple_id);
      if (!ownsTemple || (draft.assigned_trustee_id && Number(draft.assigned_trustee_id) !== Number(actor.id))) {
        throw new Error('Unauthorized: event draft does not belong to this trustee ecosystem');
      }
      return true;
    }
    throw new Error('Unauthorized: event governance access denied');
  }

  static async assertCanAccessEvent(actor, eventId) {
    const event = await EventModel.getById(eventId);
    if (!event) throw new Error('Event not found');
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') return;
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, event.temple_id);
      if (ownsTemple) return;
    }
    if (role === 'OPERATOR') {
      const assigned = await TenantAccessModel.isOperatorAssigned(actor.id, event.temple_id);
      if (assigned) return;
    }
    throw new Error('Unauthorized: event is outside your scope');
  }

  static diffContent(previousContent, newContent) {
    return EVENT_FIELDS
      .filter((field) => Object.prototype.hasOwnProperty.call(newContent, field))
      .filter((field) => JSON.stringify(previousContent?.[field] ?? null) !== JSON.stringify(newContent?.[field] ?? null))
      .map((field) => ({ field, before: previousContent?.[field] ?? null, after: newContent?.[field] ?? null }));
  }

  static async logPlatformAudit(actorId, actorRole, actionType, templeId, metadata) {
    await AuditService.logAction({
      actorId,
      actorRole,
      actionType,
      entityType: 'events',
      entityId: templeId,
      metadata
    });
  }
}

module.exports = EventGovernanceService;
