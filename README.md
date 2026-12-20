# Tracking Notifier Microservice

Una solución de microservicios **multi-tenant** con Express + TypeScript + PostgreSQL que recibe eventos de cambios de estado de guías de envío y notifica a los clientes mediante webhooks.

## Características

- **Arquitectura Hexagonal**: Separación clara entre dominio, aplicación, adaptadores e infraestructura
- **Multi-Tenancy**: Isolamiento de datos por tenant mediante header `X-Tenant-Id`
- **Idempotencia**: Eventos duplicados (mismo `eventId`) se procesan una única vez
- **State Machine**: Validación de transiciones de estado (CREADA → EN_RUTA → ENTREGADA/DEVUELTA)
- **Notificaciones Asincrónicas**: Queue de notificaciones con retry exponencial (5 intentos max)
- **Logging Estructurado**: Pino para logs JSON sin PII
- **TypeScript Strict**: Type-safe en todo el código
- **Docker Compose**: Stack local listo para desarrollo (PostgreSQL + app + webhook-sink)

## Stack Tecnológico

- **Runtime**: Node.js 20+
- **Framework**: Express 5.x
- **Lenguaje**: TypeScript 7.x (strict mode)
- **Base de Datos**: PostgreSQL 16
- **HTTP Client**: Axios
- **Logging**: Pino + Pino-Pretty
- **Testing**: Jest + ts-jest
- **CLI**: tsx (para desarrollo)

## Requisitos Previos

- Node.js 20+
- npm 10+
- PostgreSQL 16+ (o Docker + Docker Compose)
- Git

## Instalación

```bash
# Clonar repositorio
git clone <repo-url>
cd tracking-notifier-practice

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de BD
```

## Configuración del Entorno

### Desarrollo Local (con PostgreSQL local)

```bash
# .env
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tracking_notifier_db
DB_USER=tracking_user
DB_PASSWORD=random_tracking_password_123
LOG_LEVEL=info
```

### Con Docker Compose

```bash
# Compilar TypeScript y construir/levantar el stack
npm run build
docker compose up -d --build

# La aplicación está disponible en http://localhost:3000
# PostgreSQL en localhost:5432
# Webhook de prueba en http://localhost:8080

# Ver las solicitudes que recibe el webhook
docker compose logs -f webhook-sink
```

El receptor de prueba imprime método, ruta, cabeceras y cuerpo de cada solicitud en los logs del contenedor. Si ejecutas la aplicación con `npm run dev` en el host, configura el webhook como `http://localhost:8080/`; si ejecutas la aplicación en Docker Compose, usa `http://webhook-sink:8080/`.

## Scripts

```bash
# Desarrollo con recompilación automática
npm run dev

# Compilar TypeScript
npm run build

# Iniciar servidor compilado
npm start

# Ejecutar tests unitarios
npm test

# Ejecutar prueba de integración contra PostgreSQL real
docker compose up -d postgres
npm run test:integration

# Tests en modo watch
npm run test:watch
```

La prueba de integración usa la conexión configurada en `.env`, escribe eventos con identificadores únicos y elimina sus registros al finalizar. Requiere PostgreSQL disponible en `DB_HOST` y `DB_PORT`.

## Estructura del Proyecto

```
src/
├── domain/                      # Lógica de negocio pura
│   ├── entities/               # Modelos de dominio (Event, Notification)
│   ├── services/               # Lógica de validación (EventValidator)
│   └── value-objects/          # Value objects (ej: Status)
├── application/                 # Casos de uso
│   └── services/               # RegisterEventService, GetShipmentHistoryService, ConfigureWebhookService
├── adapters/                    # Adaptadores (implementaciones)
│   ├── http/                   # Controladores Express
│   │   └── controllers/
│   ├── persistence/            # Repositorios PostgreSQL
│   └── notifications/          # Servicio de webhooks + queue
├── ports/                       # Interfaces/puertos
│   └── I*Repository.ts         # Contratos
├── infrastructure/              # Configuración e inicialización
│   ├── database/               # Pool de conexiones, migraciones
│   ├── logger/                 # Pino logger
│   └── config/                 # Env, config
└── index.ts                     # Punto de entrada

tests/
├── unit/                        # Tests unitarios (dominio)
└── integration/                 # Tests de integración (opcional)
```

## API Endpoints

### 1. Registrar Evento (POST /events)

```bash
curl -X POST http://localhost:3000/events \
  -H "X-Tenant-Id: tenant-123" \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "550e8400-e29b-41d4-a716-446655440000",
    "shipmentId": "ship-456",
    "status": "CREADA",
    "metadata": {
      "carrier": "FedEx",
      "origin": "Bogotá"
    }
  }'
```

