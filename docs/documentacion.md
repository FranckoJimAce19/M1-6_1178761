# 📘 Documentación Técnica — PWA de Revisión por Pares

> Versión: 1.0 | Fecha: Marzo 2026 | Módulo: M1.9 Ingeniería de Software

---

## 1. Visión General del Sistema

El sistema implementa una **Aplicación Web Progresiva (PWA)** para gestionar el ciclo completo de revisión por pares de artículos científicos. Sigue el patrón **Offline-First**: los datos se almacenan localmente en el navegador y se sincronizan con la base de datos central cuando hay conexión.

### Diagrama de Arquitectura

```
┌─────────────────────────────────┐     ┌─────────────────────────────────┐
│         CLIENTE (Browser)        │     │         SERVIDOR (Node.js)       │
│                                  │     │                                  │
│  index.html → main.js            │     │  Express.js                     │
│        │                         │     │    GET  /api/sync               │
│        ├─ author_view.js         │◄────►    POST /api/sync               │
│        ├─ editor_view.js         │     │    GET  /api/status             │
│        └─ revisor_view.js        │     │         │                        │
│                                  │     │    server/db.js                  │
│  sync_service.js (colaCambios)   │     │         │                        │
│        │                         │     │    MariaDB (peer_review_db)      │
│  db.js (IndexedDB)               │     │     ├─ articles                  │
│   ├─ articles                    │     │     └─ comments                  │
│   ├─ comments                    │     │                                  │
│   └─ changeQueue                 │     │                                  │
│                                  │     │                                  │
│  sw.js (Service Worker)          │     └─────────────────────────────────┘
└─────────────────────────────────┘
```

---

## 2. Módulos del Frontend

### 2.1 `js/persistence/db.js` — Capa de Persistencia

Abstracción sobre IndexedDB. Expone operaciones CRUD asíncronas.

| Función exportada             | Descripción                                |
| ----------------------------- | ------------------------------------------ |
| `initDB()`                    | Abre/crea la BD IndexedDB `PeerReviewDB`   |
| `saveToStore(tienda, datos)`  | Guarda o actualiza un registro (`put`)     |
| `getAllFromStore(tienda)`     | Obtiene todos los registros de una tienda  |
| `deleteFromStore(tienda, id)` | Elimina un registro por su clave primaria  |
| `generateUUID()`              | Genera un UUID v4 (con respaldo para HTTP) |

**Tiendas IndexedDB:**

| Nombre        | Clave       | Descripción                                  |
| ------------- | ----------- | -------------------------------------------- |
| `articles`    | `id` (UUID) | Artículos científicos                        |
| `comments`    | `id` (UUID) | Comentarios de revisores                     |
| `changeQueue` | `id` (UUID) | Cola de cambios pendientes de sincronización |

---

### 2.2 `js/logic/sync_service.js` — Servicio de Sincronización

Clase `ServicioSincronizacion` (singleton exportado como `syncService`).

**Flujo de sincronización:**

```
verificarConectividad()
    └─ debounce 300ms
        └─ _ejecutarChequeo()
            ├─ fetch('/api/status')
            │    ├─ OK  → procesarCola() → descargarDatos()
            │    └─ ERR → mostrar estado "Desconectado/Pendiente"
            └─ _programarBackoff() [30s → 60s → 2min → 5min]
```

**Exportaciones:**

- `syncService` — Instancia singleton.
- `showToast(mensaje, tipo)` — Notificación toast.
- `timeAgo(timestamp)` — Tiempo relativo (alias de `tiempoRelativo`).

**Eventos Custom DOM emitidos:**

- `sync-data-received` → Se dispara al terminar `descargarDatos()`. Las vistas escuchan este evento para refrescarse.
- `sync-complete` → Se dispara al terminar `procesarCola()`.

---

### 2.3 `js/main.js` — Punto de Entrada

Gestiona el cambio de roles mediante `window.app.setRole(rol)`.

**Patrón de limpieza de listeners:**
Cada cambio de rol genera un nuevo `AbortController`. La `signal` cancelada destruye automáticamente todos los `addEventListener` registrados con esa señal, previniendo fugas de memoria.

```javascript
// Al cambiar de rol:
controladorActual.abort(); // Cancela listeners del rol anterior
controladorActual = new AbortController(); // Nuevo controlador
renderVistaRol(contenedor, controladorActual.signal);
```

---

### 2.4 Vistas de Roles (`js/ui/`)

Cada vista renderiza el HTML de su rol y registra la lógica de interacción.

#### `author_view.js` — Vista del Autor

| Función                               | Descripción                                               |
| ------------------------------------- | --------------------------------------------------------- |
| `renderAuthorView(contenedor, senal)` | Renderiza el panel del autor                              |
| `actualizarLista()`                   | Recarga artículos e indicadores de estado desde IndexedDB |
| `formulario.onsubmit`                 | Guarda artículo en IndexedDB + encola `CREATE_ARTICLE`    |

#### `editor_view.js` — Vista del Editor

| Función                               | Descripción                                      |
| ------------------------------------- | ------------------------------------------------ |
| `renderEditorView(contenedor, senal)` | Renderiza el panel del editor                    |
| `actualizarListaEditor()`             | Recarga y ordena artículos (sin asignar primero) |
| `window.app.asignarArticulo(id)`      | Asigna revisor + encola `ASSIGN_REVISOR`         |

