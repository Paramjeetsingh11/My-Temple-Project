const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/:templeId', eventController.getEventsByTemple);
router.post('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), eventController.addEvent);

module.exports = router;
