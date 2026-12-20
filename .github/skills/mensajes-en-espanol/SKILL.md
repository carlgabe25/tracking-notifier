---
name: mensajes-en-espanol
description: Mantiene en español los mensajes visibles y operativos de la aplicación Tracking Notifier. Úsala al agregar o modificar errores, validaciones, logs o notificaciones.
---

# Mensajes de la aplicación en español

Aplica esta skill al crear o cambiar mensajes que la aplicación devuelve, muestra o registra.

## Alcance

Revisa los mensajes en todos los puntos donde se producen o propagan:

- Validaciones y reglas del dominio (`src/domain`).
- Casos de uso y servicios de aplicación (`src/application`).
- Respuestas y logs de controladores HTTP (`src/adapters/http`).
- Envío, reintentos y logs de webhooks (`src/adapters/notifications`).
- Inicio del servidor y configuración de infraestructura (`src/index.ts`, `src/infrastructure`).

## Reglas

1. Redacta en español los errores, validaciones, logs y notificaciones.
2. Usa mensajes breves y claros, con lenguaje natural consistente.
3. Conserva exactamente los elementos técnicos del contrato: nombres de campos, propiedades JSON, headers, rutas, estados, códigos HTTP y códigos de error de dependencias.
4. No traduzcas identificadores como `eventId` ni valores de protocolo como `X-Tenant-Id`.
5. No devuelvas mensajes arbitrarios en inglés de una dependencia al cliente. Usa un mensaje claro en español y conserva el error original como dato estructurado del log si hace falta para el diagnóstico.
6. Sigue propagando los errores existentes; no ocultes fallos con respuestas que aparenten éxito.
7. Actualiza las pruebas que comprueban literalmente un mensaje que cambió.

## Verificación

- Busca mensajes de texto en las capas afectadas para detectar otros textos en inglés que deban traducirse.
- Ejecuta `npm test` y `npm run build`.
- Si el cambio afecta una prueba de integración, ejecútala con PostgreSQL configurado.
