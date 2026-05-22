const ApprovalWorkflowService = require('../services/approvalWorkflowService');
const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');

exports.submitRequest = async (req, res) => {
  try {
    const operatorId = req.user.id;
    const requestId = await ApprovalWorkflowService.submitRequest(operatorId, req.body);
    res.status(201).json({
      success: true,
      message: 'Workflow request submitted successfully',
      data: { requestId }
    });
  } catch (error) {
    console.error('[WORKFLOW SUBMIT ERROR]', error);
    const status = String(error.message || '').startsWith('Unauthorized:') ? 403 : 400;
    res.status(status).json({
      success: false,
      message: error.message || 'Failed to submit request'
    });
  }
};

exports.getMyRequests = async (req, res) => {
  try {
    const operatorId = req.user.id;
    const requests = await ApprovalWorkflowModel.getRequestsByOperator(operatorId);
    res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

exports.getReviewQueue = async (req, res) => {
  try {
    const trusteeId = req.user.id;
    const queue = await ApprovalWorkflowModel.getReviewQueue(trusteeId);
    res.json({
      success: true,
      data: queue
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

exports.trusteeApprove = async (req, res) => {
  try {
    const trusteeId = req.user.id;
    const { id } = req.params;
    const { remarks } = req.body;
    await ApprovalWorkflowService.trusteeApprove(trusteeId, id, remarks);
    res.json({
      success: true,
      message: 'Request approved by trustee'
    });
  } catch (error) {
    const status = String(error.message || '').startsWith('Unauthorized:') ? 403 : 400;
    res.status(status).json({ success: false, error: error.message });
  }
};

exports.trusteeReject = async (req, res) => {
  try {
    const trusteeId = req.user.id;
    const { id } = req.params;
    const { reason } = req.body;
    await ApprovalWorkflowService.trusteeReject(trusteeId, id, reason);
    res.json({
      success: true,
      message: 'Request rejected'
    });
  } catch (error) {
    const status = String(error.message || '').startsWith('Unauthorized:') ? 403 : 400;
    res.status(status).json({ success: false, error: error.message });
  }
};

exports.adminApprove = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    const { remarks } = req.body;
    await ApprovalWorkflowService.adminApprove(adminId, id, remarks);
    res.json({
      success: true,
      message: 'Request finalized by super admin'
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

exports.adminReject = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    const { reason } = req.body;
    await ApprovalWorkflowService.adminReject(adminId, id, reason);
    res.json({
      success: true,
      message: 'Request rejected by admin'
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

exports.publish = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    await ApprovalWorkflowService.publish(adminId, id);
    res.json({
      success: true,
      message: 'Request published successfully'
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

exports.getAllRequests = async (req, res) => {
  try {
    const requests = await ApprovalWorkflowModel.getAllRequests();
    res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

exports.getAuditLog = async (req, res) => {
  try {
    const logs = await ApprovalWorkflowModel.getAuditLogs();
    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
