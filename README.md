# Mesa de Soporte Tecnológico — Frontend (React + TypeScript)

Aplicación web para la gestión integral de solicitudes de soporte técnico (listado con búsqueda, filtros, ordenamiento, paginación, creación y actualización de estado/responsable), construida bajo **Arquitectura Hexagonal**, **TypeScript estricto** y mecanismos de **resiliencia e idempotencia**.

---

## Despliegue en Vivo (AWS)

El frontend estático sale de un bucket S3 privado en `us-east-2` a través de Amazon CloudFront con Origin Access Control (OAC). La API y PostgreSQL 16 siguen en la instancia EC2 `i-0b350138f5e176275` (`support-request-prod`, IP `18.116.10.5`). El build publicado llama a `/api`; CloudFront reenvía ese prefijo a Nginx en el puerto `80`. El puerto `4000` ya no es público: el security group `sg-04cadd11c64396c6f` solo lo abre a la prefix list `pl-06558ebbba1411a15` (rangos de salida `API_GATEWAY` de `us-east-2`). Amazon API Gateway HTTP API (`yujfwkeaea`) hace de `HTTP_PROXY` hacia `http://18.116.10.5:4000`.

* **Aplicación web (HTTPS):** https://d4wv0dn726zfo.cloudfront.net
* **API REST a través de CloudFront:** https://d4wv0dn726zfo.cloudfront.net/api/support-requests
* **API REST a través de API Gateway (JWT):** https://yujfwkeaea.execute-api.us-east-2.amazonaws.com/production/support-requests
* **Health Check público (API Gateway):** https://yujfwkeaea.execute-api.us-east-2.amazonaws.com/production/health
* **Login y registro (Hosted UI):** https://support-request-352031151246.auth.us-east-2.amazoncognito.com/login?client_id=1npi8us845kqe23bhp96shba6j&response_type=code&scope=openid+email&redirect_uri=https%3A%2F%2Fd4wv0dn726zfo.cloudfront.net%2F
* **Aplicación en la instancia (HTTP):** http://18.116.10.5
* **API REST vía Nginx en la instancia:** http://18.116.10.5/api/support-requests

El stage `production` tiene despliegue automático, throttling de burst `100` y `50` solicitudes por segundo, y access logs en `/aws/apigateway/support-request-http-api` (retención de 14 días). Esos rangos de API Gateway cambian; si el proxy deja de llegar a la instancia, hay que refrescar la prefix list con el `ip-ranges.json` vigente.

El user pool de Cognito `us-east-2_AeGTJV775` usa el email como atributo de login. El app client `1npi8us845kqe23bhp96shba6j` (`support-request-web`) no tiene secret: el flujo programático es SRP (`ALLOW_USER_SRP_AUTH`) y la Hosted UI usa el grant de código de autorización con PKCE (`openid` y `email`). La contraseña exige 12 caracteres con mayúsculas, minúsculas, números y símbolos, y el MFA con aplicación de autenticación está activo. El autorizador JWT `cognito-jwt` protege `ANY /` y `ANY /{proxy+}`. `ANY /health` queda sin autorizador. Las peticiones protegidas envían `Authorization: Bearer` con el ID token o el access token de ese client. El emisor es `https://cognito-idp.us-east-2.amazonaws.com/us-east-2_AeGTJV775`. Los callbacks registrados son `https://d4wv0dn726zfo.cloudfront.net` y `http://localhost:5173`. El build publicado sigue llamando a `/api` en CloudFront, que no adjunta ese token.

El bucket `support-request-frontend-352031151246` tiene Block Public Access, cifrado SSE-S3 y static website hosting con `index.html`. CloudFront (`EKNSV974I6N5X`, OAC `E2KU09N7TPPYKF`) usa el endpoint REST del bucket, no el endpoint de website: OAC no firma ese endpoint, y el acceso público directo responde `403`. La política del bucket admite `s3:GetObject` solo desde `cloudfront.amazonaws.com`, condicionado al ARN de esta distribución y al proyecto. HTTP redirige a HTTPS. El certificado es el predeterminado de `*.cloudfront.net`; el proyecto no tiene dominio ni certificado en ACM.

Listado en vivo contra la API REST, con la semilla de PostgreSQL y la solicitud de verificación `req-879b4a52`:

![Mesa de Soporte Tecnológico desplegada en AWS EC2](docs/screenshots/live-aws.png)

### Repositorios Relacionados

