import { IEventRepository } from '../../ports/IEventRepository';

export class GetShipmentHistoryService {
  constructor(private eventRepository: IEventRepository) {}

  async execute(input: {
    tenantId: string;
    shipmentId: string;
  }): Promise<{
    success: boolean;
    error?: string;
    events?: any[];
  }> {
    if (!input.tenantId || !input.shipmentId) {
      return {
        success: false,
        error: 'Los campos tenantId y shipmentId son obligatorios'
      };
    }

    const events = await this.eventRepository.findByShipmentId(
      input.tenantId,
      input.shipmentId
    );

    return {
      success: true,
      events: events.map((e: any) => ({
        id: e.id,
        eventId: e.eventId,
        shipmentId: e.shipmentId,
        status: e.status,
        metadata: e.metadata,
        fechaEvento: e.createdAt.toISOString()
      }))
    };
  }
}
