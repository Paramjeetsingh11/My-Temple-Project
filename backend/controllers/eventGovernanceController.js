const EventGovernanceService = require('../services/eventGovernanceService');

const actorFromReq = (req) => req.user ? { id: req.user.id, role: req.user.role } : null;

const sendError = (res, err, fallbackStatus = 400) => {
  const message = err.message || 'Event governance request failed';
  const lower = message.toLowerCase();
  const status = lower.includes('unauthorized') ? 403
    : lower.includes('not found') ? 404
      : fallbackStatus;
  res.status(status).json({ success: false, message });
};

exports.getEventsByTemple = async (req, res) => {
  try {
    const events = await EventGovernanceService.getEventsByTempleForActor(actorFromReq(req), req.params.templeId);
    res.json({ success: true, message: 'Events retrieved successfully', data: events });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getAllEvents = async (req, res) => {
  try {
    const events = await EventGovernanceService.getAllEventsForActor(actorFromReq(req));
    res.json({ success: true, data: events });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.createEvent = async (req, res) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    const result = role === 'OPERATOR'
      ? await EventGovernanceService.createDraft(req.user.id, req.body)
      : await EventGovernanceService.createDirect(req.user.id, req.user.role, req.body);
    res.status(201).json({ success: true, message: role === 'OPERATOR' ? 'Event draft created' : 'Event published', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.updateEventOrDraft = async (req, res) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    const result = role === 'OPERATOR'
      ? await EventGovernanceService.updateDraft(req.user.id, req.params.id, req.body)
      : await EventGovernanceService.updateDirect(req.user.id, req.user.role, req.params.id, req.body);
    res.json({ success: true, message: role === 'OPERATOR' ? 'Event draft updated' : 'Event updated and published', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.getMyDrafts = async (req, res) => {
  try {
    const drafts = await EventGovernanceService.getOperatorDrafts(req.user.id);
    res.json({ success: true, data: drafts });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getReviewQueue = async (req, res) => {
  try {
    const queue = await EventGovernanceService.getReviewQueueForActor(actorFromReq(req));
    res.json({ success: true, data: queue });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getDraft = async (req, res) => {
  try {
    const draft = await EventGovernanceService.getDraftForActor(actorFromReq(req), req.params.id);
    res.json({ success: true, data: draft });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.submitDraft = async (req, res) => {
  try {
    const result = await EventGovernanceService.submitDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Event draft submitted successfully', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.withdrawDraft = async (req, res) => {
  try {
    await EventGovernanceService.withdrawDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Event draft withdrawn successfully' });
  } catch (err) {
    sendError(res, err);
  }
};

exports.resubmitDraft = async (req, res) => {
  try {
    const result = await EventGovernanceService.resubmitDraft(req.user.id, req.params.id, req.body);
    res.json({ success: true, message: 'Event draft resubmitted successfully', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.approveDraft = async (req, res) => {
  try {
    const result = await EventGovernanceService.approveDraft(req.user.id, req.params.id, req.body.notes);
    res.json({ success: true, message: 'Event draft approved and published', data: result });
  } catch (err) {
    sendError(res, err);
  }
};

exports.rejectDraft = async (req, res) => {
  try {
    const { reason, notes } = req.body;
    if (!reason) return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    await EventGovernanceService.rejectDraft(req.user.id, req.params.id, reason, notes);
    res.json({ success: true, message: 'Event draft rejected' });
  } catch (err) {
    sendError(res, err);
  }
};

exports.compareDraft = async (req, res) => {
  try {
    const comparison = await EventGovernanceService.compareDraft(actorFromReq(req), req.params.id);
    res.json({ success: true, data: comparison });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getHistory = async (req, res) => {
  try {
    const history = await EventGovernanceService.getHistory(actorFromReq(req), req.params.id);
    res.json({ success: true, data: history });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getVersions = async (req, res) => {
  try {
    const versions = await EventGovernanceService.getVersions(actorFromReq(req), req.params.id);
    res.json({ success: true, data: versions });
  } catch (err) {
    sendError(res, err, 500);
  }
};

exports.getComments = async (req, res) => {
  try {
    const comments = await EventGovernanceService.getComments(actorFromReq(req), req.params.id);
    res.json({ success: true, data: comments });
  } catch (err) {
    sendError(res, err, 500);
  }
};
