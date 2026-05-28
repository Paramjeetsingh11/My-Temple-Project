const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// ============================================
// PUBLIC ROUTES
// ============================================
router.get('/temple/:templeId', aartiController.getAartiByTemple);

// ============================================
// PROTECTED READS
// ============================================
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), aartiController.getAllAartis);
router.get('/drafts/my', verifyToken, authorizeRoles('OPERATOR'), aartiController.getMyDrafts);
router.get('/review/queue', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), aartiController.getReviewQueue);

router.get('/:id/history', verifyToken, aartiController.getHistory);
router.get('/:id/versions', verifyToken, aartiController.getVersions);
router.get('/:id/comments', verifyToken, aartiController.getComments);

router.get('/:id', verifyToken, aartiController.getAartiById);

// ============================================
// DRAFT LIFECYCLE (OPERATOR/TRUSTEE)
// ============================================
// Note: for Operators, `createDraft` handles this. For Trustees, `addAarti` fallback is used.
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.createDraft);
router.put('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.updateDraft);

router.post('/:id/submit', verifyToken, authorizeRoles('OPERATOR'), aartiController.submitDraft);
router.patch('/:id/withdraw', verifyToken, authorizeRoles('OPERATOR'), aartiController.withdrawDraft);
router.post('/:id/resubmit', verifyToken, authorizeRoles('OPERATOR'), aartiController.resubmitDraft);

// ============================================
// GOVERNANCE & APPROVALS (TRUSTEE)
// ============================================
router.post('/:id/approve', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), aartiController.approveDraft);
router.post('/:id/reject', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), aartiController.rejectDraft);
router.post('/:id/publish', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), aartiController.publishAarti);

// ============================================
// DELETION
// ============================================
router.delete('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.deleteAarti);

module.exports = router;
