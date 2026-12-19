import { randomUUID } from 'crypto';
import { Event, ShipmentStatus } from '../../src/domain/entities/Event';
import { PostgresEventRepository } from '../../src/adapters/persistence/PostgresEventRepository';
import {
  closeDatabase,
  initializeDatabase,
  pool
} from '../../src/infrastructure/database/connection';

describe('PostgresEventRepository integration', () => {
  const tenantId = `integration-${randomUUID()}`;
  const otherTenantId = `integration-${randomUUID()}`;
  const shipmentId = `shipment-${randomUUID()}`;
  const repository = new PostgresEventRepository(pool);

  beforeAll(async () => {
    await initializeDatabase();
  });

  afterAll(async () => {
    try {
      await pool.query('DELETE FROM events WHERE tenant_id = $1', [tenantId]);
    } finally {
      await closeDatabase();
    }
  });

  it('persists shipment events in chronological order and isolates tenants', async () => {
    const firstEvent: Event = {
      id: randomUUID(),
      eventId: randomUUID(),
      tenantId,
      shipmentId,
      status: ShipmentStatus.CREADA,
      metadata: { observacion: 'Evento inicial' },
      createdAt: new Date('2026-01-01T10:00:00.000Z')
    };
    const latestEvent: Event = {
      id: randomUUID(),
      eventId: randomUUID(),
      tenantId,
      shipmentId,
      status: ShipmentStatus.EN_RUTA,
      createdAt: new Date('2026-01-01T11:00:00.000Z')
    };

    await repository.save(latestEvent);
    await repository.save(firstEvent);

    const history = await repository.findByShipmentId(tenantId, shipmentId);
    const latest = await repository.findLatestByShipmentId(tenantId, shipmentId);
    const eventForOtherTenant = await repository.findByEventId(
      otherTenantId,
      firstEvent.eventId
    );

    expect(history.map((event) => event.status)).toEqual([
      ShipmentStatus.CREADA,
      ShipmentStatus.EN_RUTA
    ]);
    expect(history[0].metadata).toEqual({ observacion: 'Evento inicial' });
    expect(latest?.eventId).toBe(latestEvent.eventId);
    expect(eventForOtherTenant).toBeNull();
  });
});
