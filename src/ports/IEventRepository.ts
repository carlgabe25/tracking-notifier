import { Event } from '../domain/entities/Event';

export interface IEventRepository {
  save(event: Event): Promise<void>;
  findByEventId(tenantId: string, eventId: string): Promise<Event | null>;
  findByShipmentId(tenantId: string, shipmentId: string): Promise<Event[]>;
  findLatestByShipmentId(tenantId: string, shipmentId: string): Promise<Event | null>;
}
