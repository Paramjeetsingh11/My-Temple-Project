const express = require('express');
const router = express.Router();
const superAdminController = require('../controllers/superAdminController');
const { verifyToken, adminOnly } = require('../middleware/roleMiddleware');

// All routes require token and admin role
router.use(verifyToken);
router.use(adminOnly);

// Trustee Applications
router.get('/trustee-applications', superAdminController.getTrusteeApplications);
router.patch('/trustee-applications/:id/approve', superAdminController.approveTrustee);
router.patch('/trustee-applications/:id/reject', superAdminController.rejectTrustee);
router.patch('/trustee-applications/:id/suspend', superAdminController.suspendTrustee);
router.patch('/trustee-applications/:id/reactivate', superAdminController.reactivateTrustee);

// Audit logs
router.get('/audit-logs', superAdminController.getAuditLogs);

module.exports = router;
