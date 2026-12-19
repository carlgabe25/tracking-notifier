import { GetShipmentHistoryService } from '../../src/application/services/GetShipmentHistoryService';
import { Event, ShipmentStatus } from '../../src/domain/entities/Event';
import { IEventRepository } from '../../src/ports/IEventRepository';

describe('GetShipmentHistoryService', () => {
  it('returns fechaEvento as an ISO timestamp generated from the stored event date', async () => {
    const eventDate = new Date('2026-12-19T15:00:00.000Z');
    const event: Event = {
      id: 'event-db-1',
      eventId: 'event-1',
      tenantId: 'tenant-1',
      shipmentId: 'shipment-1',
      status: ShipmentStatus.CREADA,
      createdAt: eventDate
    };
    const eventRepository: IEventRepository = {
      save: jest.fn(async () => {}),
      findByEventId: jest.fn(async () => event),
      findByShipmentId: jest.fn(async () => [event]),
      findLatestByShipmentId: jest.fn(async () => event)
    };
    const service = new GetShipmentHistoryService(eventRepository);

    const result = await service.execute({
      tenantId: event.tenantId,
      shipmentId: event.shipmentId
    });

    expect(result.events).toEqual([
      {
        id: event.id,
        eventId: event.eventId,
        shipmentId: event.shipmentId,
        status: event.status,
        metadata: undefined,
        fechaEvento: '2026-12-19T15:00:00.000Z'
      }
    ]);
  });
});
