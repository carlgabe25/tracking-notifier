# Instrucciones de Copilot

## Contexto del proyecto

- Microservicio multi-tenant para registrar eventos de envíos y notificar cambios mediante webhooks.
- Usa Node.js, TypeScript en modo estricto, Express y PostgreSQL.
- Sigue una arquitectura hexagonal: `domain`, `application`, `adapters`, `ports` e `infrastructure`.
- Mantén la lógica de negocio en el dominio o los casos de uso; los controladores HTTP deben traducir entre Express y esos casos de uso.

## Convenciones de implementación

- Mantén los cambios acotados y sigue los patrones existentes.
- Conserva la seguridad de tipos y las interfaces de los puertos; evita `any` y conversiones de tipos innecesarias.
- No cambies contratos externos por traducir mensajes: conserva nombres de propiedades JSON, nombres de headers (por ejemplo, `X-Tenant-Id`), rutas, códigos HTTP, estados, identificadores y nombres de columnas.
- No incluyas secretos ni datos sensibles en el código o en los logs.
- No edites `dist/` ni `node_modules/`; son contenido generado o dependencias.

## Idioma de los mensajes

- Escribe en español todos los mensajes que la aplicación presenta o registra: errores HTTP, validaciones, logs, mensajes de servicios y notificaciones.
- Mantén en su forma original los identificadores y valores técnicos que formen parte del contrato, como `eventId`, códigos HTTP, nombres de estados y códigos de error de dependencias.
- No expongas directamente al cliente mensajes arbitrarios en inglés provenientes de dependencias. Devuelve un mensaje claro en español y conserva el error original en los logs estructurados cuando sea necesario para diagnosticarlo.
- Si cambias un mensaje comprobado por una prueba, actualiza la expectativa correspondiente.

## Validación

- Ejecuta `npm test` para las pruebas unitarias.
- Ejecuta `npm run build` para comprobar los tipos y compilar TypeScript.
- Las pruebas de integración requieren PostgreSQL; ejecútalas solo cuando el entorno esté configurado.
