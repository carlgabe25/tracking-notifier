import { EventValidator } from '../../src/domain/services/EventValidator';
import { ShipmentStatus } from '../../src/domain/entities/Event';

describe('EventValidator', () => {
  describe('validateEventCreation', () => {
    it('should validate a correct event creation', () => {
      const result = EventValidator.validateEventCreation({
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        tenantId: 'tenant-1',
        shipmentId: 'ship-456',
        status: ShipmentStatus.CREADA
      });

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail if eventId is missing', () => {
      const result = EventValidator.validateEventCreation({
        tenantId: 'tenant-1',
        shipmentId: 'ship-456',
        status: ShipmentStatus.CREADA
      });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('El campo eventId es obligatorio');
    });

    it('should fail if eventId is not a UUID', () => {
      const result = EventValidator.validateEventCreation({
        eventId: 'evt-123',
        tenantId: 'tenant-1',
        shipmentId: 'ship-456',
        status: ShipmentStatus.CREADA
      });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('El campo eventId debe ser un UUID válido');
    });

    it('should fail if status is invalid', () => {
      const result = EventValidator.validateEventCreation({
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        tenantId: 'tenant-1',
        shipmentId: 'ship-456',
        status: 'INVALID_STATUS' as any
      });

      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('El campo status debe ser uno de:'))).toBe(true);
    });
  });

  describe('validateStateTransition', () => {
    it('should allow CREADA -> EN_RUTA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.CREADA,
        ShipmentStatus.EN_RUTA
      );

      expect(result.valid).toBe(true);
    });

    it('should allow EN_RUTA -> ENTREGADA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.EN_RUTA,
        ShipmentStatus.ENTREGADA
      );

      expect(result.valid).toBe(true);
    });

    it('should allow EN_RUTA -> DEVUELTA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.EN_RUTA,
        ShipmentStatus.DEVUELTA
      );

      expect(result.valid).toBe(true);
    });

    it('should not allow CREADA -> ENTREGADA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.CREADA,
        ShipmentStatus.ENTREGADA
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Transición no válida');
    });

    it('should not allow transition from terminal state ENTREGADA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.ENTREGADA,
        ShipmentStatus.DEVUELTA
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('estado terminal');
    });

    it('should not allow transition from terminal state DEVUELTA', () => {
      const result = EventValidator.validateStateTransition(
        ShipmentStatus.DEVUELTA,
        ShipmentStatus.CREADA
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('estado terminal');
    });
  });
});
