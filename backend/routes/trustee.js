const express = require('express');
const router = express.Router();
const trusteeController = require('../controllers/trusteeController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/temples', verifyToken, authorizeRoles('TRUSTEE'), trusteeController.getMyTemples);
router.get('/operators', verifyToken, authorizeRoles('TRUSTEE'), trusteeController.getOperators);
router.get('/available-operators', verifyToken, authorizeRoles('TRUSTEE'), trusteeController.getAvailableOperators);
router.post('/operators', verifyToken, authorizeRoles('TRUSTEE'), trusteeController.assignOperator);
router.delete('/operators/:id', verifyToken, authorizeRoles('TRUSTEE'), trusteeController.removeOperator);

module.exports = router;
