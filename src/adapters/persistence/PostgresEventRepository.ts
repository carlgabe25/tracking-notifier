import { Pool } from 'pg';
import { Event } from '../../domain/entities/Event';
import { IEventRepository } from '../../ports/IEventRepository';

export class PostgresEventRepository implements IEventRepository {
  constructor(private pool: Pool) {}

  async save(event: Event): Promise<void> {
    await this.pool.query(
      `INSERT INTO events (id, event_id, tenant_id, shipment_id, status, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        event.id,
        event.eventId,
        event.tenantId,
        event.shipmentId,
        event.status,
        event.metadata ? JSON.stringify(event.metadata) : null,
        event.createdAt
      ]
    );
  }

  async findByEventId(tenantId: string, eventId: string): Promise<Event | null> {
    const result = await this.pool.query(
      `SELECT * FROM events WHERE tenant_id = $1 AND event_id = $2`,
      [tenantId, eventId]
    );

    if (result.rows.length === 0) return null;

    return this.mapRowToEvent(result.rows[0]);
  }

  async findByShipmentId(tenantId: string, shipmentId: string): Promise<Event[]> {
    const result = await this.pool.query(
      `SELECT * FROM events WHERE tenant_id = $1 AND shipment_id = $2 ORDER BY created_at ASC`,
      [tenantId, shipmentId]
    );

    return result.rows.map((row) => this.mapRowToEvent(row));
  }

  async findLatestByShipmentId(tenantId: string, shipmentId: string): Promise<Event | null> {
    const result = await this.pool.query(
      `SELECT * FROM events WHERE tenant_id = $1 AND shipment_id = $2 ORDER BY created_at DESC LIMIT 1`,
      [tenantId, shipmentId]
    );

    if (result.rows.length === 0) return null;

    return this.mapRowToEvent(result.rows[0]);
  }

  private mapRowToEvent(row: any): Event {
    return {
      id: row.id,
      eventId: row.event_id,
      tenantId: row.tenant_id,
      shipmentId: row.shipment_id,
      status: row.status,
      metadata: row.metadata,
      createdAt: row.created_at
    };
  }
}