* **Frontend (`support-request-app`):** https://github.com/katquinteroto/support-request-app
* **Backend (`support-request-api`):** https://github.com/katquinteroto/support-request-api

---

## Stack Tecnológico

* **Core:** React 19 + TypeScript (modo estricto: `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`)
* **Build & Tooling:** Vite + ESLint (reglas de fronteras arquitectónicas y complejidad)
* **Testing:** Vitest + Testing Library (`@testing-library/react`, `@testing-library/user-event`)
* **Base de Datos & Cloud (Entregables):** PostgreSQL (`database/`) y arquitectura de despliegue AWS (`docs/`)

---

## Instalación y Ejecución

### 1. Instalar dependencias

```bash
npm install
```

### 2. Variables de entorno (opcional)

Por defecto la aplicación inicia en modo Mock en memoria con latencia simulada para probar todos los flujos de forma autónoma. Para conectarla a un backend REST:

```bash
cp .env.example .env
```

```bash
# Configurar en .env:
# VITE_USE_MOCK=false
# VITE_API_BASE_URL=https://api.ejemplo.com/v1
```

### 3. Comandos disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo local con Vite |
| `npm test` | Ejecuta la suite completa de pruebas unitarias y de integración con Vitest |
| `npm run build` | Verifica tipos (`tsc -b`) y genera el paquete optimizado en `dist/` |
| `npm run lint` | Ejecuta análisis estático y validación de fronteras de capas con ESLint |
| `npm run audit` | Ejecuta el script automatizado de auditoría de arquitectura, tipos y entregables |

---

## Estructura del Proyecto

```text
├── database/
│   ├── schema.sql                  # Esquema relacional PostgreSQL, triggers e índices
│   └── queries.sql                 # 5 consultas analíticas y operativas (SLA, MTTR, MoM)
├── docs/
│   └── architecture.md             # Arquitectura Hexagonal, diagrama AWS (Mermaid) y ADRs
├── src/
│   ├── domain/                     # Entidades, máquinas de estado, errores y validadores puros
│   ├── application/                # Puerto SupportRequestPort y casos de uso (list, get, create, update)
│   ├── infrastructure/             # Adaptador HTTP, Adaptador Mock en memoria y DI container
│   ├── presentation/               # Context, custom hooks (AbortController / Idempotency) y UI
│   └── shared/                     # Utilidades transversales (UUID, formato de fechas)
└── tests/
    ├── unit/                       # Pruebas de reglas de dominio y casos de uso
    └── integration/                # Pruebas end-to-end de UI, filtros, aborto y resiliencia
```

---

## Características de Resiliencia y Calidad Implementadas

1. **Arquitectura Hexagonal estricta:** `domain/` y `application/` no importan React ni APIs del navegador. El intercambio entre mock y API real se realiza en `src/infrastructure/di/container.ts`.
2. **Prevención de race conditions (`AbortController`):** `useSupportRequests` cancela automáticamente solicitudes en vuelo cuando el usuario cambia búsqueda, filtros o página antes de que responda la petición previa.
3. **Idempotencia y preservación de borrador:** ante errores HTTP 500 o fallos de red durante la creación o edición, el formulario conserva los datos ingresados y reutiliza exactamente la misma cabecera `X-Idempotency-Key` en el reintento hasta confirmar la operación.
4. **Reglas de negocio protegidas:** las transiciones de estado inválidas (como reabrir una solicitud en estado `closed`) están bloqueadas tanto en la interfaz como en `UpdateSupportRequestUseCase` y en el dominio (`canTransitionStatus`).
5. **Simulador de fallos en interfaz:** en modo Mock se incluyen botones para inyectar errores HTTP 500 bajo demanda y verificar visualmente la recuperación ante fallos.

---

## Valor Agregado (Plus) y Auditoría Técnica

Además de cubrir los requerimientos funcionales del tablero, el proyecto incorpora controles de ingeniería orientados a entornos de producción:

