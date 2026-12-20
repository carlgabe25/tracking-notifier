import { Request, Response } from 'express';
import { GetShipmentHistoryService } from '../../../application/services/GetShipmentHistoryService';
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

export class HistoryController {
  constructor(private getShipmentHistoryService: GetShipmentHistoryService) {}

  async getShipmentHistory(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = getTenantIdFromHeader2(req.headers['x-tenant-id']) as string;
      
      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: 'Falta el encabezado obligatorio: X-Tenant-Id'
        });
        return;
      }

      const shipmentIdVar = req.params.shipmentId;

      logger.info(
        { tenantId, shipmentId: shipmentIdVar as string },
        'Consultando el historial de envíos'
      );

      const result = await this.getShipmentHistoryService.execute({
        tenantId,
        shipmentId: shipmentIdVar as string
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
        events: result.events
      });
    } catch (error) {
      logger.error(error, 'Error al consultar el historial de envíos');
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}
