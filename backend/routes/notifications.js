const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { verifyToken } = require('../middleware/roleMiddleware');

router.get('/', verifyToken, notificationController.getNotifications);
router.get('/unread-count', verifyToken, notificationController.getUnreadCount);
router.patch('/read-all', verifyToken, notificationController.markAllRead);
router.patch('/:id/read', verifyToken, notificationController.markRead);
router.patch('/:id/unread', verifyToken, notificationController.markUnread);
router.put('/:id/read', verifyToken, notificationController.markRead);
router.delete('/:id', verifyToken, notificationController.deleteNotification);

module.exports = router;
