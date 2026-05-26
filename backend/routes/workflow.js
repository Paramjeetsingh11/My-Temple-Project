const express = require('express');
const router = express.Router();
const workflowController = require('../controllers/approvalWorkflowController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Operator routes
router.post('/request', verifyToken, authorizeRoles('OPERATOR'), workflowController.submitRequest);

// Trustee routes
router.get('/review-queue', verifyToken, authorizeRoles('TRUSTEE'), workflowController.getReviewQueue);
router.put('/trustee-approve/:id', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeApprove);
router.put('/trustee-reject/:id', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeReject);
router.patch('/withdraw/:id', verifyToken, authorizeRoles('OPERATOR'), workflowController.withdrawRequest);
router.post('/resubmit/:id', verifyToken, authorizeRoles('OPERATOR'), workflowController.resubmitRequest);
router.post('/comments/:id', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), workflowController.addComment);
router.get('/history/:id', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), workflowController.getRequestHistory);

// Super Admin routes
router.put('/admin-approve/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.adminApprove);
router.put('/admin-reject/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.adminReject);
router.put('/publish/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.publish);
router.get('/audit-log', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAuditLog);
router.get('/all', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAllRequests);

module.exports = router;
