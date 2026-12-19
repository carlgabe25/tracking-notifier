import { Pool } from 'pg';
import { Notification, NotificationAttempt } from '../../domain/entities/Notification';
import { INotificationRepository } from '../../ports/INotificationRepository';

export class PostgresNotificationRepository implements INotificationRepository {
  constructor(private pool: Pool) {}

  async save(notification: Notification): Promise<void> {
    await this.pool.query(
      `INSERT INTO notifications (id, tenant_id, event_id, webhook_config_id, status, next_retry_at, failed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        notification.id,
        notification.tenantId,
        notification.eventId,
        notification.webhookConfigId,
        notification.status,
        notification.nextRetryAt,
        notification.failedAt,
        notification.createdAt,
        notification.updatedAt
      ]
    );
  }

  async findById(id: string): Promise<Notification | null> {
    const result = await this.pool.query(
      `SELECT * FROM notifications WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) return null;

    return await this.mapRowToNotification(result.rows[0]);
  }

  async findPendingByTenantId(tenantId: string): Promise<Notification[]> {
    const result = await this.pool.query(
      `SELECT * FROM notifications WHERE tenant_id = $1 AND status = 'pending' ORDER BY created_at ASC`,
      [tenantId]
    );

    return Promise.all(result.rows.map((row) => this.mapRowToNotification(row)));
  }

  async findByEventIdAndTenantId(tenantId: string, eventId: string): Promise<Notification[]> {
    const result = await this.pool.query(
      `SELECT * FROM notifications WHERE tenant_id = $1 AND event_id = $2 ORDER BY created_at ASC`,
      [tenantId, eventId]
    );

    return Promise.all(result.rows.map((row) => this.mapRowToNotification(row)));
  }

  async update(notification: Notification): Promise<void> {
    await this.pool.query(
      `UPDATE notifications SET status = $1, next_retry_at = $2, failed_at = $3, updated_at = $4 WHERE id = $5`,
      [notification.status, notification.nextRetryAt, notification.failedAt, notification.updatedAt, notification.id]
    );
  }

  async addAttempt(notificationId: string, attempt: NotificationAttempt): Promise<void> {
    await this.pool.query(
      `INSERT INTO notification_attempts (id, notification_id, attempt_number, status, error, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [attempt.id, notificationId, attempt.attemptNumber, attempt.status, attempt.error, attempt.createdAt]
    );
  }

  async findRetryableNotifications(): Promise<Notification[]> {
    const result = await this.pool.query(
      `SELECT * FROM notifications 
       WHERE status = 'pending'
         AND (next_retry_at IS NULL OR next_retry_at <= CURRENT_TIMESTAMP)
       ORDER BY COALESCE(next_retry_at, created_at) ASC LIMIT 100`
    );

    return Promise.all(result.rows.map((row) => this.mapRowToNotification(row)));
  }

  private async mapRowToNotification(row: any): Promise<Notification> {
    // Fetch attempts for this notification
    const attemptsResult = await this.pool.query(
      `SELECT * FROM notification_attempts WHERE notification_id = $1 ORDER BY created_at ASC`,
      [row.id]
    );

    const attempts: NotificationAttempt[] = attemptsResult.rows.map((att) => ({
      id: att.id,
      notificationId: att.notification_id,
      attemptNumber: att.attempt_number,
      status: att.status,
      error: att.error,
      createdAt: att.created_at
    }));

    return {
      id: row.id,
      tenantId: row.tenant_id,
      eventId: row.event_id,
      webhookConfigId: row.webhook_config_id,
      status: row.status,
      attempts,
      nextRetryAt: row.next_retry_at,
      failedAt: row.failed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
