const express = require('express');
const router = express.Router();
const controller = require('../controllers/templeContentGovernanceController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.post('/drafts', verifyToken, authorizeRoles('OPERATOR'), controller.createDraft);
router.get('/drafts/mine', verifyToken, authorizeRoles('OPERATOR'), controller.getMyDrafts);
router.get('/review-queue', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), controller.getReviewQueue);

router.get('/drafts/:id', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.getDraft);
router.put('/drafts/:id', verifyToken, authorizeRoles('OPERATOR'), controller.updateDraft);
router.post('/drafts/:id/submit', verifyToken, authorizeRoles('OPERATOR'), controller.submitDraft);
router.patch('/drafts/:id/withdraw', verifyToken, authorizeRoles('OPERATOR'), controller.withdrawDraft);
router.post('/drafts/:id/resubmit', verifyToken, authorizeRoles('OPERATOR'), controller.resubmitDraft);
router.put('/drafts/:id/approve', verifyToken, authorizeRoles('TRUSTEE'), controller.approveDraft);
router.put('/drafts/:id/reject', verifyToken, authorizeRoles('TRUSTEE'), controller.rejectDraft);
router.get('/drafts/:id/compare', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.compareDraft);
router.post('/drafts/:id/comments', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.addComment);
router.get('/drafts/:id/workflow-history', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.getDraftWorkflowHistory);

router.get('/history/:templeId', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.getHistory);
router.get('/versions/:templeId', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.getVersions);
router.get('/versions/:templeId/compare', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), controller.compareVersions);

module.exports = router;
