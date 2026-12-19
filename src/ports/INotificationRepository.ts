import { Notification, NotificationAttempt } from '../domain/entities/Notification';

export interface INotificationRepository {
  save(notification: Notification): Promise<void>;
  findById(id: string): Promise<Notification | null>;
  findPendingByTenantId(tenantId: string): Promise<Notification[]>;
  findByEventIdAndTenantId(tenantId: string, eventId: string): Promise<Notification[]>;
  update(notification: Notification): Promise<void>;
  addAttempt(notificationId: string, attempt: NotificationAttempt): Promise<void>;
  findRetryableNotifications(): Promise<Notification[]>;
}
