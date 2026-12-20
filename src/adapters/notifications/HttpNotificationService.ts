import axios from 'axios';
import { createHmac } from 'crypto';
import { INotificationService } from '../../ports/INotificationService';
import { logger } from '../../infrastructure/logger/logger';

export class HttpNotificationService implements INotificationService {
  private readonly TIMEOUT_MS = 5000;

  async sendWebhook(
    url: string,
    payload: Record<string, unknown>,
    secret: string | null
  ): Promise<{ success: boolean; error?: string }> {
    if (!secret) {
      const error = 'La configuración del webhook no tiene una clave HMAC';
      logger.error({ url }, error);
      return { success: false, error };
    }

    try {
      const body = JSON.stringify(payload);
      if (body === undefined) {
        const error = 'No se pudo serializar el cuerpo del webhook';
        logger.error({ url }, error);
        return { success: false, error };
      }

      const signature = createHmac('sha256', secret).update(body, 'utf8').digest('hex');
      const response = await axios.post(url, body, {
        timeout: this.TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `sha256=${signature}`
        }
      });

      if (response.status >= 200 && response.status < 300) {
        logger.info({ url, status: response.status }, 'Webhook entregado correctamente');
        return { success: true };
      } else {
        const error = `Código de estado inesperado: ${response.status}`;
        logger.warn({ url, status: response.status }, error);
        return { success: false, error };
      }
    } catch (err: any) {
      let errorMessage = 'Error desconocido al enviar el webhook';

      if (axios.isAxiosError(err)) {
        if (err.code === 'ECONNABORTED') {
          errorMessage = 'La solicitud agotó el tiempo de espera';
        } else if (err.response) {
          errorMessage = `Error HTTP ${err.response.status}`;
        } else if (err.request) {
          errorMessage = `El servidor no respondió (código: ${err.code})`;
        }
      }

      logger.error({ url, error: errorMessage, cause: err }, 'No se pudo entregar el webhook');
      return { success: false, error: errorMessage };
    }
  }
}
