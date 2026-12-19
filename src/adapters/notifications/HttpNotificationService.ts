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
        logger.info({ url, status: response.status }, 'Webhook delivered successfully');
        return { success: true };
      } else {
        const error = `Unexpected status code: ${response.status}`;
        logger.warn({ url, status: response.status }, error);
        return { success: false, error };
      }
    } catch (err: any) {
      let errorMessage = 'Unknown error';

      if (axios.isAxiosError(err)) {
        if (err.code === 'ECONNABORTED') {
          errorMessage = 'Request timeout';
        } else if (err.response) {
          errorMessage = `HTTP ${err.response.status}`;
        } else if (err.request) {
          errorMessage = `No response from server: ${err.code}`;
        } else {
          errorMessage = err.message;
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      logger.error({ url, error: errorMessage }, 'Webhook delivery failed');
      return { success: false, error: errorMessage };
    }
  }
}
