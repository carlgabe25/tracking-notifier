import { Request, Response } from 'express';
import { ConfigureWebhookService } from '../../../application/services/ConfigureWebhookService';
import { IWebhookConfigRepository } from '../../../ports/IWebhookConfigRepository';
import { logger } from '../../../infrastructure/logger/logger';

function getTenantIdFromHeader(header: string | string[] | undefined): string | null {
  if (Array.isArray(header) && header.length > 0) {
    return header[0];
  }
  if (typeof header === 'string') {
    return header;
  }
  return null;
}

type TenantHeaderGetter = (h: string | string[] | undefined) => string | null;
const getTenantIdFromHeader2: TenantHeaderGetter = (header) => {
  if (Array.isArray(header) && header.length > 0) {
    return header[0];
  }
  if (typeof header === 'string') {
    return header;
  }
  return null;
}

export class WebhookController {
  constructor(
    private configureWebhookService: ConfigureWebhookService,
    private webhookConfigRepository: IWebhookConfigRepository
  ) {}

  async configureWebhook(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = getTenantIdFromHeader2(req.headers['x-tenant-id']) as string;
      const { url, secret } = req.body;

      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: 'Falta el encabezado obligatorio: X-Tenant-Id'
        });
        return;
      }

      logger.info({ tenantId, url }, 'Configurando el webhook');

      const result = await this.configureWebhookService.saveWebhookConfig({
        tenantId,
        url,
        secret
      });

      if (!result.success) {
        res.status(400).json({
          success: false,
          error: result.error
        });
        return;
      }

      res.status(201).json({
        success: true,
        webhook: {
          id: result.config!.id,
          url: result.config!.url,
          active: result.config!.active,
          createdAt: result.config!.createdAt
        }
      });
    } catch (error) {
      logger.error(error, 'Error al configurar el webhook');
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  async listWebhooks(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = getTenantIdFromHeader2(req.headers['x-tenant-id']) as string;

      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: 'Falta el encabezado obligatorio: X-Tenant-Id'
        });
        return;
      }

      logger.info({ tenantId }, 'Listando los webhooks');

      const webhooks = await this.webhookConfigRepository.findByTenantId(tenantId);

      res.status(200).json({
        success: true,
        webhooks: webhooks.map((w: any) => ({
          id: w.id,
          url: w.url,
          active: w.active,
          createdAt: w.createdAt,
          updatedAt: w.updatedAt
        }))
      });
    } catch (error) {
      logger.error(error, 'Error al listar los webhooks');
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  async updateWebhook(req: Request, res: Response): Promise<void> {
    try {
      const header = req.headers['x-tenant-id'];
      const rawTenantId = getTenantIdFromHeader2(header);
      
      if (!rawTenantId) {
        res.status(400).json({
          success: false,
          error: 'Falta el encabezado obligatorio: X-Tenant-Id'
        });
        return;
      }

      const tenantId: string = rawTenantId;
      const { configId } = req.params;
      const { url, secret, active } = req.body;

      logger.info({ tenantId, configId: configId as string }, 'Actualizando el webhook');

      const result = await this.configureWebhookService.updateWebhookConfig({
        configId,
        tenantId,
        url,
        secret,
        active
      });

      if (!result.success) {
        res.status(400).json({
          success: false,
          error: result.error
        });
        return;
      }

      res.status(200).json({
        success: true,
        webhook: {
          id: result.config!.id,
          url: result.config!.url,
          active: result.config!.active,
          updatedAt: result.config!.updatedAt
        }
      });
    } catch (error) {
      logger.error(error, 'Error al actualizar el webhook');
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}
