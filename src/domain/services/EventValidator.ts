import { Event, ShipmentStatus, STATE_TRANSITIONS, TERMINAL_STATES } from '../entities/Event';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class EventValidator {
  static validateEventCreation(event: Partial<Event>): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!event.eventId) {
      errors.push('eventId is required');
    } else if (typeof event.eventId !== 'string' || !UUID_PATTERN.test(event.eventId)) {
      errors.push('eventId must be a valid UUID');
    }
    if (!event.tenantId) errors.push('tenantId is required');
    if (!event.shipmentId) errors.push('shipmentId is required');
    if (!event.status) errors.push('status is required');
    if (!Object.values(ShipmentStatus).includes(event.status as ShipmentStatus)) {
      errors.push(`status must be one of ${Object.values(ShipmentStatus).join(', ')}`);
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
        error: `Cannot transition from terminal state ${currentStatus}`
      };
    }

    if (!this.isValidTransition(currentStatus, newStatus)) {
      const allowedStates = STATE_TRANSITIONS[currentStatus];
      return {
        valid: false,
        error: `Invalid transition from ${currentStatus} to ${newStatus}. Allowed states: ${allowedStates.join(', ')}`
      };
    }

    return { valid: true };
  }
}
