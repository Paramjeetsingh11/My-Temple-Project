const FieldVerificationService = require('../services/fieldVerificationService');

const handleError = (res, error, fallback) => {
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : fallback,
    error: error.message
  });
};

exports.getOfficers = async (_req, res) => {
  try {
    const data = await FieldVerificationService.getOfficers();
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch verification officers');
  }
};

exports.createOfficer = async (req, res) => {
  try {
    const data = await FieldVerificationService.createOfficer(req.user, req.body);
    res.status(201).json({ success: true, message: 'Verification officer created', data });
  } catch (error) {
    handleError(res, error, 'Failed to create verification officer');
  }
};

exports.setOfficerStatus = async (req, res) => {
  try {
    await FieldVerificationService.setOfficerStatus(req.user, req.params.userId, req.body.status);
    res.json({ success: true, message: 'Verification officer status updated' });
  } catch (error) {
    handleError(res, error, 'Failed to update verification officer');
  }
};

exports.getRequests = async (_req, res) => {
  try {
    const data = await FieldVerificationService.listRequests();
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch verification requests');
  }
};

exports.getUnverifiedTemples = async (_req, res) => {
  try {
    const data = await FieldVerificationService.listUnverifiedTemples();
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch unverified temples');
  }
};

exports.createRequest = async (req, res) => {
  try {
    const templeId = req.body.temple_id || req.body.templeId;
    if (!templeId) {
      return res.status(400).json({ success: false, message: 'temple_id is required' });
    }
    const id = await FieldVerificationService.createRequest(req.user, templeId);
    res.status(201).json({ success: true, message: 'Verification request created', data: { id } });
  } catch (error) {
    handleError(res, error, 'Failed to create verification request');
  }
};

exports.assignRequest = async (req, res) => {
  try {
    const officerId = req.body.officer_id || req.body.officerId;
    if (!officerId) {
      return res.status(400).json({ success: false, message: 'officer_id is required' });
    }
    const data = await FieldVerificationService.assignRequest(
      req.user,
      req.params.id,
      officerId
    );
    res.json({ success: true, message: 'Verification request assigned', data });
  } catch (error) {
    handleError(res, error, 'Failed to assign verification request');
  }
};

exports.approveRequest = async (req, res) => {
  try {
    const data = await FieldVerificationService.finalDecision(req.user, req.params.id, 'VERIFIED', req.body.notes);
    res.json({ success: true, message: 'Verification approved', data });
  } catch (error) {
    handleError(res, error, 'Failed to approve verification');
  }
};

exports.rejectRequest = async (req, res) => {
  try {
    const data = await FieldVerificationService.finalDecision(req.user, req.params.id, 'REJECTED', req.body.reason || req.body.notes);
    res.json({ success: true, message: 'Verification rejected', data });
  } catch (error) {
    handleError(res, error, 'Failed to reject verification');
  }
};

exports.requestCorrection = async (req, res) => {
  try {
    const data = await FieldVerificationService.finalDecision(req.user, req.params.id, 'NEEDS_CORRECTION', req.body.reason || req.body.notes);
    res.json({ success: true, message: 'Verification sent back for correction', data });
  } catch (error) {
    handleError(res, error, 'Failed to request correction');
  }
};

exports.myAssignments = async (req, res) => {
  try {
    const data = await FieldVerificationService.getOfficerAssignments(req.user.id);
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch assignments');
  }
};

exports.getRequestDetails = async (req, res) => {
  try {
    const data = await FieldVerificationService.getRequestDetails(req.user, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch verification request');
  }
};

exports.submitReport = async (req, res) => {
  try {
    const data = await FieldVerificationService.submitReport(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Verification report submitted', data });
  } catch (error) {
    handleError(res, error, 'Failed to submit verification report');
  }
};

exports.uploadPhotos = async (req, res) => {
  try {
    const ids = await FieldVerificationService.uploadPhotos(req.user, req.params.id, req.files, req.body);
    res.status(201).json({ success: true, message: 'Verification photos uploaded', data: { ids } });
  } catch (error) {
    handleError(res, error, 'Failed to upload verification photos');
  }
};

exports.trusteeStatus = async (req, res) => {
  try {
    const data = await FieldVerificationService.getTrusteeStatus(req.user.id);
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch verification status');
  }
};

exports.submitTrusteeCorrection = async (req, res) => {
  try {
    await FieldVerificationService.submitTrusteeCorrection(req.user, req.params.id, req.body.response || req.body.notes);
    res.json({ success: true, message: 'Correction response submitted' });
  } catch (error) {
    handleError(res, error, 'Failed to submit correction response');
  }
};

exports.publicVerification = async (req, res) => {
  try {
    const data = await FieldVerificationService.getPublicVerification(req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Temple not found' });
    }
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error, 'Failed to fetch public verification');
  }
};
