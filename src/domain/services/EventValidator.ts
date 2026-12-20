import { Event, ShipmentStatus, STATE_TRANSITIONS, TERMINAL_STATES } from '../entities/Event';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class EventValidator {
  static validateEventCreation(event: Partial<Event>): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!event.eventId) {
      errors.push('El campo eventId es obligatorio');
    } else if (typeof event.eventId !== 'string' || !UUID_PATTERN.test(event.eventId)) {
      errors.push('El campo eventId debe ser un UUID válido');
    }
    if (!event.tenantId) errors.push('El campo tenantId es obligatorio');
    if (!event.shipmentId) errors.push('El campo shipmentId es obligatorio');
    if (!event.status) errors.push('El campo status es obligatorio');
    if (!Object.values(ShipmentStatus).includes(event.status as ShipmentStatus)) {
      errors.push(`El campo status debe ser uno de: ${Object.values(ShipmentStatus).join(', ')}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  static isValidTransition(
    currentStatus: ShipmentStatus,
    newStatus: ShipmentStatus
  ): boolean {
    if (TERMINAL_STATES.has(currentStatus)) {
      return false;
    }

    return STATE_TRANSITIONS[currentStatus].includes(newStatus);
  }

  static validateStateTransition(
    currentStatus: ShipmentStatus,
    newStatus: ShipmentStatus
  ): {
    valid: boolean;
    error?: string;
  } {
    if (TERMINAL_STATES.has(currentStatus)) {
      return {
        valid: false,
        error: `No se puede cambiar desde el estado terminal ${currentStatus}`
      };
    }

    if (!this.isValidTransition(currentStatus, newStatus)) {
      const allowedStates = STATE_TRANSITIONS[currentStatus];
      return {
        valid: false,
        error: `Transición no válida de ${currentStatus} a ${newStatus}. Estados permitidos: ${allowedStates.join(', ')}`
      };
    }

    return { valid: true };
  }
}
