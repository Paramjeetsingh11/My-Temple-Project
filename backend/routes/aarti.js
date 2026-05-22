const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

// Public/Authenticated access
router.get('/temple/:templeId', aartiController.getAartiByTemple);
router.get('/:id', verifyToken, aartiController.getAartiById);

// Protected access
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), aartiController.getAllAartis);
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.addAarti);
router.put('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.updateAarti);
router.delete('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.deleteAarti);

module.exports = router;
