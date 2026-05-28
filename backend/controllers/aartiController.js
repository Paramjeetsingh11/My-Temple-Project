const AartiService = require('../services/aartiService');
const AartiGovernanceService = require('../services/aartiGovernanceService');

// ============================================
// PUBLIC & BASIC READ APIs
// ============================================

exports.getAllAartis = async (req, res) => {
  try {
    const aartis = await AartiService.getAllAartis();
    res.json({ success: true, data: aartis });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAartiById = async (req, res) => {
  try {
    const isSuperAdmin = req.user && (String(req.user.role || '').toUpperCase() === 'SUPER_ADMIN' || req.user.role === 'admin');
    const includeDeleted = isSuperAdmin;
    const aarti = await AartiService.getAartiById(req.params.id, includeDeleted);
    if (!aarti) return res.status(404).json({ success: false, message: 'Aarti not found' });
    res.json({ success: true, data: aarti });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAartiByTemple = async (req, res) => {
  try {
    const aartis = await AartiService.getAartisByTemple(req.params.templeId);
    res.json({ success: true, data: aartis });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================
// DRAFT LIFECYCLE APIs (OPERATOR)
// ============================================

exports.createDraft = async (req, res) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    if (role !== 'OPERATOR') {
      // Fallback for SUPER_ADMIN / TRUSTEE to use direct create
      const result = await AartiService.addAarti(req.user.id, req.user.role, req.body);
      return res.status(201).json({ success: true, message: 'Aarti added successfully', data: result });
    }
    const draft = await AartiGovernanceService.createDraft(req.user.id, req.body);
    res.status(201).json({ success: true, data: draft });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.updateDraft = async (req, res) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    if (role !== 'OPERATOR') {
      // Fallback for SUPER_ADMIN / TRUSTEE to use direct update (passing aarti_id)
      const result = await AartiService.updateAarti(req.user.id, req.user.role, req.params.id, req.body);
      return res.json({ success: true, message: 'Aarti updated successfully', data: result });
    }
    const draft = await AartiGovernanceService.updateDraft(req.user.id, req.params.id, req.body);
    res.json({ success: true, data: draft });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.submitDraft = async (req, res) => {
  try {
    const result = await AartiGovernanceService.submitDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Draft submitted successfully', data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.withdrawDraft = async (req, res) => {
  try {
    await AartiGovernanceService.withdrawDraft(req.user.id, req.params.id);
    res.json({ success: true, message: 'Draft withdrawn successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.resubmitDraft = async (req, res) => {
  try {
    const result = await AartiGovernanceService.resubmitDraft(req.user.id, req.params.id, req.body);
    res.json({ success: true, message: 'Draft resubmitted successfully', data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================
// REVIEW APIs (TRUSTEE)
// ============================================

exports.approveDraft = async (req, res) => {
  try {
    const { notes } = req.body;
    const result = await AartiGovernanceService.approveDraft(req.user.id, req.params.id, notes);
    res.json({ success: true, message: 'Draft approved and published', data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.rejectDraft = async (req, res) => {
  try {
    const { reason, notes } = req.body;
    if (!reason) return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    await AartiGovernanceService.rejectDraft(req.user.id, req.params.id, reason, notes);
    res.json({ success: true, message: 'Draft rejected' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.publishAarti = async (req, res) => {
  try {
    // Legacy support, or explicitly publishing an approved aarti.
    // Given the architecture, Trustee Approve = Publish. 
    // We can just proxy this to approve if it's a draft.
    const { notes } = req.body;
    const result = await AartiGovernanceService.approveDraft(req.user.id, req.params.id, notes);
    res.json({ success: true, message: 'Draft published', data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================
// DELETE API
// ============================================

exports.deleteAarti = async (req, res) => {
  try {
    const result = await AartiService.deleteAarti(req.user.id, req.user.role, req.params.id);
    res.json({ 
      success: true, 
      message: result === true ? 'Aarti deleted successfully' : 'Aarti deletion request submitted',
      data: result 
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================
// QUEUES AND HISTORY
// ============================================

exports.getMyDrafts = async (req, res) => {
  try {
    const drafts = await AartiGovernanceService.getOperatorDrafts(req.user.id);
    res.json({ success: true, data: drafts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getReviewQueue = async (req, res) => {
  try {
    const queue = await AartiGovernanceService.getReviewQueue(req.user.id);
    res.json({ success: true, data: queue });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const history = await AartiGovernanceService.getHistory(req.user, req.params.id);
    res.json({ success: true, data: history });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getVersions = async (req, res) => {
  try {
    const versions = await AartiGovernanceService.getVersions(req.user, req.params.id);
    res.json({ success: true, data: versions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getComments = async (req, res) => {
  try {
    // Forward to ApprovalWorkflowService since comments are tied to requests.
    // Given the ID is aartiId, we would get the latest request for this aarti.
    // For simplicity, we implement it in AartiGovernanceService.
    const comments = await AartiGovernanceService.getComments(req.user, req.params.id);
    res.json({ success: true, data: comments });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
