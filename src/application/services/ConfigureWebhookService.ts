import { v4 as uuidv4 } from 'uuid';
import { WebhookConfig } from '../../domain/entities/Notification';
import { IWebhookConfigRepository } from '../../ports/IWebhookConfigRepository';

export class ConfigureWebhookService {
  constructor(private webhookConfigRepository: IWebhookConfigRepository) {}

  async saveWebhookConfig(input: {
    tenantId: string;
    url: string;
  }): Promise<{ success: boolean; error?: string; config?: WebhookConfig }> {
    if (!input.tenantId || !input.url) {
      return {
        success: false,
        error: 'tenantId and url are required'
      };
    }

    // Basic URL validation
    try {
      new URL(input.url);
    } catch {
      return {
        success: false,
        error: 'Invalid URL format'
      };
    }

    const config: WebhookConfig = {
      id: uuidv4(),
      tenantId: input.tenantId,
      url: input.url,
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
    active?: boolean;
  }): Promise<{ success: boolean; error?: string; config?: WebhookConfig }> {
    const config = await this.webhookConfigRepository.findById(input.configId);

    if (!config) {
      return {
        success: false,
        error: 'Webhook config not found'
      };
    }

    if (config.tenantId !== input.tenantId) {
      return {
        success: false,
        error: 'Tenant mismatch'
      };
    }

    if (input.url) {
      try {
        new URL(input.url);
        config.url = input.url;
      } catch {
        return {
          success: false,
          error: 'Invalid URL format'
        };
      }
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
