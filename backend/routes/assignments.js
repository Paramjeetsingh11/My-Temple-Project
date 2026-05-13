const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Super Admin only routes
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN'), assignmentController.assignTemple);
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN'), assignmentController.getAssignments);
router.delete('/:id', verifyToken, authorizeRoles('SUPER_ADMIN'), assignmentController.removeAssignment);

// Authenticated staff route to see their own assignments
router.get('/my', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), assignmentController.getMyAssignments);

module.exports = router;
