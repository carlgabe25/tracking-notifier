import axios, { AxiosError } from 'axios';
import { INotificationService } from '../../ports/INotificationService';
import { logger } from '../../infrastructure/logger/logger';

export class HttpNotificationService implements INotificationService {
  private readonly TIMEOUT_MS = 5000;

  async sendWebhook(url: string, payload: Record<string, unknown>): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await axios.post(url, payload, {
        timeout: this.TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json'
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
