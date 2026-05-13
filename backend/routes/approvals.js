const express = require('express');
const router = express.Router();
const approvalController = require('../controllers/approvalController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Approval management (Trustee + Admin)
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), approvalController.getAllApprovals);
router.post('/:id/approve', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), approvalController.approve);
router.post('/:id/reject', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), approvalController.reject);

// Create update request (Operator + Above)
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), approvalController.createApproval);

module.exports = router;
