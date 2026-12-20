import { Request, Response } from 'express';
import { RegisterEventService } from '../../../application/services/RegisterEventService';
import { logger } from '../../../infrastructure/logger/logger';

export class EventController {
  constructor(private registerEventService: RegisterEventService) {}

  async registerEvent(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: 'Falta el encabezado obligatorio: X-Tenant-Id'
        });
        return;
      }

      const { eventId, shipmentId, status, metadata } = req.body;

      logger.info(
        { tenantId, eventId, shipmentId, status },
        'Registrando evento'
      );

      const result = await this.registerEventService.execute({
        eventId,
        tenantId,
        shipmentId,
        status,
        metadata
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
        event: {
          id: result.event!.id,
          eventId: result.event!.eventId,
          shipmentId: result.event!.shipmentId,
          status: result.event!.status,
          fechaEvento: result.event!.createdAt.toISOString()
        }
      });
    } catch (error) {
      logger.error(error, 'Error al registrar el evento');
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}