* **Auditoría automatizada de arquitectura y tipado (`npm run audit`):** script de verificación continua integrado al flujo de Pull Requests que valida el aislamiento de capas hexagonales, la ausencia de escapes de tipo (`any`, `@ts-ignore`, `as unknown as`, `!`), el uso de `AbortSignal` y la presencia de entregables de base de datos y documentación.
* **Resiliencia ante concurrencia en idempotencia (`inFlight` reservation):** el adaptador en memoria reserva la clave `X-Idempotency-Key` *antes* de simular latencia de red, evitando condiciones de carrera si dos peticiones idénticas llegan de forma concurrente antes de que finalice la primera.
* **Validación de contratos externos en tiempo de ejecución:** `HttpSupportRequestAdapter` deserializa `response.json()` como `unknown` y valida su estructura mediante *type guards* estrictos (`isSupportRequest`, `isPaginatedSupportRequests`) antes de entregar datos al núcleo, eliminando aserciones inseguras (`as T`).
* **Simulador interactivo de fallos HTTP 500:** la interfaz en modo Mock incluye disparadores controlados (`Simular error 500`, `Simular fallo 500 al guardar` y `Simular fallo 500 al actualizar`) para demostrar visualmente que el borrador local y la clave de idempotencia sobreviven a caídas del servidor.
* **Accesibilidad (a11y) y gestión de foco:** diálogos modales y paneles laterales con `role="dialog"`, `aria-modal="true"`, foco inicial automático (`autoFocus`), cierre con tecla `Escape`, asociación de errores por campo (`aria-invalid` + `aria-describedby`) y regiones vivas (`role="alert"`, `role="status"`).
* **Esquema PostgreSQL preparado para producción:** incluye bloqueo optimista mediante columna `version` y trigger automático, tabla dedicada `idempotency_keys` con expiración, bitácora de auditoría de estados e índices parciales para consultas de SLA y carga por agente.

### Resumen de Verificación por Etapas (Pull Requests)

| Etapa / Rama | Alcance | Resultado de Auditoría y Pruebas |
| :--- | :--- | :--- |
| **PR #1** (`etapa-1`) | Núcleo hexagonal (`domain`, `application`), Mock en memoria y pruebas unitarias | Cero `any`, aislamiento de dominio validado, 8 pruebas unitarias en verde |
| **PR #2** (`feat/request-list-filters`) | Adaptador HTTP con type guards, DI container, `AbortController` y listado paginado | 10 pruebas en verde, build estricto (`tsc -b`) limpio |
| **PR #3** (`feat/request-detail-resilience`) | Modal de creación, Drawer de edición, preservación de borrador e idempotencia | 12 pruebas unitarias y de integración en verde, cero operadores `!` |
| **PR #4** (`docs/db-aws-architecture`) | Esquema PostgreSQL, 5 consultas analíticas, diagrama AWS, ADRs y documentación | Semáforo de auditoría completo (**14/14 criterios aprobados, 0 bloqueantes**) |

---

## Requisitos Previos

* **Node.js:** v22.0.0 o superior (`npm` v10+)
* **Docker y Docker Compose:** v2.20+ (opcional, requerido únicamente para levantar la pila completa frontend + API + PostgreSQL en contenedores)
* **Git:** v2.40+

## Variables de Entorno

La aplicación no almacena secretos en el repositorio. Consulta `.env.example` para la configuración local:

| Variable | Descripción | Valor por defecto / Ejemplo seguro |
| :--- | :--- | :--- |
| `VITE_USE_MOCK` | Activa (`true`) o desactiva (`false`) el adaptador en memoria en el navegador | `true` (en producción AWS: `false`) |
| `VITE_API_BASE_URL` | URL base del servicio REST o ruta del proxy. El build publicado en CloudFront usa `/api`. El puerto `4000` de la instancia ya no es público; el acceso HTTPS directo es API Gateway | `/api` (o `http://localhost:4000` en local; en AWS, `https://yujfwkeaea.execute-api.us-east-2.amazonaws.com/production`) |

## Decisiones Técnicas

La interfaz depende de los casos de uso y los casos de uso del dominio. El puerto `SupportRequestPort` (`src/application/ports/support-request.port.ts`) es el único contrato de persistencia: hoy lo implementan `HttpSupportRequestAdapter` (fetch) e `InMemorySupportRequestAdapter` (pruebas y modo offline). Un adaptador GraphQL ocuparía el mismo puerto sin tocar la UI ni las reglas de negocio.

```mermaid
flowchart LR
    subgraph UI["Presentation (React UI)"]
        Comp["SupportDashboardPage / RequestTable / Modals"]
        Hooks["useSupportRequests / useRequestMutation"]
    end

    subgraph App["Application (Use Cases)"]
        UC["List / Get / Create / Update Use Cases"]
        Port["«interface» SupportRequestPort"]
    end

    subgraph Dom["Domain (Core Puro)"]
        Ent["SupportRequest / RequestStatus / DomainError"]
    end

    subgraph Infra["Infrastructure (Adaptadores Intercambiables)"]
        REST["HttpSupportRequestAdapter (fetch)"]
        GQL["GraphQLSupportRequestAdapter (mismo puerto)"]
        Mock["InMemorySupportRequestAdapter (tests/offline)"]
    end

    UI --> App
    App --> Dom
    UC --> Port
    REST -.->|"implements"| Port
    GQL -.->|"implements"| Port
    Mock -.->|"implements"| Port
```

