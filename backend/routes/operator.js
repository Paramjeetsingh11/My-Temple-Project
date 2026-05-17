const express = require('express');
const router = express.Router();
const operatorController = require('../controllers/operatorController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/temples', verifyToken, authorizeRoles('OPERATOR'), operatorController.getMyTemples);

module.exports = router;
