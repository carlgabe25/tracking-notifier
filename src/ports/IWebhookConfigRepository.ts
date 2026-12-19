import { WebhookConfig } from '../domain/entities/Notification';

export interface IWebhookConfigRepository {
  save(config: WebhookConfig): Promise<void>;
  findByTenantId(tenantId: string): Promise<WebhookConfig[]>;
  findActiveByTenantId(tenantId: string): Promise<WebhookConfig[]>;
  findById(id: string): Promise<WebhookConfig | null>;
  update(config: WebhookConfig): Promise<void>;
  delete(id: string): Promise<void>;
}
