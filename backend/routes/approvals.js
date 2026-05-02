const express = require('express');
const router = express.Router();
const approvalController = require('../controllers/approvalController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

router.get('/', authMiddleware, roleMiddleware(['admin', 'trustee', 'operator']), approvalController.getAllApprovals);
router.post('/', authMiddleware, roleMiddleware(['admin', 'operator']), approvalController.createApproval);
router.post('/:id/approve', authMiddleware, roleMiddleware(['admin', 'trustee']), approvalController.approve);
router.post('/:id/reject', authMiddleware, roleMiddleware(['admin', 'trustee']), approvalController.reject);

module.exports = router;
