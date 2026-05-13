const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN'), userController.getAllUsers);
router.put('/:id', verifyToken, userController.updateUser); // updateUser handles its own RBAC for self-updates

module.exports = router;
