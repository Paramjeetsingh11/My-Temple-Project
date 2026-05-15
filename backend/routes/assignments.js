const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Public/Shared routes
router.get('/my', verifyToken, assignmentController.getMyAssignments);

// Admin-only routes
router.get('/', verifyToken, authorizeRoles('admin'), assignmentController.getAssignments);
router.post('/', verifyToken, authorizeRoles('admin'), assignmentController.createAssignment);
router.get('/:id', verifyToken, authorizeRoles('admin'), assignmentController.getAssignmentById);
router.put('/:id', verifyToken, authorizeRoles('admin'), assignmentController.updateAssignment);
router.delete('/:id', verifyToken, authorizeRoles('admin'), assignmentController.deleteAssignment);

module.exports = router;
