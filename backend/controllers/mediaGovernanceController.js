const MediaGovernanceService = require('../services/mediaGovernanceService');

const actorFromReq = (req) => req.user ? { id: req.user.id, role: req.user.role } : null;

const sendError = (res, err, fallbackStatus = 400) => {
  const message = err.message || 'Media governance request failed';
  const lower = message.toLowerCase();
  const status = lower.includes('unauthorized') ? 403
    : lower.includes('not found') ? 404
      : fallbackStatus;
  res.status(status).json({ success: false, message });
};

const bodyWithFile = (req) => {
  let fileUrl = req.body?.file_url || req.body?.url;
  if (req.file) {
    if (req.file.secure_url) {
      fileUrl = req.file.secure_url;
    } else if (req.file.filename) {
      const host = req.get('host') || 'localhost:5000';
      const protocol = req.protocol || 'http';
      fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
    } else if (req.file.path && !req.file.path.includes('\\') && !req.file.path.includes('/')) {
      // Fallback if path is just the filename
      const host = req.get('host') || 'localhost:5000';
      const protocol = req.protocol || 'http';
      fileUrl = `${protocol}://${host}/uploads/${req.file.path}`;
    } else if (req.file.path) {
      // If path is a full path, extract the filename
      const filename = req.file.path.split(/[\\/]/).pop();
      const host = req.get('host') || 'localhost:5000';
      const protocol = req.protocol || 'http';
      fileUrl = `${protocol}://${host}/uploads/${filename}`;
    }
  }
  const fileType = req.file?.mimetype || req.body?.file_type || req.body?.fileType;
  const body = { ...req.body };
  if (fileUrl) body.file_url = fileUrl;
  if (fileType) body.file_type = fileType;
  return body;
};

exports.createMedia = async (req, res) => {
  try {
    const result = await MediaGovernanceService.createDraft(req.user.id, bodyWithFile(req));
    res.status(201).json({ success: true, message: 'Media draft created', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.updateMedia = async (req, res) => {
  try {
    const result = await MediaGovernanceService.updateDraft(req.user.id, req.params.id, bodyWithFile(req));
    res.json({ success: true, message: 'Media draft updated', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.getMyDrafts = async (req, res) => {
  try {
    const drafts = await MediaGovernanceService.getOperatorDrafts(req.user.id);
    res.json({ success: true, data: drafts });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getReviewQueue = async (req, res) => {
  try {
    const queue = await MediaGovernanceService.getReviewQueueForActor(actorFromReq(req));
    res.json({ success: true, data: queue });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getDraft = async (req, res) => {
  try {
    const draft = await MediaGovernanceService.getDraftForActor(actorFromReq(req), req.params.id);
    res.json({ success: true, data: draft });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.submitDraft = async (req, res) => {
  try {
    const result = await MediaGovernanceService.submitDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Media draft submitted', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.withdrawDraft = async (req, res) => {
  try {
    await MediaGovernanceService.withdrawDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Media draft withdrawn' });
  } catch (err) {
    sendError(res, err);
  }
};

exports.resubmitDraft = async (req, res) => {
  try {
    const result = await MediaGovernanceService.resubmitDraft(req.user.id, req.params.id, req.body);
    res.json({ success: true, message: 'Media draft resubmitted', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.approveDraft = async (req, res) => {
  try {
    const result = await MediaGovernanceService.approveDraft(req.user.id, req.params.id, req.body?.notes);
    res.json({ success: true, message: 'Media draft approved and published', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.rejectDraft = async (req, res) => {
  try {
    const { reason, notes } = req.body;
    if (!reason) return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    await MediaGovernanceService.rejectDraft(req.user.id, req.params.id, reason, notes);
    res.json({ success: true, message: 'Media draft rejected' });
  } catch (err) {
    sendError(res, err);
  }
};

exports.compareDraft = async (req, res) => {
  try {
    const comparison = await MediaGovernanceService.compareDraft(actorFromReq(req), req.params.id);
    res.json({ success: true, data: comparison });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getPublished = async (req, res) => {
  try {
    const media = await MediaGovernanceService.getAllPublishedForActor(actorFromReq(req));
    res.json({ success: true, data: media });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getPublicGallery = async (req, res) => {
  try {
    const media = await MediaGovernanceService.getPublishedForTemple(req.params.templeId || req.params.id);
    res.json({ success: true, data: media });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getHistory = async (req, res) => {
  try {
    const history = await MediaGovernanceService.getHistory(actorFromReq(req), req.params.id);
    res.json({ success: true, data: history });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getVersions = async (req, res) => {
  try {
    const versions = await MediaGovernanceService.getVersions(actorFromReq(req), req.params.id);
    res.json({ success: true, data: versions });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getComments = async (req, res) => {
  try {
    const comments = await MediaGovernanceService.getComments(actorFromReq(req), req.params.id);
    res.json({ success: true, data: comments });
  } catch (err) {
    sendError(res, err, 500);
  }
};
