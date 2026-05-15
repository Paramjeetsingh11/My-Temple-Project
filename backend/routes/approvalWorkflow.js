const express = require('express');
const router = express.Router();
const workflowController = require('../controllers/approvalWorkflowController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Operator Routes
router.post('/request', verifyToken, authorizeRoles('OPERATOR'), workflowController.submitRequest);
router.get('/my-requests', verifyToken, authorizeRoles('OPERATOR'), workflowController.getMyRequests);

// Trustee Routes
router.get('/review-queue', verifyToken, authorizeRoles('TRUSTEE'), workflowController.getReviewQueue);
router.put('/trustee-approve/:id', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeApprove);
router.put('/trustee-reject/:id', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeReject);

// Admin Routes
router.get('/all', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAllRequests);
router.put('/admin-approve/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.adminApprove);
router.put('/admin-reject/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'ADMIN'), workflowController.adminReject);
router.put('/publish/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.publish);
router.get('/audit-log', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAuditLog);

module.exports = router;
