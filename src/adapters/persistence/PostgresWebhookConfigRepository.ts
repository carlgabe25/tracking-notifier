import { Pool } from 'pg';
import { WebhookConfig } from '../../domain/entities/Notification';
import { IWebhookConfigRepository } from '../../ports/IWebhookConfigRepository';

export class PostgresWebhookConfigRepository implements IWebhookConfigRepository {
  constructor(private pool: Pool) {}

  async save(config: WebhookConfig): Promise<void> {
    await this.pool.query(
      `INSERT INTO webhook_configs (id, tenant_id, url, secret, active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [config.id, config.tenantId, config.url, config.secret, config.active, config.createdAt, config.updatedAt]
    );
  }

  async findByTenantId(tenantId: string): Promise<WebhookConfig[]> {
    const result = await this.pool.query(
      `SELECT * FROM webhook_configs WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [tenantId]
    );

    return result.rows.map((row) => this.mapRowToConfig(row));
  }

  async findActiveByTenantId(tenantId: string): Promise<WebhookConfig[]> {
    const result = await this.pool.query(
      `SELECT * FROM webhook_configs WHERE tenant_id = $1 AND active = true ORDER BY created_at DESC`,
      [tenantId]
    );

    return result.rows.map((row) => this.mapRowToConfig(row));
  }

  async findById(id: string): Promise<WebhookConfig | null> {
    const result = await this.pool.query(`SELECT * FROM webhook_configs WHERE id = $1`, [id]);

    if (result.rows.length === 0) return null;

    return this.mapRowToConfig(result.rows[0]);
  }

  async update(config: WebhookConfig): Promise<void> {
    await this.pool.query(
      `UPDATE webhook_configs SET url = $1, secret = $2, active = $3, updated_at = $4 WHERE id = $5`,
      [config.url, config.secret, config.active, config.updatedAt, config.id]
    );
  }

  async delete(id: string): Promise<void> {
    await this.pool.query(`DELETE FROM webhook_configs WHERE id = $1`, [id]);
  }

  private mapRowToConfig(row: any): WebhookConfig {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      url: row.url,
      secret: row.secret ?? null,
      active: row.active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
