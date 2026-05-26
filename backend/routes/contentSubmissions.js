const express = require('express');
const router = express.Router();
const workflowController = require('../controllers/approvalWorkflowController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.post('/', verifyToken, authorizeRoles('OPERATOR'), workflowController.submitRequest);
router.get('/mine', verifyToken, authorizeRoles('OPERATOR'), workflowController.getMyRequests);
router.get('/review-queue', verifyToken, authorizeRoles('TRUSTEE'), workflowController.getReviewQueue);
router.put('/:id/approve-publish', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeApprove);
router.put('/:id/reject', verifyToken, authorizeRoles('TRUSTEE'), workflowController.trusteeReject);
router.patch('/:id/withdraw', verifyToken, authorizeRoles('OPERATOR'), workflowController.withdrawRequest);
router.post('/:id/resubmit', verifyToken, authorizeRoles('OPERATOR'), workflowController.resubmitRequest);
router.post('/:id/comments', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), workflowController.addComment);
router.get('/:id/history', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), workflowController.getRequestHistory);
router.get('/all', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAllRequests);
router.get('/audit-log', verifyToken, authorizeRoles('SUPER_ADMIN'), workflowController.getAuditLog);

module.exports = router;
