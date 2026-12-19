export interface Event {
  id: string;
  eventId: string;
  tenantId: string;
  shipmentId: string;
  status: ShipmentStatus;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export enum ShipmentStatus {
  CREADA = 'CREADA',
  EN_RUTA = 'EN_RUTA',
  ENTREGADA = 'ENTREGADA',
  DEVUELTA = 'DEVUELTA'
}

export const TERMINAL_STATES = new Set([
  ShipmentStatus.ENTREGADA,
  ShipmentStatus.DEVUELTA
]);

export const STATE_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  [ShipmentStatus.CREADA]: [ShipmentStatus.EN_RUTA],
  [ShipmentStatus.EN_RUTA]: [ShipmentStatus.ENTREGADA, ShipmentStatus.DEVUELTA],
  [ShipmentStatus.ENTREGADA]: [],
  [ShipmentStatus.DEVUELTA]: []
};
