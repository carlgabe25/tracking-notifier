export interface WebhookConfig {
  id: string;
  tenantId: string;
  url: string;
  secret: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationAttempt {
  id: string;
  notificationId: string;
  attemptNumber: number;
  status: 'pending' | 'success' | 'failed';
  error?: string;
  createdAt: Date;
}

export interface Notification {
  id: string;
  tenantId: string;
  eventId: string;
  webhookConfigId: string;
  status: 'pending' | 'delivered' | 'failed';
  attempts: NotificationAttempt[];
  nextRetryAt?: Date;
  failedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
