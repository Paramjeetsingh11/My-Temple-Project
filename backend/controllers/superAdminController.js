const TrusteeApplicationService = require('../services/trusteeApplicationService');

exports.getTrusteeApplications = async (req, res, next) => {
  try {
    const applications = await TrusteeApplicationService.getAllApplications();
    res.json({ success: true, data: applications });
  } catch (err) {
    next(err);
  }
};

exports.approveTrustee = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await TrusteeApplicationService.approveTrustee(id, req.user.id);
    res.json({
      success: true,
      message: 'Trustee application approved successfully',
      data: result
    });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    if (err.message.includes('Already approved')) return res.status(400).json({ error: err.message });
    next(err);
  }
};

exports.rejectTrustee = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    await TrusteeApplicationService.rejectTrustee(id, reason, req.user.id);
    res.json({ success: true, message: 'Trustee application rejected' });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    next(err);
  }
};

exports.suspendTrustee = async (req, res, next) => {
  try {
    const { id } = req.params;
    await TrusteeApplicationService.suspendTrustee(id, req.user.id);
    res.json({ success: true, message: 'Trustee suspended successfully' });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    if (err.message.includes('Can only suspend')) return res.status(400).json({ error: err.message });
    next(err);
  }
};

exports.reactivateTrustee = async (req, res, next) => {
  try {
    const { id } = req.params;
    await TrusteeApplicationService.reactivateTrustee(id, req.user.id);
    res.json({ success: true, message: 'Trustee reactivated successfully' });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    if (err.message.includes('not suspended')) return res.status(400).json({ error: err.message });
    next(err);
  }
};

const AuditService = require('../services/auditService');

exports.getAuditLogs = async (req, res, next) => {
  try {
    const { entityType, entityId, actorId, actionType, limit } = req.query;
    const logs = await AuditService.getLogs({
      entityType,
      entityId: entityId ? Number(entityId) : undefined,
      actorId: actorId ? Number(actorId) : undefined,
      actionType,
      limit: limit ? Number(limit) : 50
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
};
