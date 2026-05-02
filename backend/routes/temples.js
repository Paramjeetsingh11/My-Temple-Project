const express = require('express');
const router = express.Router();
const templeController = require('../controllers/templeController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

router.get('/', templeController.getAllTemples);
router.post('/', authMiddleware, roleMiddleware(['admin', 'trustee']), templeController.createTemple);
router.put('/:id', authMiddleware, roleMiddleware(['admin', 'trustee']), templeController.updateTemple);

module.exports = router;