#### `revisor_view.js` — Vista del Revisor

| Función                                | Descripción                                   |
| -------------------------------------- | --------------------------------------------- |
| `renderRevisorView(contenedor, senal)` | Renderiza el panel del revisor                |
| `actualizarListaRevisor()`             | Muestra artículos asignados al revisor activo |
| `cambiarRevisor(nuevoId)`              | Cambia entre perfiles revisor_1 / revisor_2   |
| `window.app.abrirModalComentario(id)`  | Abre modal para comentar                      |
| `formularioComentario.onsubmit`        | Guarda comentario + encola `ADD_COMMENT`      |

---

### 2.5 `sw.js` — Service Worker

Versión actual: `peer-review-pwa-v11`.

| Estrategia        | Aplica a               | Comportamiento                                |
| ----------------- | ---------------------- | --------------------------------------------- |
| **Solo Red**      | `/api/*`               | Nunca pasa por caché; devuelve `503` si falla |
| **Red primero**   | Navegación HTML        | Si falla, sirve `index.html` desde caché      |
| **Caché primero** | Todos los demás assets | Si no está en caché, busca en red y lo guarda |

---

## 3. Módulos del Servidor

### 3.1 `server/db.js` — Conexión MariaDB

Crea un **pool** de conexiones con `mysql2/promise`. La función `inicializarEsquema()` crea las tablas `articles` y `comments` de forma idempotente (`CREATE TABLE IF NOT EXISTS`).

#### Esquema de `articles`

```sql
CREATE TABLE articles (
    id              VARCHAR(36)  PRIMARY KEY,  -- UUID v4
    title           VARCHAR(255) NOT NULL,
    url             TEXT         NOT NULL,
    status          VARCHAR(50)  DEFAULT 'pendiente de asignar',
    assignedRevisor VARCHAR(100),              -- 'revisor_1' | 'revisor_2'
    authorId        INT,
    timestamp       BIGINT                     -- Epoch ms
);
```

#### Esquema de `comments`

```sql
CREATE TABLE comments (
    id         VARCHAR(36)  PRIMARY KEY,       -- UUID v4
    articleId  VARCHAR(36),
    revisorId  VARCHAR(100),
    title      VARCHAR(255),
    content    TEXT,
    timestamp  BIGINT,
    FOREIGN KEY (articleId) REFERENCES articles(id)
);
```

---

### 3.2 `server/index.js` — API REST

#### `GET /api/sync`

Devuelve todos los artículos y comentarios de MariaDB.

**Respuesta:**

```json
{
  "articles": [...],
  "comments": [...]
}
```

#### `POST /api/sync`

Aplica un cambio de la cola local en MariaDB.

**Cuerpo de la petición:**

```json
{
  "type": "CREATE_ARTICLE | ASSIGN_REVISOR | ADD_COMMENT",
  "data": {}
}
```

Las operaciones `CREATE_ARTICLE` y `ADD_COMMENT` usan `ON DUPLICATE KEY UPDATE` para ser **idempotentes** (se pueden reenviar sin crear duplicados).

#### `GET /api/status`

Ping de disponibilidad. Responde `200 OK` con `{ "status": "Servidor activo" }`.
El cliente usa este endpoint para detectar si el servidor específico está disponible, independientemente del estado de la red (evita confundir "sin internet" con "servidor apagado").

---

## 4. Ciclo de Vida de un Artículo

```
Autor crea artículo
    → saveToStore('articles', art)          [IndexedDB]
    → saveToStore('changeQueue', cambio)    [Cola local]
    → verificarConectividad()
        → procesarCola()
            → POST /api/sync {CREATE_ARTICLE}
                → INSERT INTO articles     [MariaDB]
            → deleteFromStore('changeQueue', id)
        → descargarDatos()
            → GET /api/sync
                → syncService actualiza IndexedDB de todos los dispositivos
```

---

## 5. Convenciones de Código

- **Idioma**: Variables, funciones y comentarios en **español**. Nombres de propiedades JSON y campos de BD en inglés (compatibilidad con APIs externas).
- **Identificadores**: UUID v4 para todos los registros (IDs únicos entre dispositivos).
- **Módulos**: ES Modules (`import/export`) en el frontend; CommonJS (`require/module.exports`) en el servidor.
- **Asincronía**: `async/await` en toda la codebase.
- **Eventos**: Comunicación entre el `SyncService` y las vistas mediante `CustomEvent` del DOM.

---

## 6. Glosario

| Término                       | Definición                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------- |
| **colaCambios / changeQueue** | Cola local de operaciones pendientes de sincronizar con el servidor           |
| **baseDatosCentral**          | MariaDB en el servidor; fuente de verdad compartida                           |
| **IndexedDB**                 | Base de datos local del navegador; fuente de verdad local                     |
| **Offline-First**             | Patrón donde los datos se guardan primero localmente y se sincronizan después |
| **Backoff exponencial**       | Estrategia de reintentos donde el tiempo de espera se duplica tras cada fallo |
| **Debounce**                  | Técnica para consolidar múltiples llamadas rápidas en una sola ejecución      |
| **Service Worker**            | Script del navegador que intercepta peticiones de red para gestionar el caché |
| **AbortController/Signal**    | Mecanismo para cancelar listeners de eventos al destruir una vista            |
| **UUID v4**                   | Identificador único universal de 36 caracteres, generado aleatoriamente       |
