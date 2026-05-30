require('dotenv').config();
const axios = require('axios');
const { db } = require('./config/db');
const NotificationService = require('./services/notificationService');

const API_URL = process.env.API_URL || 'http://localhost:5000/api';

const req = async (method, endpoint, data, token) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  const response = await axios({
    method,
    url: `${API_URL}${endpoint}`,
    data,
    ...config
  });
  return response.data;
};

const login = async (email, password) => {
  const data = await req('post', '/auth/login', { email, password, isAdmin: true });
  return data.token;
};

async function run() {
  console.log('Starting Phase 11 notification tests...');

  const operatorToken = await login('operator@example.com', 'operator123');
  const trusteeToken = await login('trustee@example.com', 'trustee123');

  const [[operator]] = await db.query('SELECT id FROM users WHERE email = ?', ['operator@example.com']);
  const [[trustee]] = await db.query('SELECT id FROM users WHERE email = ?', ['trustee@example.com']);
  if (!operator || !trustee) throw new Error('Seeded operator/trustee users missing');

  await db.query('DELETE FROM notifications WHERE user_id IN (?, ?)', [operator.id, trustee.id]);

  const operatorNotificationId = await NotificationService.createNotification({
    userId: operator.id,
    title: 'Draft Approved',
    message: 'Your content draft was approved.',
    notificationType: 'DRAFT_APPROVED',
    relatedEntityType: 'TEMPLE_CONTENT_UPDATE',
    relatedEntityId: 11001,
    actorId: trustee.id,
    actorRole: 'TRUSTEE'
  });
  await NotificationService.createNotification({
    userId: trustee.id,
    title: 'New Temple Content Submission',
    message: 'A new content submission is ready for review.',
    notificationType: 'TEMPLE_CONTENT_SUBMITTED',
    relatedEntityType: 'TEMPLE_CONTENT_UPDATE',
    relatedEntityId: 11002,
    actorId: operator.id,
    actorRole: 'OPERATOR'
  });

  const operatorList = await req('get', '/notifications', null, operatorToken);
  const operatorNotifications = Array.isArray(operatorList) ? operatorList : operatorList.data;
  if (!Array.isArray(operatorNotifications) || operatorNotifications.length !== 1) {
    throw new Error('Operator should only see their own notification');
  }
  if (operatorNotifications[0].id !== operatorNotificationId) {
    throw new Error('Operator received unexpected notification row');
  }
  console.log('PASS: users can list only their own notifications');

  const unread = await req('get', '/notifications/unread-count', null, operatorToken);
  if (Number(unread.data.count) !== 1) throw new Error('Unread count should be 1');
  console.log('PASS: unread count works');

  await req('patch', `/notifications/${operatorNotificationId}/read`, null, operatorToken);
  const afterRead = await req('get', '/notifications/unread-count', null, operatorToken);
  if (Number(afterRead.data.count) !== 0) throw new Error('Mark read failed');

  await req('patch', `/notifications/${operatorNotificationId}/unread`, null, operatorToken);
  const afterUnread = await req('get', '/notifications/unread-count', null, operatorToken);
  if (Number(afterUnread.data.count) !== 1) throw new Error('Mark unread failed');
  console.log('PASS: mark read and unread work');

  await req('patch', '/notifications/read-all', null, operatorToken);
  const afterReadAll = await req('get', '/notifications/unread-count', null, operatorToken);
  if (Number(afterReadAll.data.count) !== 0) throw new Error('Mark all read failed');
  console.log('PASS: mark all read works');

  try {
    await req('delete', `/notifications/${operatorNotificationId}`, null, trusteeToken);
    throw new Error('Cross-user delete unexpectedly succeeded');
  } catch (error) {
    if (error.message === 'Cross-user delete unexpectedly succeeded') throw error;
    if (error.response?.status !== 404) throw error;
  }
  console.log('PASS: RBAC ownership blocks cross-user notification access');

  await req('delete', `/notifications/${operatorNotificationId}`, null, operatorToken);
  const afterDelete = await req('get', '/notifications', null, operatorToken);
  const remainingNotifications = Array.isArray(afterDelete) ? afterDelete : afterDelete.data;
  if (remainingNotifications.some((notification) => notification.id === operatorNotificationId)) {
    throw new Error('Delete notification failed');
  }
  console.log('PASS: delete notification works');

  const [auditRows] = await db.query(
    `SELECT action_type FROM audit_logs
     WHERE action_type IN ('NOTIFICATION_CREATED', 'NOTIFICATION_READ', 'NOTIFICATION_UNREAD', 'NOTIFICATION_DELETED')
     ORDER BY id DESC LIMIT 10`
  );
  const actions = new Set(auditRows.map((row) => row.action_type));
  for (const action of ['NOTIFICATION_CREATED', 'NOTIFICATION_READ', 'NOTIFICATION_UNREAD', 'NOTIFICATION_DELETED']) {
    if (!actions.has(action)) throw new Error(`${action} audit log missing`);
  }
  console.log('PASS: notification audit logging works');
  console.log('All Phase 11 notification tests passed.');
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Phase 11 notification tests failed:', error.message);
    process.exit(1);
  });
