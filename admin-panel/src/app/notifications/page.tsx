'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, Clock, Filter, Trash2, MailOpen, Mail } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { api } from '@/lib/api';

type Notification = {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  related_entity_type?: string | null;
  related_entity_id?: number | null;
  is_read: boolean | number;
  created_at: string;
};

const filters = [
  { label: 'All', value: '' },
  { label: 'Submissions', value: 'SUBMITTED' },
  { label: 'Drafts', value: 'DRAFT' },
  { label: 'Comments', value: 'COMMENT' },
  { label: 'Trustee', value: 'TRUSTEE' },
  { label: 'System', value: 'SYSTEM' },
];

const formatTime = (value: string) => {
  if (!value) return 'Unknown time';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const data = await api.getNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const visibleNotifications = useMemo(() => {
    if (!filter) return notifications;
    return notifications.filter((notification) =>
      String(notification.notification_type || '').includes(filter)
    );
  }, [filter, notifications]);

  const unreadCount = notifications.filter((notification) => !notification.is_read).length;

  const markRead = async (id: number, isRead: boolean) => {
    const previous = notifications;
    setNotifications((current) =>
      current.map((notification) => notification.id === id ? { ...notification, is_read: isRead } : notification)
    );
    try {
      if (isRead) {
        await api.markNotificationRead(id);
      } else {
        await api.markNotificationUnread(id);
      }
    } catch (error) {
      setNotifications(previous);
      toast.error(error instanceof Error ? error.message : 'Notification update failed');
    }
  };

  const markAllRead = async () => {
    const previous = notifications;
    setNotifications((current) => current.map((notification) => ({ ...notification, is_read: true })));
    try {
      await api.markAllNotificationsRead();
      toast.success('All notifications marked read');
    } catch (error) {
      setNotifications(previous);
      toast.error(error instanceof Error ? error.message : 'Could not mark all read');
    }
  };

  const deleteNotification = async (id: number) => {
    const previous = notifications;
    setNotifications((current) => current.filter((notification) => notification.id !== id));
    try {
      await api.deleteNotification(id);
    } catch (error) {
      setNotifications(previous);
      toast.error(error instanceof Error ? error.message : 'Could not delete notification');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
              <p className="text-sm text-slate-500">{unreadCount} unread</p>
            </div>
          </div>
        </div>

        <button
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <CheckCheck className="w-4 h-4" />
          Mark all read
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-3">
        <Filter className="w-4 h-4 text-slate-400 shrink-0" />
        {filters.map((item) => (
          <button
            key={item.label}
            onClick={() => setFilter(item.value)}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              filter === item.value
                ? 'bg-orange-100 text-orange-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
        {loading && (
          <div className="p-8 text-sm text-slate-500">Loading notifications...</div>
        )}

        {!loading && visibleNotifications.length === 0 && (
          <div className="p-10 text-center">
            <Bell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-medium text-slate-700">No notifications</p>
            <p className="text-sm text-slate-500">Workflow updates will appear here.</p>
          </div>
        )}

        {!loading && visibleNotifications.map((notification) => {
          const isRead = Boolean(notification.is_read);
          return (
            <div
              key={notification.id}
              className={`grid grid-cols-[1fr_auto] gap-4 p-5 ${isRead ? 'bg-white' : 'bg-orange-50/60'}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-slate-900">{notification.title}</h2>
                  {!isRead && <span className="w-2 h-2 rounded-full bg-orange-600" />}
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                    {notification.notification_type.replaceAll('_', ' ')}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{notification.message}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatTime(notification.created_at)}
                  </span>
                  {notification.related_entity_type && (
                    <span>{notification.related_entity_type.replaceAll('_', ' ')}</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-1">
                <button
                  onClick={() => markRead(notification.id, !isRead)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-slate-900"
                  title={isRead ? 'Mark unread' : 'Mark read'}
                >
                  {isRead ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => deleteNotification(notification.id)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-red-600"
                  title="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
