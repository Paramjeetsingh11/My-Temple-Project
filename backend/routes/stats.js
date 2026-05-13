const express = require('express');
const router = express.Router();
const statsController = require('../controllers/statsController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), statsController.getStats);

module.exports = router;
