import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

export const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'tracking_notifier_db',
  user: process.env.DB_USER || 'tracking_user',
  password: process.env.DB_PASSWORD || 'password'
});

pool.on('error', (err) => {
  console.error('Error inesperado en una conexión inactiva', err);
});

export async function initializeDatabase(): Promise<void> {
  const client = await pool.connect();

  try {
    // Events table
    await client.query(`
      CREATE TABLE IF NOT EXISTS events (
        id UUID PRIMARY KEY,
        event_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        shipment_id VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL,
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(tenant_id, event_id)
      );
    `);

    // Index for fast lookups
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_tenant_shipment 
      ON events(tenant_id, shipment_id);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_tenant_eventid 
      ON events(tenant_id, event_id);
    `);

    // Webhook configs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS webhook_configs (
        id UUID PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        url TEXT NOT NULL,
        secret TEXT,
        active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      ALTER TABLE webhook_configs
      ADD COLUMN IF NOT EXISTS secret TEXT;
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_webhook_configs_tenant_active 
      ON webhook_configs(tenant_id, active);
    `);

    // Notifications table
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        event_id VARCHAR(255) NOT NULL,
        webhook_config_id UUID NOT NULL REFERENCES webhook_configs(id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL,
        next_retry_at TIMESTAMP WITH TIME ZONE,
        failed_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_tenant_status 
      ON notifications(tenant_id, status);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_next_retry 
      ON notifications(next_retry_at) WHERE status = 'pending';
    `);

    // Notification attempts table
    await client.query(`
      CREATE TABLE IF NOT EXISTS notification_attempts (
        id UUID PRIMARY KEY,
        notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
        attempt_number INTEGER NOT NULL,
        status VARCHAR(50) NOT NULL,
        error TEXT,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_notification_attempts_notification 
      ON notification_attempts(notification_id);
    `);

    console.log('Base de datos inicializada correctamente');
  } finally {
    client.release();
  }
}

export async function closeDatabase(): Promise<void> {
  await pool.end();
}
