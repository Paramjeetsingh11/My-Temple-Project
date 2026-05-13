const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/:templeId', aartiController.getAartiByTemple);
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), aartiController.addAarti);

module.exports = router;