* **Arquitectura Hexagonal (Ports & Adapters):** Separación estricta entre `domain` (entidades e invariantes puras), `application` (casos de uso desacoplados), `infrastructure` (adaptadores HTTP e In-Memory) y `presentation` (componentes React), verificada automáticamente mediante reglas de ESLint.
* **TypeScript Estricto:** Configurado con `strict: true`, `exactOptionalPropertyTypes: true` y `noUncheckedIndexedAccess: true` para eliminar errores en tiempo de ejecución por valores indefinidos.
* **Resiliencia e Idempotencia:** Cancelación de peticiones concurrentes mediante `AbortController` en lecturas y envío de cabecera `X-Idempotency-Key` en mutaciones (`POST` / `PATCH`) para evitar duplicidad de registros ante reintentos de red.
* **Preprocesamiento Modular con Sass/SCSS:** Arquitectura de estilos basada en parciales (`_variables.scss`, `_mixins.scss`, `_loading.scss`) compilados por `sass-embedded` para gestionar estados de carga (*skeleton loaders*, barra indeterminada y *spinners*) sin dependencias pesadas de UI.
* **Gestión de Estado, Fetching y Navegación sin Dependencias Externas Pesadas:** En lugar de incorporar librerías como TanStack Query, Redux Toolkit, Zustand o React Router, se optó por **hooks personalizados nativos** (`useSupportRequests`, `useRequestMutation`), React Context (`UseCasesContext`) y `fetch` encapsulado en `HttpSupportRequestAdapter`:
  * **Justificación de fetching y estado:** El dominio consta de una única vista principal con filtros, paginación y un drawer/modal de detalle. Un hook especializado con `AbortController` para cancelación de peticiones concurrentes, manejo explícito de `X-Idempotency-Key` y tipado estricto ofrece control total sobre el ciclo de vida de red y errores de dominio (`DomainError`) sin añadir sobrecarga de caché global ni acoplar la capa de aplicación a una librería de terceros.
  * **Justificación de enrutamiento:** Al tratarse de un tablero operativo de pantalla única con modal de creación y panel lateral de gestión (`RequestDetailDrawer`), mantener el estado de selección en memoria evita complejidad innecesaria de rutas manteniendo una navegación directa y fluida.

## Limitaciones Actuales

* **Tramos internos en HTTP:** API Gateway termina TLS hacia el cliente y llama a la instancia por `http://18.116.10.5:4000`. El puerto `4000` no acepta `0.0.0.0/0`. CloudFront → Nginx (`/api` en el puerto `80`) también va en HTTP, porque el puerto `443` de la instancia no presenta certificado. El sitio público usa el certificado predeterminado de `*.cloudfront.net` (mínimo TLS 1.0), sin dominio propio ni certificado en ACM.
* **Sin roles y sin token en el frontend publicado:** API Gateway exige un JWT de Cognito en todas las rutas salvo `/health`. La interfaz publicada no inicia sesión ni envía `Authorization`. CloudFront (`/api`) y Nginx en el puerto `80` no validan ese token. No hay grupos ni permisos por rol.
* **Idempotencia en memoria/PostgreSQL de nodo único:** En el entorno actual la clave de idempotencia se resuelve contra una única instancia de base de datos, sin bloqueo distribuido externo.

## Mejoras Futuras

* **Dominio propio y perímetro:** Certificado público de ACM en `us-east-1` para la distribución CloudFront ya publicada, política TLS 1.2 o superior, y una web ACL de AWS WAF. AWS Shield no está disponible en el plan Free del proyecto.
* **Sesión en la interfaz y roles:** Completar el callback de la Hosted UI en el frontend, enviar el JWT a API Gateway y comprobar `cognito:groups` para restringir transiciones de estado según el rol del agente.
* **Escalabilidad y Procesamiento Asíncrono:** Incorporar Amazon ElastiCache (Redis) para *locks* distribuidos de idempotencia y Amazon SQS para notificaciones por correo/webhook al cambiar el estado de una solicitud.
