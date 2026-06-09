const express = require('express');
const router = express.Router();
const controller = require('../controllers/fieldVerificationController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const upload = require('../config/cloudinary');

router.use(verifyToken);

// Super Admin officer management and review queue
router.get('/officers', authorizeRoles('SUPER_ADMIN'), controller.getOfficers);
router.post('/officers', authorizeRoles('SUPER_ADMIN'), controller.createOfficer);
router.patch('/officers/:userId/status', authorizeRoles('SUPER_ADMIN'), controller.setOfficerStatus);
router.get('/unverified-temples', authorizeRoles('SUPER_ADMIN'), controller.getUnverifiedTemples);
router.get('/', authorizeRoles('SUPER_ADMIN'), controller.getRequests);
router.post('/', authorizeRoles('SUPER_ADMIN'), controller.createRequest);
router.post('/:id/assign', authorizeRoles('SUPER_ADMIN'), controller.assignRequest);
router.post('/:id/approve', authorizeRoles('SUPER_ADMIN'), controller.approveRequest);
router.post('/:id/reject', authorizeRoles('SUPER_ADMIN'), controller.rejectRequest);
router.post('/:id/correction', authorizeRoles('SUPER_ADMIN'), controller.requestCorrection);

// Verification officer workspace
router.get('/my-assignments', authorizeRoles('FIELD_VERIFICATION_OFFICER'), controller.myAssignments);
router.post('/:id/report', authorizeRoles('FIELD_VERIFICATION_OFFICER'), controller.submitReport);
router.post('/:id/photos', authorizeRoles('FIELD_VERIFICATION_OFFICER'), upload.array('photos', 10), controller.uploadPhotos);

// Trustee visibility and correction response
router.get('/status', authorizeRoles('TRUSTEE'), controller.trusteeStatus);
router.post('/:id/corrections', authorizeRoles('TRUSTEE'), controller.submitTrusteeCorrection);

// Shared detail: Super Admin and assigned officer
router.get('/:id', authorizeRoles('SUPER_ADMIN', 'FIELD_VERIFICATION_OFFICER'), controller.getRequestDetails);

module.exports = router;
