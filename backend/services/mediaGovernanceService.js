const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');
const MediaGovernanceModel = require('../models/mediaGovernanceModel');
const TenantAccessModel = require('../models/tenantAccessModel');
const AuditService = require('./auditService');
const NotificationService = require('./notificationService');
const { db } = require('../config/db');
const { STATUS, isValidTransition } = require('../utils/workflowTransitions');

const MEDIA_FIELDS = ['file_url', 'file_type', 'media_type', 'title', 'description', 'tags'];
const MEDIA_TYPES = new Set([
  'TEMPLE_IMAGE',
  'GALLERY_PHOTO',
  'TEMPLE_BANNER',
  'FESTIVAL_IMAGE',
  'EVENT_IMAGE',
  'AARTI_IMAGE',
  'TEMPLE_DOCUMENT'
]);

const parseJsonMaybe = (value) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const normalizeTags = (value) => {
  const parsed = parseJsonMaybe(value);
  if (Array.isArray(parsed)) return parsed.map((tag) => String(tag).trim()).filter(Boolean);
  if (typeof parsed === 'string') {
    return parsed.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
  return [];
};

const normalizeMediaType = (value) => {
  const type = String(value || 'GALLERY_PHOTO').toUpperCase();
  return MEDIA_TYPES.has(type) ? type : 'GALLERY_PHOTO';
};

const normalizeContent = (content = {}) => {
  const source = content.content || content.draft_content || content;
  const fileUrl = source.file_url || source.fileUrl || source.url;
  return {
    file_url: fileUrl,
    file_type: source.file_type || source.fileType || null,
    media_type: normalizeMediaType(source.media_type || source.mediaType),
    title: source.title || null,
    description: source.description || null,
    tags: normalizeTags(source.tags)
  };
};

const normalizeDraftRow = (draft) => {
  if (!draft) return draft;
  return {
    ...draft,
    tags: normalizeTags(draft.tags)
  };
};

const mediaSnapshotFromDraft = (draft) => ({
  file_url: draft.file_url,
  file_type: draft.file_type,
  media_type: draft.media_type,
  title: draft.title,
  description: draft.description,
  tags: normalizeTags(draft.tags)
});

class MediaGovernanceService {
  static async createDraft(operatorId, data) {
    const templeId = Number(data.temple_id || data.templeId);
    const mediaId = data.media_id ? Number(data.media_id) : null;
    const content = normalizeContent(data);

    if (!templeId || !content.file_url) {
      throw new Error('temple_id and file_url are required');
    }

    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, templeId);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const draftId = await MediaGovernanceModel.createDraft({
      templeId,
      mediaId,
      uploadedBy: operatorId,
      content
    });

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'MEDIA_DRAFT_CREATED', templeId, { draftId, mediaId });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async updateDraft(operatorId, draftId, data) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.uploaded_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only edit your own media drafts');
    }
    if (!['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status)) {
      throw new Error(`Only draft, withdrawn, or rejected media drafts can be edited. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const nextContent = normalizeContent({ ...mediaSnapshotFromDraft(draft), ...(data.content || data.draft_content || data) });
    if (!nextContent.file_url) throw new Error('file_url is required');

    const updated = await MediaGovernanceModel.updateDraft(draftId, nextContent);
    if (!updated) throw new Error('Draft could not be updated in its current status');

    await this.logPlatformAudit(operatorId, 'OPERATOR', 'MEDIA_UPDATED', draft.temple_id, { draftId, mediaId: draft.media_id });
    return this.getDraftForActor({ id: operatorId, role: 'OPERATOR' }, draftId);
  }

  static async submitDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.uploaded_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only submit your own media drafts');
    }
    if (draft.status === 'REJECTED') {
      return this.resubmitDraft(operatorId, draftId, {});
    }
    if (!['DRAFT', 'WITHDRAWN'].includes(draft.status)) {
      throw new Error(`Only draft or withdrawn media drafts can be submitted. Current status: ${draft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, draft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const assignedTrusteeId = await TenantAccessModel.getTrusteeForTemple(draft.temple_id);
    if (!assignedTrusteeId) throw new Error('No trustee assigned to this temple. Please contact administrator.');

    const requestId = await ApprovalWorkflowModel.createRequest({
      request_type: 'MEDIA_GOVERNANCE_UPDATE',
      temple_id: draft.temple_id,
      submitted_by: operatorId,
      assigned_trustee_id: assignedTrusteeId,
      payload_json: {
        draft_id: Number(draftId),
        media_id: draft.media_id,
        new_content: mediaSnapshotFromDraft(draft)
      }
    });

    await MediaGovernanceModel.markSubmitted({ draftId, requestId, submittedBy: operatorId, assignedTrusteeId });
    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: operatorId,
      action: 'MEDIA_SUBMITTED',
      new_status: STATUS.PENDING,
      remarks: 'Media draft submitted for trustee review'
    });
    await NotificationService.notifySubmission({
      trusteeId: assignedTrusteeId,
      operatorId,
      requestId,
      draftId,
      templeId: draft.temple_id,
      kind: 'MEDIA_GOVERNANCE_UPDATE'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'MEDIA_SUBMITTED', draft.temple_id, { draftId, requestId });
    return { draftId: Number(draftId), requestId };
  }

  static async withdrawDraft(operatorId, draftId) {
    const draft = await this.requireDraft(draftId);
    if (Number(draft.uploaded_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only withdraw your own media drafts');
    }
    if (draft.status !== 'SUBMITTED') {
      throw new Error(`Only submitted media drafts can be withdrawn. Current status: ${draft.status}`);
    }
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request || request.status !== STATUS.PENDING) throw new Error('Only pending media requests can be withdrawn');

    await ApprovalWorkflowModel.updateStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, { status: STATUS.WITHDRAWN });
    await MediaGovernanceModel.markWithdrawn(draftId);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: operatorId,
      action: 'MEDIA_WITHDRAWN',
      previous_status: request.status,
      new_status: STATUS.WITHDRAWN,
      remarks: 'Media draft withdrawn by operator'
    });
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'MEDIA_WITHDRAWN', draft.temple_id, { draftId, requestId: draft.request_id });
  }

  static async resubmitDraft(operatorId, draftId, data = {}) {
    const oldDraft = await this.requireDraft(draftId);
    if (Number(oldDraft.uploaded_by) !== Number(operatorId)) {
      throw new Error('Unauthorized: you can only resubmit your own media drafts');
    }
    if (!['REJECTED', 'WITHDRAWN'].includes(oldDraft.status)) {
      throw new Error(`Only rejected or withdrawn media drafts can be resubmitted. Current status: ${oldDraft.status}`);
    }
    const isAssigned = await TenantAccessModel.isOperatorAssigned(operatorId, oldDraft.temple_id);
    if (!isAssigned) throw new Error('Unauthorized: You are not assigned to this temple.');

    const nextContent = normalizeContent({ ...mediaSnapshotFromDraft(oldDraft), ...(data.content || data.draft_content || data) });
    const newDraftId = await MediaGovernanceModel.createDraft({
      templeId: oldDraft.temple_id,
      mediaId: oldDraft.media_id,
      uploadedBy: operatorId,
      content: nextContent
    });
    await MediaGovernanceModel.markResubmitted(draftId, newDraftId);

    if (oldDraft.request_id) {
      await ApprovalWorkflowModel.updateStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.updateContentSubmissionStatus(oldDraft.request_id, { status: STATUS.RESUBMITTED });
      await ApprovalWorkflowModel.logAction({
        request_id: oldDraft.request_id,
        action_by: operatorId,
        action: 'MEDIA_RESUBMITTED',
        previous_status: oldDraft.status === 'WITHDRAWN' ? STATUS.WITHDRAWN : STATUS.REJECTED,
        new_status: STATUS.RESUBMITTED,
        remarks: `Resubmitted as media draft #${newDraftId}`
      });
    }

    const submission = await this.submitDraft(operatorId, newDraftId);
    await this.logPlatformAudit(operatorId, 'OPERATOR', 'MEDIA_RESUBMITTED', oldDraft.temple_id, { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId });
    return { oldDraftId: Number(draftId), newDraftId, requestId: submission.requestId };
  }

  static async approveDraft(trusteeId, draftId, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted media drafts can be approved. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: media request does not belong to this trustee ecosystem');
    }
    if (!isValidTransition(request.status, STATUS.PUBLISHED)) {
      throw new Error(`Invalid status transition from ${request.status} to ${STATUS.PUBLISHED}`);
    }

    const snapshot = mediaSnapshotFromDraft(draft);
    const mediaId = await MediaGovernanceModel.createPublishedMedia({
      templeId: draft.temple_id,
      trusteeId,
      uploadedBy: draft.uploaded_by,
      content: snapshot,
      publishedBy: trusteeId
    });
    const versionNumber = (await MediaGovernanceModel.getLatestVersionNumber(mediaId)) + 1;
    await MediaGovernanceModel.insertVersion({
      mediaId,
      draftId: Number(draftId),
      requestId: draft.request_id,
      templeId: draft.temple_id,
      versionNumber,
      snapshot,
      approvedBy: trusteeId
    });

    if (snapshot.media_type === 'TEMPLE_BANNER' || snapshot.media_type === 'TEMPLE_IMAGE') {
      await db.query('UPDATE temples SET image = ? WHERE id = ?', [snapshot.file_url, draft.temple_id]).catch(() => {});
    }

    await ApprovalWorkflowModel.updateStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      approved_by: trusteeId,
      remarks: notes || 'Media approved'
    });
    await ApprovalWorkflowModel.updateContentSubmissionStatus(draft.request_id, {
      status: STATUS.PUBLISHED,
      reviewed_by: trusteeId,
      published_by: trusteeId
    });
    await MediaGovernanceModel.markApproved(draftId, mediaId, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'MEDIA_APPROVED',
      previous_status: request.status,
      new_status: STATUS.PUBLISHED,
      remarks: notes || `Media V${versionNumber} approved`
    });
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'MEDIA_PUBLISHED',
      previous_status: request.status,
      new_status: STATUS.PUBLISHED,
      remarks: 'Media published to public gallery'
    });
    await NotificationService.notifyDecision({
      operatorId: draft.uploaded_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'MEDIA_GOVERNANCE_UPDATE',
      approved: true
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'MEDIA_APPROVED', draft.temple_id, { draftId, requestId: draft.request_id, mediaId, versionNumber });
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'MEDIA_PUBLISHED', draft.temple_id, { mediaId, versionNumber });
    return { mediaId, versionNumber };
  }

  static async rejectDraft(trusteeId, draftId, reason, notes) {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'SUBMITTED') throw new Error(`Only submitted media drafts can be rejected. Current status: ${draft.status}`);
    const request = await ApprovalWorkflowModel.getRequestById(draft.request_id);
    if (!request) throw new Error('Linked approval request not found');

    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(trusteeId, draft.temple_id);
    if (!ownsTemple || Number(draft.assigned_trustee_id) !== Number(trusteeId)) {
      throw new Error('Unauthorized: media request does not belong to this trustee ecosystem');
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
    await MediaGovernanceModel.markRejected(draftId, reason, notes);
    await ApprovalWorkflowModel.logAction({
      request_id: draft.request_id,
      action_by: trusteeId,
      action: 'MEDIA_REJECTED',
      previous_status: request.status,
      new_status: STATUS.REJECTED,
      remarks: reason
    });
    await NotificationService.notifyDecision({
      operatorId: draft.uploaded_by,
      trusteeId,
      requestId: draft.request_id,
      draftId,
      kind: 'MEDIA_GOVERNANCE_UPDATE',
      approved: false,
      reason
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));
    await this.logPlatformAudit(trusteeId, 'TRUSTEE', 'MEDIA_REJECTED', draft.temple_id, { draftId, requestId: draft.request_id, reason });
  }

  static async getDraftForActor(actor, draftId) {
    const draft = await this.requireDraft(draftId);
    await this.assertCanAccessDraft(actor, draft);
    return normalizeDraftRow(draft);
  }

  static async getOperatorDrafts(operatorId) {
    const rows = await MediaGovernanceModel.getDraftsByOperator(operatorId);
    return rows.map(normalizeDraftRow);
  }

  static async getReviewQueueForActor(actor) {
    const role = String(actor?.role || '').toUpperCase();
    const rows = role === 'SUPER_ADMIN' || role === 'ADMIN'
      ? await MediaGovernanceModel.getAllReviewQueue()
      : await MediaGovernanceModel.getReviewQueue(actor.id);
    return rows.map(normalizeDraftRow);
  }

  static async compareDraft(actor, draftId) {
    const draft = await this.getDraftForActor(actor, draftId);
    return {
      draft,
      oldContent: {},
      newContent: mediaSnapshotFromDraft(draft),
      changes: MEDIA_FIELDS.map((field) => ({ field, before: null, after: mediaSnapshotFromDraft(draft)[field] ?? null }))
    };
  }

  static async getPublishedForTemple(templeId) {
    return (await MediaGovernanceModel.getPublishedByTemple(templeId)).map(this.normalizeMediaRow);
  }

  static async getAllPublishedForActor(actor) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      return (await MediaGovernanceModel.getAllPublished()).map(this.normalizeMediaRow);
    }
    if (role === 'TRUSTEE') {
      const [rows] = await db.query(
        `SELECT ma.*, t.name AS temple_name, u.name AS published_by_name
         FROM media_assets ma
         JOIN temples t ON t.id = ma.temple_id
         LEFT JOIN users u ON u.id = ma.published_by
         WHERE ma.status = 'published'
           AND (t.owner_trustee_id = ? OR EXISTS (
             SELECT 1 FROM trustee_temples tt
             WHERE tt.temple_id = t.id AND tt.trustee_id = ? AND tt.ownership_status IN ('active','ACTIVE')
           ))
         ORDER BY ma.published_at DESC, ma.created_at DESC`,
        [actor.id, actor.id]
      );
      return rows.map(this.normalizeMediaRow);
    }
    throw new Error('Unauthorized: media monitoring is staff-only');
  }

  static async getVersions(actor, mediaId) {
    await this.assertCanAccessMedia(actor, mediaId);
    const rows = await MediaGovernanceModel.getVersions(mediaId);
    return rows.map((row) => ({ ...row, snapshot_json: parseJsonMaybe(row.snapshot_json) }));
  }

  static async getHistory(actor, mediaId) {
    await this.assertCanAccessMedia(actor, mediaId);
    const [drafts, versions] = await Promise.all([
      db.query(
        `SELECT d.*, u.name AS uploaded_by_name
         FROM media_drafts d
         JOIN users u ON u.id = d.uploaded_by
         WHERE d.media_id = ?
         ORDER BY d.created_at DESC`,
        [mediaId]
      ).then(([rows]) => rows.map(normalizeDraftRow)),
      this.getVersions(actor, mediaId)
    ]);
    return { drafts, versions };
  }

  static async getComments(actor, mediaId) {
    await this.assertCanAccessMedia(actor, mediaId);
    const latestRequest = await MediaGovernanceModel.getLatestRequestForMedia(mediaId);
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
    const draft = await MediaGovernanceModel.getDraftById(draftId);
    if (!draft) throw new Error('Media draft not found');
    return draft;
  }

  static async assertCanAccessDraft(actor, draft) {
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') return true;
    if (role === 'OPERATOR') {
      if (Number(draft.uploaded_by) !== Number(actor.id)) throw new Error('Unauthorized: media draft does not belong to this operator');
      return true;
    }
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, draft.temple_id);
      if (!ownsTemple || (draft.assigned_trustee_id && Number(draft.assigned_trustee_id) !== Number(actor.id))) {
        throw new Error('Unauthorized: media draft does not belong to this trustee ecosystem');
      }
      return true;
    }
    throw new Error('Unauthorized: media governance access denied');
  }

  static async assertCanAccessMedia(actor, mediaId) {
    const media = await MediaGovernanceModel.getMediaById(mediaId);
    if (!media) throw new Error('Media not found');
    const role = String(actor?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') return;
    if (role === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(actor.id, media.temple_id);
      if (ownsTemple) return;
    }
    if (role === 'OPERATOR') {
      const assigned = await TenantAccessModel.isOperatorAssigned(actor.id, media.temple_id);
      if (assigned) return;
    }
    throw new Error('Unauthorized: media is outside your scope');
  }

  static normalizeMediaRow(row) {
    return {
      ...row,
      file_url: row.url || row.file_url,
      file_type: row.file_type,
      media_type: row.media_type || row.asset_type || 'GALLERY_PHOTO',
      tags: normalizeTags(row.tags)
    };
  }

  static async logPlatformAudit(actorId, actorRole, actionType, templeId, metadata) {
    await AuditService.logAction({
      actorId,
      actorRole,
      actionType,
      entityType: 'media',
      entityId: templeId,
      metadata
    });
  }
}

module.exports = MediaGovernanceService;