**Respuesta (201 Created)**:
```json
{
  "success": true,
  "event": {
    "id": "uuid-xxx",
    "eventId": "550e8400-e29b-41d4-a716-446655440000",
    "shipmentId": "ship-456",
    "status": "CREADA",
    "fechaEvento": "2024-12-19T10:00:00.000Z"
  }
}
```

`fechaEvento` se genera en el servidor al registrar el evento; no es necesario enviarla en el cuerpo de la solicitud.

**Errores**:
- `400 Bad Request`: Validación fallida (incluido un `eventId` que no sea UUID) o transición inválida
- `500 Internal Server Error`: Error del servidor

### 2. Obtener Historial de Guía (GET /history/:shipmentId)

```bash
curl -H "X-Tenant-Id: tenant-123" \
  http://localhost:3000/history/ship-456
```

**Respuesta (200 OK)**:
```json
{
  "success": true,
  "events": [
    {
      "id": "uuid-1",
      "eventId": "550e8400-e29b-41d4-a716-446655440000",
      "shipmentId": "ship-456",
      "status": "CREADA",
      "metadata": {...},
      "fechaEvento": "2024-12-19T10:00:00.000Z"
    },
    {
      "id": "uuid-2",
      "eventId": "550e8400-e29b-41d4-a716-446655440001",
      "shipmentId": "ship-456",
      "status": "EN_RUTA",
      "fechaEvento": "2024-12-19T11:00:00.000Z"
    }
  ]
}
```

### 3. Configurar Webhook (POST /webhook-config)

```bash
curl -X POST http://localhost:3000/webhook-config \
  -H "X-Tenant-Id: tenant-123" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://your-domain.com/webhooks/tracking",
    "secret": "<secreto-aleatorio-de-al-menos-32-bytes>"
  }'
```

El campo `secret` es obligatorio al crear el webhook. Genera una clave aleatoria de al menos 32 bytes y configura el mismo valor en el receptor. No se devuelve en las respuestas; al actualizar el webhook, puedes enviar una nueva clave para rotarla. Los webhooks existentes deben recibir una clave con `PUT` antes de poder entregar notificaciones firmadas.

**Respuesta (201 Created)**:
```json
{
  "success": true,
  "webhook": {
    "id": "uuid-webhook-id",
    "url": "https://your-domain.com/webhooks/tracking",
    "active": true,
    "createdAt": "2024-12-19T10:00:00Z"
  }
}
```

### 4. Listar Webhooks (GET /webhook-config)

```bash
curl -H "X-Tenant-Id: tenant-123" \
  http://localhost:3000/webhook-config
```

### 5. Actualizar Webhook (PUT /webhook-config/:configId)

```bash
curl -X PUT http://localhost:3000/webhook-config/webhook-uuid \
  -H "X-Tenant-Id: tenant-123" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://new-domain.com/webhooks",
    "secret": "<nueva-clave-aleatoria>",
    "active": false
  }'
```

Cada solicitud enviada incluye `X-Webhook-Signature: sha256=<hex>`. La firma es HMAC-SHA256 de los bytes UTF-8 del cuerpo JSON exacto enviado. El receptor debe verificarla con su clave antes de procesar el cuerpo; no debe volver a serializar el JSON para calcular la firma.

### 6. Health Check (GET /health)

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

## Reglas de Validación

### Estados y Transiciones

```
CREADA ──→ EN_RUTA ──→ ENTREGADA (terminal)
           ↓
         DEVUELTA (terminal)
```

**Terminal states** (no hay transiciones de salida): ENTREGADA, DEVUELTA

### Requisitos de Request

- **X-Tenant-Id header**: REQUERIDO en todas las llamadas (isolamiento multi-tenant)
- **eventId**: Único por tenant (garantiza idempotencia)
- **shipmentId**: Identifica la guía
- **status**: Uno de CREADA, EN_RUTA, ENTREGADA, DEVUELTA

## Proceso de Notificación

1. **POST /events** recibe un evento y lo valida
2. **Repositorio de eventos** guarda el evento en PostgreSQL
3. **Búsqueda de webhooks activos** para el tenant
4. **Creación de notifications** pendientes (una por webhook)
5. **NotificationQueue** procesa cada 10 segundos:
   - Busca notificaciones con `nextRetryAt <= NOW()`
   - Envía webhook con timeout de 5 segundos
   - Registra intento
   - Si éxito: marca como `delivered`
   - Si fallo y intentos < 5: agenda próximo retry con backoff exponencial
   - Si fallo y intentos >= 5: marca como `failed`

### Backoff Exponencial

