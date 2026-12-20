import { NotificationQueue } from '../../src/adapters/notifications/NotificationQueue';
import { Event, ShipmentStatus } from '../../src/domain/entities/Event';
import { Notification } from '../../src/domain/entities/Notification';
import { IEventRepository } from '../../src/ports/IEventRepository';
import { INotificationRepository } from '../../src/ports/INotificationRepository';
import { INotificationService } from '../../src/ports/INotificationService';
import { IWebhookConfigRepository } from '../../src/ports/IWebhookConfigRepository';

jest.mock('uuid', () => ({ v4: () => 'attempt-1' }));
jest.mock('../../src/infrastructure/logger/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
}));

describe('NotificationQueue', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('sends shipment details and event time in the webhook payload', async () => {
    jest.useFakeTimers();

    const eventTime = new Date('2026-12-19T15:00:00.000Z');
    const notification: Notification = {
      id: 'notification-1',
      tenantId: 'tenant-1',
      eventId: 'event-1',
      webhookConfigId: 'webhook-1',
      status: 'pending',
      attempts: [],
      createdAt: eventTime,
      updatedAt: eventTime
    };
    const event: Event = {
      id: 'event-db-1',
      eventId: notification.eventId,
      tenantId: notification.tenantId,
      shipmentId: 'shipment-1',
      status: ShipmentStatus.EN_RUTA,
      metadata: { observacion: 'Paquete en tránsito' },
      createdAt: eventTime
    };

    const notificationRepository: INotificationRepository = {
      save: jest.fn(async () => {}),
      findById: jest.fn(async () => notification),
      findPendingByTenantId: jest.fn(async () => [notification]),
      findByEventIdAndTenantId: jest.fn(async () => [notification]),
      update: jest.fn(async () => {}),
      addAttempt: jest.fn(async () => {}),
      findRetryableNotifications: jest.fn(async () => [notification])
    };
    const webhookConfigRepository: IWebhookConfigRepository = {
      save: jest.fn(async () => {}),
      findByTenantId: jest.fn(async () => []),
      findActiveByTenantId: jest.fn(async () => []),
      findById: jest.fn(async () => ({
        id: 'webhook-1',
        tenantId: 'tenant-1',
        url: 'http://localhost:8080/',
        secret: 'webhook-secret',
        active: true,
        createdAt: eventTime,
        updatedAt: eventTime
      })),
      update: jest.fn(async () => {}),
      delete: jest.fn(async () => {})
    };
    const eventRepository: IEventRepository = {
      save: jest.fn(async () => {}),
      findByEventId: jest.fn(async () => event),
      findByShipmentId: jest.fn(async () => [event]),
      findLatestByShipmentId: jest.fn(async () => event)
    };
    const sendWebhook = jest.fn().mockResolvedValue({ success: true });
    const notificationService: INotificationService = { sendWebhook };
    const queue = new NotificationQueue(
      notificationRepository,
      webhookConfigRepository,
      notificationService,
      eventRepository
    );

    queue.start();
    await jest.advanceTimersByTimeAsync(10000);
    queue.stop();

    expect(sendWebhook).toHaveBeenCalledWith(
      'http://localhost:8080/',
      {
        eventId: 'event-1',
        shipmentId: 'shipment-1',
        status: ShipmentStatus.EN_RUTA,
        fechaEvento: '2026-12-19T15:00:00.000Z',
        observacion: 'Paquete en tránsito',
        attempt: 1
      },
      'webhook-secret'
    );
  });
});
