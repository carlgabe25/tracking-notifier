import { v4 as uuidv4 } from 'uuid';
import { Event, ShipmentStatus } from '../../domain/entities/Event';
import { EventValidator } from '../../domain/services/EventValidator';
import { IEventRepository } from '../../ports/IEventRepository';
import { INotificationRepository } from '../../ports/INotificationRepository';
import { IWebhookConfigRepository } from '../../ports/IWebhookConfigRepository';
import { Notification } from '../../domain/entities/Notification';

export class RegisterEventService {
  constructor(
    private eventRepository: IEventRepository,
    private notificationRepository: INotificationRepository,
    private webhookConfigRepository: IWebhookConfigRepository
  ) {}

  async execute(input: {
    eventId: string;
    tenantId: string;
    shipmentId: string;
    status: ShipmentStatus;
    metadata?: Record<string, unknown>;
  }): Promise<{ success: boolean; error?: string; event?: Event }> {
    // Validate input
    const validation = EventValidator.validateEventCreation(input);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.errors.join(', ')
      };
    }

    // Check idempotency: event with same eventId already exists?
    const existingEvent = await this.eventRepository.findByEventId(
      input.tenantId,
      input.eventId
    );
    if (existingEvent) {
      return {
        success: true,
        event: existingEvent,
        error: 'El evento ya había sido procesado (solicitud idempotente)'
      };
    }

    // Check current shipment status and validate transition
    const latestEvent = await this.eventRepository.findLatestByShipmentId(
      input.tenantId,
      input.shipmentId
    );

    if (latestEvent) {
      const transitionValidation = EventValidator.validateStateTransition(
        latestEvent.status,
        input.status
      );

      if (!transitionValidation.valid) {
        return {
          success: false,
          error: transitionValidation.error
        };
      }
    }

    // Create and save event
    const event: Event = {
      id: uuidv4(),
      eventId: input.eventId,
      tenantId: input.tenantId,
      shipmentId: input.shipmentId,
      status: input.status,
      metadata: input.metadata,
      createdAt: new Date()
    };

    await this.eventRepository.save(event);

    // Create notifications for all active webhooks of this tenant
    const webhooks = await this.webhookConfigRepository.findActiveByTenantId(
      input.tenantId
    );

    for (const webhook of webhooks) {
      const notification: Notification = {
        id: uuidv4(),
        tenantId: input.tenantId,
        eventId: event.eventId,
        webhookConfigId: webhook.id,
        status: 'pending',
        attempts: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await this.notificationRepository.save(notification);
    }

    return {
      success: true,
      event
    };
  }
}
