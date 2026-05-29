const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventGovernanceController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Public/live event reads. Kept for mobile compatibility.
router.get('/temple/:templeId', eventController.getEventsByTemple);
router.get('/:templeId', eventController.getEventsByTemple);

// Protected queues and monitoring.
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN'), eventController.getAllEvents);
router.get('/drafts/my', verifyToken, authorizeRoles('OPERATOR'), eventController.getMyDrafts);
router.get('/review/queue', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), eventController.getReviewQueue);

// Draft reads and comparisons.
router.get('/drafts/:id', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), eventController.getDraft);
router.get('/drafts/:id/compare', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), eventController.compareDraft);

// History for published/live event IDs.
router.get('/:id/history', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), eventController.getHistory);
router.get('/:id/versions', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), eventController.getVersions);
router.get('/:id/comments', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), eventController.getComments);

// Draft lifecycle. Operators create drafts; trustees/super admins publish directly.
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), eventController.createEvent);
router.put('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), eventController.updateEventOrDraft);
router.post('/:id/submit', verifyToken, authorizeRoles('OPERATOR'), eventController.submitDraft);
router.patch('/:id/withdraw', verifyToken, authorizeRoles('OPERATOR'), eventController.withdrawDraft);
router.post('/:id/resubmit', verifyToken, authorizeRoles('OPERATOR'), eventController.resubmitDraft);

// Trustee review.
router.post('/:id/approve', verifyToken, authorizeRoles('TRUSTEE'), eventController.approveDraft);
router.post('/:id/reject', verifyToken, authorizeRoles('TRUSTEE'), eventController.rejectDraft);

module.exports = router;
