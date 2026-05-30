const NotificationService = require('../services/notificationService');

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await NotificationService.getNotifications(req.user.id, {
      type: req.query.type
    });
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch notifications', error: error.message });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const count = await NotificationService.getUnreadCount(req.user.id);
    res.json({ success: true, data: { count } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch unread count', error: error.message });
  }
};

exports.markRead = async (req, res) => {
  try {
    const updated = await NotificationService.markRead(req.user, req.params.id, true);
    if (!updated) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to mark notification read', error: error.message });
  }
};

exports.markUnread = async (req, res) => {
  try {
    const updated = await NotificationService.markRead(req.user, req.params.id, false);
    if (!updated) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, message: 'Notification marked as unread' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to mark notification unread', error: error.message });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    const count = await NotificationService.markAllRead(req.user);
    res.json({ success: true, message: 'Notifications marked as read', data: { count } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to mark notifications read', error: error.message });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const deleted = await NotificationService.deleteNotification(req.user, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete notification', error: error.message });
  }
};

exports.createNotification = async (userId, message, type) => {
  return NotificationService.createNotification({
    userId,
    title: type || 'Notification',
    message,
    notificationType: type || 'SYSTEM_ALERT'
  }).catch((error) => {
    console.error('Failed to create notification:', error);
    return null;
  });
};
