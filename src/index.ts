import express, { Express } from 'express';
import { pool, initializeDatabase } from './infrastructure/database/connection';
import { logger } from './infrastructure/logger/logger';
import { EventController } from './adapters/http/controllers/EventController';
import { HistoryController } from './adapters/http/controllers/HistoryController';
import { WebhookController } from './adapters/http/controllers/WebhookController';
import { PostgresEventRepository } from './adapters/persistence/PostgresEventRepository';
import { PostgresWebhookConfigRepository } from './adapters/persistence/PostgresWebhookConfigRepository';
import { PostgresNotificationRepository } from './adapters/persistence/PostgresNotificationRepository';
import { RegisterEventService } from './application/services/RegisterEventService';
import { GetShipmentHistoryService } from './application/services/GetShipmentHistoryService';
import { ConfigureWebhookService } from './application/services/ConfigureWebhookService';
import { HttpNotificationService } from './adapters/notifications/HttpNotificationService';
import { NotificationQueue } from './adapters/notifications/NotificationQueue';

export async function createApp(): Promise<{ app: Express; notificationQueue: NotificationQueue }> {
  const app = express();

  // Middleware
  app.use(express.json());

  // Initialize database
  await initializeDatabase();

  // Repositories
  const eventRepository = new PostgresEventRepository(pool);
  const webhookConfigRepository = new PostgresWebhookConfigRepository(pool);
  const notificationRepository = new PostgresNotificationRepository(pool);

  // Services
  const registerEventService = new RegisterEventService(
    eventRepository,
    notificationRepository,
    webhookConfigRepository
  );
  const getShipmentHistoryService = new GetShipmentHistoryService(eventRepository);
  const configureWebhookService = new ConfigureWebhookService(webhookConfigRepository);
  const httpNotificationService = new HttpNotificationService();

  // Notification queue
  const notificationQueue = new NotificationQueue(
    notificationRepository,
    webhookConfigRepository,
    httpNotificationService,
    eventRepository
  );

  // Controllers
  const eventController = new EventController(registerEventService);
  const historyController = new HistoryController(getShipmentHistoryService);
  const webhookController = new WebhookController(configureWebhookService, webhookConfigRepository);

  // Routes
  app.post('/events', (req, res) => eventController.registerEvent(req, res));
  app.get('/history/:shipmentId', (req, res) => historyController.getShipmentHistory(req, res));
  app.post('/webhook-config', (req, res) => webhookController.configureWebhook(req, res));
  app.get('/webhook-config', (req, res) => webhookController.listWebhooks(req, res));
  app.put('/webhook-config/:configId', (req, res) => webhookController.updateWebhook(req, res));

  // Health check
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return { app, notificationQueue };
}

export async function startServer(): Promise<void> {
  try {
    const { app, notificationQueue } = await createApp();
    const port = parseInt(process.env.PORT || '3000', 10);

    // Start notification queue processor
    notificationQueue.start();

    app.listen(port, () => {
      logger.info(`Servidor escuchando en el puerto ${port}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('Se recibió SIGTERM; cerrando el servidor de forma controlada');
      notificationQueue.stop();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('Se recibió SIGINT; cerrando el servidor de forma controlada');
      notificationQueue.stop();
      process.exit(0);
    });
  } catch (error) {
    logger.error(error, 'No se pudo iniciar el servidor');
    process.exit(1);
  }
}

if (require.main === module) {
  void startServer();
}
