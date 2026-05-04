const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

router.get('/:templeId', aartiController.getAartiByTemple);
router.post('/', authMiddleware, roleMiddleware(['admin', 'operator']), aartiController.addAarti);

module.exports = router;
