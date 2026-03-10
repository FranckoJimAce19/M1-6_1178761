# 📑 Sistema de Gestión de Revisión por Pares — PWA

> Aplicación Web Progresiva (PWA) para gestionar el proceso de revisión por pares de artículos científicos. Soporta trabajo **offline-first** con sincronización bidireccional automática al reconectarse.

---

## 🚀 Descripción

Este proyecto implementa un sistema de tres roles:

| Rol         | Descripción                                    |
| ----------- | ---------------------------------------------- |
| **Autor**   | Crea y envía artículos para revisión           |
| **Editor**  | Asigna revisores a los artículos enviados      |
| **Revisor** | Lee los artículos asignados y deja comentarios |

Todos los cambios se guardan localmente en **IndexedDB** y se sincronizan con **MariaDB** mediante un servidor **Node.js/Express** cuando hay conexión disponible.

---

## 🏗️ Arquitectura

```
M1.9_PWA_Max/
├── index.html              # Shell de la aplicación
├── manifest.json           # Configuración de la PWA instalable
├── sw.js                   # Service Worker (caché y offline)
├── css/
│   └── main.css            # Sistema de diseño completo
├── js/
│   ├── main.js             # Punto de entrada; gestión de roles
│   ├── persistence/
│   │   └── db.js           # Capa IndexedDB (CRUD + generateUUID)
│   ├── logic/
│   │   └── sync_service.js # Sincronización bidireccional + toasts
│   └── ui/
│       ├── author_view.js  # Vista del Autor
│       ├── editor_view.js  # Vista del Editor
│       └── revisor_view.js # Vista del Revisor
└── server/
    ├── index.js            # Servidor Express + endpoints de sync
    ├── db.js               # Conexión MariaDB + esquema SQL
    └── routes/             # Rutas REST (articles, comments)
```

---

## ⚙️ Requisitos previos

- [Node.js](https://nodejs.org/) v18 o superior
- [MariaDB](https://mariadb.org/) corriendo en `127.0.0.1`
- Red local (WiFi) para pruebas multi-dispositivo

---

## 🛠️ Instalación

```bash
# 1. Clonar o descargar el proyecto
cd M1.9_PWA_Max

# 2. Instalar dependencias del servidor
npm install

# 3. Crear la base de datos en MariaDB
#    (conectarse con MariaDB CLI o cliente gráfico)
CREATE DATABASE peer_review_db;
```

> **Credenciales DB**: Editar `server/db.js` → ajustar `user` y `password`.

---

## ▶️ Iniciar el servidor

```bash
# Desde la raíz del proyecto
node server/index.js
```

El servidor quedará disponible en:

- **PC**: `http://localhost:3000`
- **Móvil/LAN**: `http://192.168.0.20:3000`

> ⚠️ Ajustar la IP en `server/index.js` (constante `HOST`) según tu red.

---

## 📱 Instalación como PWA

1. Abrir la URL en **Chrome/Edge** (PC o Android).
2. En el menú del navegador: **"Instalar aplicación"** o buscar el ícono `⊕` en la barra de dirección.
3. La app se instala y funciona **sin conexión**.

---

## 🔄 Cómo funciona la sincronización

```
[Dispositivo] IndexedDB ←→ changeQueue ←→ ServicioSincronizacion ←→ [Servidor] MariaDB
```

1. **Acción offline**: El cambio se guarda en IndexedDB Y en `changeQueue`.
2. **Detección de red**: El SW hace ping a `/api/status` cada 30s (backoff exponencial si falla).
3. **Subida**: `procesarCola()` envía los cambios al servidor y los elimina de la cola.
4. **Bajada**: `descargarDatos()` trae los datos frescos del servidor para todos los dispositivos.
5. **Protección**: Los registros con cambios locales pendientes NO se sobreescriben al bajar.

### Estados del indicador de conexión

| Indicador            | Significado                         |
| -------------------- | ----------------------------------- |
| 🟢 **En línea**      | Servidor disponible, sincronizado   |
| 🔴 **Desconectado**  | Sin red o servidor apagado          |
| 🟠 **Pendiente (N)** | Hay N cambios sin subir al servidor |

---

## 📡 API del servidor

| Método | Ruta          | Descripción                                |
| ------ | ------------- | ------------------------------------------ |
| `GET`  | `/api/sync`   | Devuelve todos los artículos y comentarios |
| `POST` | `/api/sync`   | Recibe un cambio de la cola local          |
| `GET`  | `/api/status` | Ping de disponibilidad                     |

### Tipos de cambio (`POST /api/sync`)

```json
// Crear artículo
{ "type": "CREATE_ARTICLE", "data": { "id": "uuid", "title": "...", "url": "..." } }

// Asignar revisor
{ "type": "ASSIGN_REVISOR", "data": { "articleId": "uuid", "revisorId": "revisor_1" } }

// Añadir comentario
{ "type": "ADD_COMMENT", "data": { "id": "uuid", "articleId": "uuid", "content": "..." } }
```

---

## 🧪 Prueba de sincronización multi-dispositivo

1. Iniciar el servidor en el PC.
2. Conectar el teléfono a la misma WiFi.
3. Abrir `http://192.168.0.20:3000` en el teléfono.
4. **Prueba offline**: Apagar el servidor → hacer cambios en el teléfono → el indicador mostrará `🟠 Pendiente`.
5. **Reconexión**: Encender el servidor → el teléfono sincronizará automáticamente en ~30s o al pulsar `🔄`.

---

## 🧩 Tecnologías utilizadas

| Tecnología              | Uso                                  |
| ----------------------- | ------------------------------------ |
| HTML5 / CSS3 / JS (ESM) | Frontend de la PWA                   |
| Service Worker API      | Caché offline y estrategias de red   |
| IndexedDB               | Almacenamiento local en el navegador |
| Node.js + Express       | Servidor HTTP y API REST             |
| MariaDB + mysql2        | Base de datos relacional central     |
| Web App Manifest        | Instalación como app nativa          |

---

## 📄 Licencia

MIT — Uso libre para fines académicos y educativos.
