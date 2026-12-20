import { v4 as uuidv4 } from 'uuid';
import { Notification, NotificationAttempt } from '../../domain/entities/Notification';
import { INotificationRepository } from '../../ports/INotificationRepository';
import { INotificationService } from '../../ports/INotificationService';
import { IWebhookConfigRepository } from '../../ports/IWebhookConfigRepository';
import { IEventRepository } from '../../ports/IEventRepository';
import { logger } from '../../infrastructure/logger/logger';

export class NotificationQueue {
  private readonly MAX_ATTEMPTS = 5;
  private readonly BASE_DELAY_SECONDS = 5;
  private processingInterval: NodeJS.Timeout | null = null;

  constructor(
    private notificationRepository: INotificationRepository,
    private webhookConfigRepository: IWebhookConfigRepository,
    private notificationService: INotificationService,
    private eventRepository: IEventRepository
  ) {}

  start(): void {
    if (this.processingInterval) return;

    logger.info('Iniciando el procesador de la cola de notificaciones');
    this.processingInterval = setInterval(() => this.processRetries(), 10000); // Check every 10 seconds
  }

  stop(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
      logger.info('Se detuvo el procesador de la cola de notificaciones');
    }
  }

  private getBackoffDelay(attemptNumber: number): number {
    // Exponential backoff: 5s, 10s, 20s, 40s, 80s
    return this.BASE_DELAY_SECONDS * Math.pow(2, attemptNumber - 1);
  }

  private async processRetries(): Promise<void> {
    try {
      const retryableNotifications = await this.notificationRepository.findRetryableNotifications();

      for (const notification of retryableNotifications) {
        await this.processNotification(notification);
      }
    } catch (error) {
      logger.error(error, 'Error al procesar los reintentos de notificaciones');
    }
  }

  private async processNotification(notification: Notification): Promise<void> {
    const attemptCount = notification.attempts.length;

    if (attemptCount >= this.MAX_ATTEMPTS) {
      notification.status = 'failed';
      notification.failedAt = new Date();
      await this.notificationRepository.update(notification);
      logger.warn(
        { notificationId: notification.id, maxAttempts: this.MAX_ATTEMPTS },
        'La notificación falló tras alcanzar el máximo de reintentos'
      );
      return;
    }

    // Get webhook config
    const webhookConfig = await this.webhookConfigRepository.findById(notification.webhookConfigId);
    if (!webhookConfig) {
      notification.status = 'failed';
      notification.failedAt = new Date();
      await this.notificationRepository.update(notification);
      logger.error({ configId: notification.webhookConfigId }, 'No se encontró la configuración del webhook');
      return;
    }

    const event = await this.eventRepository.findByEventId(
      notification.tenantId,
      notification.eventId
    );
    if (!event) {
      notification.status = 'failed';
      notification.failedAt = new Date();
      await this.notificationRepository.update(notification);
      logger.error(
        { tenantId: notification.tenantId, eventId: notification.eventId },
        'No se encontró el evento asociado a la notificación'
      );
      return;
    }

    const nextAttemptNumber = attemptCount + 1;

    // Prepare payload
    const payload = {
      eventId: notification.eventId,
      shipmentId: event.shipmentId,
      status: event.status,
      fechaEvento: event.createdAt.toISOString(),
      ...(typeof event.metadata?.observacion === 'string'
        ? { observacion: event.metadata.observacion }
        : {}),
      attempt: nextAttemptNumber
    };

    logger.info(
      { notificationId: notification.id, url: webhookConfig.url, attempt: nextAttemptNumber },
      'Enviando notificación'
    );

    const result = await this.notificationService.sendWebhook(
      webhookConfig.url,
      payload,
      webhookConfig.secret
    );

    // Record attempt
    const attempt: NotificationAttempt = {
      id: uuidv4(),
      notificationId: notification.id,
      attemptNumber: nextAttemptNumber,
      status: result.success ? 'success' : 'failed',
      error: result.error,
      createdAt: new Date()
    };

    await this.notificationRepository.addAttempt(notification.id, attempt);

    if (result.success) {
      notification.status = 'delivered';
      notification.nextRetryAt = undefined;
      logger.info({ notificationId: notification.id }, 'Notificación entregada correctamente');
    } else {
      if (nextAttemptNumber < this.MAX_ATTEMPTS) {
        const backoffSeconds = this.getBackoffDelay(nextAttemptNumber);
        notification.nextRetryAt = new Date(Date.now() + backoffSeconds * 1000);
        logger.info(
          { notificationId: notification.id, retryAt: notification.nextRetryAt, backoffSeconds },
          'Programando un reintento'
        );
      } else {
        notification.status = 'failed';
        notification.failedAt = new Date();
        logger.warn({ notificationId: notification.id }, 'Se alcanzó el máximo de reintentos');
      }
    }

    notification.updatedAt = new Date();
    await this.notificationRepository.update(notification);
  }
}