```
Intento 1 (fallo): retry en 5 segundos
Intento 2 (fallo): retry en 10 segundos
Intento 3 (fallo): retry en 20 segundos
Intento 4 (fallo): retry en 40 segundos
Intento 5 (fallo): retry en 80 segundos
Intento 6+: Max retries alcanzado → permanente fallo
```

## Base de Datos - Esquema

### Tabla: events
```sql
CREATE TABLE events (
  id UUID PRIMARY KEY,
  event_id VARCHAR(255) NOT NULL,
  tenant_id VARCHAR(255) NOT NULL,
  shipment_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  UNIQUE(tenant_id, event_id)
);

-- Índices para performance
CREATE INDEX idx_events_tenant_shipment ON events(tenant_id, shipment_id);
CREATE INDEX idx_events_tenant_eventid ON events(tenant_id, event_id);
```

### Tabla: webhook_configs
```sql
CREATE TABLE webhook_configs (
  id UUID PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  secret TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_webhook_configs_tenant_active ON webhook_configs(tenant_id, active);
```

### Tabla: notifications
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  tenant_id VARCHAR(255) NOT NULL,
  event_id VARCHAR(255) NOT NULL,
  webhook_config_id UUID NOT NULL REFERENCES webhook_configs(id),
  status VARCHAR(50) NOT NULL,
  next_retry_at TIMESTAMP WITH TIME ZONE,
  failed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_notifications_tenant_status ON notifications(tenant_id, status);
CREATE INDEX idx_notifications_next_retry ON notifications(next_retry_at) WHERE status = 'pending';
```

### Tabla: notification_attempts
```sql
CREATE TABLE notification_attempts (
  id UUID PRIMARY KEY,
  notification_id UUID NOT NULL REFERENCES notifications(id),
  attempt_number INTEGER NOT NULL,
  status VARCHAR(50) NOT NULL,
  error TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_notification_attempts_notification ON notification_attempts(notification_id);
```

## Testing

### Unit Tests

```bash
npm test
```

Ejecuta tests del dominio (EventValidator) sin dependencias externas.

### Integration Tests (Próximos)

Cobertura planeada:
- Flujo completo: POST /events → validación → guardado → notificación
- Idempotencia: Mismo eventId no duplica
- State machine: Transiciones válidas/inválidas
- Webhooks: Retry exponencial, fallos, éxito

## Decisiones de Arquitectura (ADR-001)

### Notificaciones Asincrónicas

**Decisión**: Queue procesada en memoria con intervalo de polling

**Rationale**:
- No bloquea la respuesta POST /events
- Garantiza entrega eventual (retry exponencial)
- Fácil de debugear localmente sin Redis/RabbitMQ
- Escalable para 100s de webhooks/segundo

**Alternativas Consideradas**:
- Redis Queue: Más complejo, necesita Redis externo
- Event-driven (Kafka): Overkill para esta fase
- Synchronous: No cumple requerimiento "casi en tiempo real"

### Idempotencia

**Implementación**: UNIQUE(tenant_id, event_id) en tabla eventos + búsqueda previa

**Benefit**: Mismo eventId en request duplicado → retorna evento existente sin error

### Multi-Tenancy

**Patrón**: Row-level security mediante tenant_id en cada tabla

**Garantía**: Query siempre incluye `WHERE tenant_id = ?`

## Logging

Formato JSON estructurado con Pino:

```json
{
  "level": 30,
  "time": "2024-12-19T10:00:00.000Z",
  "pid": 1234,
  "hostname": "app-server",
  "tenantId": "tenant-123",
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "msg": "Registering event"
}
```

No se loguean datos sensibles (passwords, tokens).

## Próximos Pasos

- [x] Implementar HMAC signature en payload de webhooks
- [ ] Agregar OpenAPI/Swagger spec
- [ ] OpenTelemetry metrics a Datadog
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Rate limiting por tenant
- [ ] Query builder para analytics (eventos por tenant, tasa de entrega, etc.)
- [ ] GraphQL subscription para webhooks en tiempo real

## Troubleshooting

### "ECONNREFUSED 127.0.0.1:5432"
- PostgreSQL no está corriendo
- Solución: Usar `docker compose up postgres` o iniciar PostgreSQL local

### "Failed to connect to database"
- Credenciales incorrectas en .env
- Solución: Verificar DB_HOST, DB_USER, DB_PASSWORD

### "Webhook delivery failed"
- El endpoint del webhook está down o rechaza la conexión
- Solución: Verificar URL, revisar logs del servidor del cliente

### Tests fallan
- Variables de entorno no configuradas
- Solución: `cp .env.example .env` y verificar DB_* variables

## Créditos

Desarrollado con:
- Copilot SDK en VS Code
- Arquitectura Hexagonal
- Domain-Driven Design (DDD)
- Test-Driven Development (TDD)

## Licencia

MIT
