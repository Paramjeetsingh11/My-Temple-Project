const express = require('express');
const router = express.Router();
const mediaController = require('../controllers/mediaGovernanceController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const upload = require('../config/cloudinary');

router.get('/drafts/my', verifyToken, authorizeRoles('OPERATOR'), mediaController.getMyDrafts);
router.get('/review/queue', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), mediaController.getReviewQueue);
router.get('/published', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), mediaController.getPublished);

router.get('/drafts/:id', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), mediaController.getDraft);
router.get('/:id/compare', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), mediaController.compareDraft);
router.get('/:id/history', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), mediaController.getHistory);
router.get('/:id/versions', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), mediaController.getVersions);
router.get('/:id/comments', verifyToken, authorizeRoles('OPERATOR', 'TRUSTEE', 'SUPER_ADMIN'), mediaController.getComments);

router.post('/', verifyToken, authorizeRoles('OPERATOR'), upload.single('file'), mediaController.createMedia);
router.put('/:id', verifyToken, authorizeRoles('OPERATOR'), upload.single('file'), mediaController.updateMedia);
router.post('/:id/submit', verifyToken, authorizeRoles('OPERATOR'), mediaController.submitDraft);
router.patch('/:id/withdraw', verifyToken, authorizeRoles('OPERATOR'), mediaController.withdrawDraft);
router.post('/:id/resubmit', verifyToken, authorizeRoles('OPERATOR'), mediaController.resubmitDraft);

router.post('/:id/approve', verifyToken, authorizeRoles('TRUSTEE'), mediaController.approveDraft);
router.post('/:id/reject', verifyToken, authorizeRoles('TRUSTEE'), mediaController.rejectDraft);

module.exports = router;
