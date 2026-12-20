import { v4 as uuidv4 } from 'uuid';
import { WebhookConfig } from '../../domain/entities/Notification';
import { IWebhookConfigRepository } from '../../ports/IWebhookConfigRepository';

export class ConfigureWebhookService {
  constructor(private webhookConfigRepository: IWebhookConfigRepository) {}

  async saveWebhookConfig(input: {
    tenantId: string;
    url: string;
    secret: string;
  }): Promise<{ success: boolean; error?: string; config?: WebhookConfig }> {
    if (!input.tenantId || !input.url || typeof input.secret !== 'string' || !input.secret) {
      return {
        success: false,
        error: 'El identificador del tenant, la URL y la clave HMAC son obligatorios'
      };
    }

    // Basic URL validation
    try {
      new URL(input.url);
    } catch {
      return {
        success: false,
        error: 'El formato de la URL no es válido'
      };
    }

    const config: WebhookConfig = {
      id: uuidv4(),
      tenantId: input.tenantId,
      url: input.url,
      secret: input.secret,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await this.webhookConfigRepository.save(config);

    return {
      success: true,
      config
    };
  }

  async updateWebhookConfig(input: {
    configId: string | any;
    tenantId: string;
    url?: string;
    secret?: string;
    active?: boolean;
  }): Promise<{ success: boolean; error?: string; config?: WebhookConfig }> {
    const config = await this.webhookConfigRepository.findById(input.configId);

    if (!config) {
      return {
        success: false,
        error: 'No se encontró la configuración del webhook'
      };
    }

    if (config.tenantId !== input.tenantId) {
      return {
        success: false,
        error: 'El tenant no corresponde a esta configuración'
      };
    }

    if (input.url) {
      try {
        new URL(input.url);
        config.url = input.url;
      } catch {
        return {
          success: false,
          error: 'El formato de la URL no es válido'
        };
      }
    }

    if (input.secret !== undefined) {
      if (typeof input.secret !== 'string' || !input.secret) {
        return {
          success: false,
          error: 'La clave HMAC no puede estar vacía'
        };
      }
      config.secret = input.secret;
    }

    if (!config.secret) {
      return {
        success: false,
        error: 'La configuración del webhook requiere una clave HMAC'
      };
    }

    if (input.active !== undefined) {
      config.active = input.active;
    }

    config.updatedAt = new Date();
    await this.webhookConfigRepository.update(config);

    return {
      success: true,
      config
    };
  }
}
