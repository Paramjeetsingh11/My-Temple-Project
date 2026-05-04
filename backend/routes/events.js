const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

router.get('/:templeId', eventController.getEventsByTemple);
router.post('/', authMiddleware, roleMiddleware(['admin', 'operator']), eventController.addEvent);

module.exports = router;
