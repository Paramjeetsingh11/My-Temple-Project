const TempleContentService = require('../services/templeContentGovernanceService');

const statusFor = (error) => String(error.message || '').startsWith('Unauthorized:') ? 403 : 400;

exports.createDraft = async (req, res) => {
  try {
    const draft = await TempleContentService.createDraft(req.user.id, req.body);
    res.status(201).json({ success: true, message: 'Temple content draft created', data: draft });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.updateDraft = async (req, res) => {
  try {
    const draft = await TempleContentService.updateDraft(req.user.id, req.params.id, req.body);
    res.json({ success: true, message: 'Temple content draft updated', data: draft });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.submitDraft = async (req, res) => {
  try {
    const result = await TempleContentService.submitDraft(req.user.id, req.params.id);
    res.status(201).json({ success: true, message: 'Temple content draft submitted', data: result });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.withdrawDraft = async (req, res) => {
  try {
    await TempleContentService.withdrawDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Temple content draft withdrawn' });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.resubmitDraft = async (req, res) => {
  try {
    const result = await TempleContentService.resubmitDraft(req.user.id, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Temple content draft resubmitted', data: result });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.approveDraft = async (req, res) => {
  try {
    const result = await TempleContentService.approveDraft(req.user.id, req.params.id, req.body?.notes || req.body?.remarks);
    res.json({ success: true, message: 'Temple content draft approved', data: result });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.rejectDraft = async (req, res) => {
  try {
    await TempleContentService.rejectDraft(req.user.id, req.params.id, req.body?.reason, req.body?.notes);
    res.json({ success: true, message: 'Temple content draft rejected' });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getMyDrafts = async (req, res) => {
  try {
    const drafts = await TempleContentService.getOperatorDrafts(req.user.id);
    res.json({ success: true, data: drafts });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getReviewQueue = async (req, res) => {
  try {
    const drafts = await TempleContentService.getReviewQueue(req.user);
    res.json({ success: true, data: drafts });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getDraft = async (req, res) => {
  try {
    const draft = await TempleContentService.getDraftForActor(req.user, req.params.id);
    res.json({ success: true, data: draft });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.compareDraft = async (req, res) => {
  try {
    const comparison = await TempleContentService.compareDraft(req.user, req.params.id);
    res.json({ success: true, data: comparison });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.addComment = async (req, res) => {
  try {
    const result = await TempleContentService.addComment(req.user, req.params.id, req.body?.comment);
    res.status(201).json({ success: true, message: 'Temple content comment added', data: result });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getDraftWorkflowHistory = async (req, res) => {
  try {
    const history = await TempleContentService.getDraftWorkflowHistory(req.user, req.params.id);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const history = await TempleContentService.getHistory(req.user, req.params.templeId);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.getVersions = async (req, res) => {
  try {
    const versions = await TempleContentService.getVersions(req.user, req.params.templeId);
    res.json({ success: true, data: versions });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};

exports.compareVersions = async (req, res) => {
  try {
    const comparison = await TempleContentService.compareVersions(
      req.user,
      req.params.templeId,
      req.query.from,
      req.query.to
    );
    res.json({ success: true, data: comparison });
  } catch (error) {
    res.status(statusFor(error)).json({ success: false, message: error.message });
  }
};
