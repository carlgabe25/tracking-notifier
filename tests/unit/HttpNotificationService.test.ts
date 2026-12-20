import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import { createHmac } from 'crypto';
import { HttpNotificationService } from '../../src/adapters/notifications/HttpNotificationService';
import { logger } from '../../src/infrastructure/logger/logger';

jest.mock('../../src/infrastructure/logger/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
}));

describe('HttpNotificationService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('firma los bytes exactos del cuerpo JSON enviado', async () => {
    const response: AxiosResponse = {
      data: {},
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() }
    };
    const post = jest.spyOn(axios, 'post').mockResolvedValue(response);
    const payload = { eventId: 'event-1', shipmentId: 'shipment-1' };
    const secret = 'una-clave-secreta';
    const body = JSON.stringify(payload);
    const signature = createHmac('sha256', secret).update(body, 'utf8').digest('hex');
    const service = new HttpNotificationService();

    await expect(service.sendWebhook('https://receiver.example/webhook', payload, secret)).resolves.toEqual({
      success: true
    });

    expect(post).toHaveBeenCalledWith('https://receiver.example/webhook', body, {
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': `sha256=${signature}`
      }
    });
  });

  it('no envía el webhook cuando falta la clave HMAC', async () => {
    const post = jest.spyOn(axios, 'post');
    const service = new HttpNotificationService();

    await expect(service.sendWebhook('https://receiver.example/webhook', { eventId: 'event-1' }, null))
      .resolves.toEqual({
        success: false,
        error: 'La configuración del webhook no tiene una clave HMAC'
      });

    expect(post).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalled();
  });
});
