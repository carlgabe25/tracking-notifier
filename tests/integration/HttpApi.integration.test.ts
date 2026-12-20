import axios from 'axios';
import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { createApp } from '../../src/index';
import { closeDatabase, pool } from '../../src/infrastructure/database/connection';

jest.mock('uuid', () => ({ v4: () => '11111111-1111-4111-8111-111111111111' }));

describe('HTTP API integration', () => {
  const tenantId = `http-integration-${randomUUID()}`;
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = await createApp();
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('No se pudo determinar el puerto del servidor de pruebas');
    }
    baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    try {
      await pool.query('DELETE FROM webhook_configs WHERE tenant_id = $1', [tenantId]);
      await pool.query('DELETE FROM events WHERE tenant_id = $1', [tenantId]);
    } finally {
      await closeDatabase();
    }
  });

  it('covers health, webhook configuration, event registration, and shipment history', async () => {
    const health = await axios.get(`${baseUrl}/health`);
    expect(health.status).toBe(200);
    expect(health.data).toEqual({ status: 'ok' });

    const headers = { 'X-Tenant-Id': tenantId };
    const missingSecret = await axios.post(
      `${baseUrl}/webhook-config`,
      { url: 'http://127.0.0.1:8080/' },
      { headers, validateStatus: () => true }
    );
    expect(missingSecret.status).toBe(400);

    const secret = 'integration-webhook-secret';
    const createdWebhook = await axios.post(
      `${baseUrl}/webhook-config`,
      { url: 'http://127.0.0.1:8080/', secret },
      { headers }
    );
    expect(createdWebhook.status).toBe(201);
    expect(createdWebhook.data.webhook).not.toHaveProperty('secret');
    const webhookId = createdWebhook.data.webhook.id as string;

    const listedWebhooks = await axios.get(`${baseUrl}/webhook-config`, { headers });
    expect(listedWebhooks.status).toBe(200);
    expect(listedWebhooks.data.webhooks).toHaveLength(1);
    expect(listedWebhooks.data.webhooks[0]).not.toHaveProperty('secret');

    const updatedWebhook = await axios.put(
      `${baseUrl}/webhook-config/${webhookId}`,
      { secret: 'rotated-integration-webhook-secret', active: true },
      { headers }
    );
    expect(updatedWebhook.status).toBe(200);
    expect(updatedWebhook.data.webhook).not.toHaveProperty('secret');

    const eventId = randomUUID();
    const shipmentId = `shipment-${randomUUID()}`;
    const eventPayload = {
      eventId,
      shipmentId,
      status: 'CREADA',
      metadata: { observacion: 'Prueba de integración' }
    };
    const createdEvent = await axios.post(`${baseUrl}/events`, eventPayload, { headers });
    expect(createdEvent.status).toBe(201);
    expect(createdEvent.data.event.eventId).toBe(eventId);

    const duplicateEvent = await axios.post(`${baseUrl}/events`, eventPayload, { headers });
    expect(duplicateEvent.status).toBe(201);

    const invalidTransition = await axios.post(
      `${baseUrl}/events`,
      { ...eventPayload, eventId: randomUUID(), status: 'ENTREGADA' },
      { headers, validateStatus: () => true }
    );
    expect(invalidTransition.status).toBe(400);

    const history = await axios.get(`${baseUrl}/history/${shipmentId}`, { headers });
    expect(history.status).toBe(200);
    expect(history.data.events).toHaveLength(1);
    expect(history.data.events[0].eventId).toBe(eventId);
  });
});
