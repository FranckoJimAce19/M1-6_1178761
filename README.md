# Sistema de Gestión Editorial Académica (PWA M1.7)

Este proyecto es una Progressive Web App (PWA) diseñada para la gestión de revisores de artículos académicos, con capacidad **Offline-First** y sincronización bidireccional automática.

## 🚀 Características Principales

- **Arquitectura Modular**: Separación clara de responsabilidades en módulos ES6.
- **Persistencia Local Robusta**: Uso de `IndexedDB` para almacenar datos sin conexión.
- **Sincronización Inteligente**: Detección automática de red con reintentos configurados (5 min en offline / inmediato al conectar).
- **Backend Node.js**: Servidor Express que centraliza los datos en un archivo `db.json`.
- **UI Dinámica**: Interfaz premium que se adapta a las acciones del usuario.

## 📁 Estructura del Proyecto

```text
M1.7_PWA_Sync/
├── css/
│   └── style.css          # Estilos premium y responsive
├── js/
│   ├── modules/
│   │   ├── db.js          # Wrapper de IndexedDB (Persistencia local)
│   │   ├── mockData.js    # Datos iniciales de artículos
│   │   └── servicioSincronizacion.js # Lógica de red y colas
│   └── app.js             # Controlador principal de la UI
├── server/
│   ├── data/
│   │   └── db.json        # Base de datos en archivo JSON
│   └── server.js          # Servidor Express (API REST)
├── index.html             # Punto de entrada principal
└── sw.js                  # Service Worker (Estrategia Network-First)
```

## 🛠️ Configuración del Entorno

### Requisitos

- Node.js instalado (versión 14 o superior).

### Instalación y Arranque

1. Navega a la carpeta del servidor:
   ```bash
   cd server
   ```
2. Instala las dependencias:
   ```bash
   npm install express cors
   ```
3. Inicia el servidor:
   ```bash
   node server.js
   ```
4. Abre tu navegador en: [http://localhost:3000](http://localhost:3000)

## 📶 Guía de Pruebas Offline-First

Sigue estos pasos para verificar la capacidad de trabajo sin conexión:

1. **Estado Inicial**: Abre la App y verifica que el indicador diga "En Línea".
2. **Simular Desconexión**: Abre las herramientas de desarrollador (F12) -> Pestaña **Network** -> Cambia "No throttling" a **Offline**.
   - El indicador de la App cambiará a "Sin conexión" (rojo).
3. **Realizar Cambios**: Selecciona un artículo y asigna un nuevo revisor.
   - Verás que el registro aparece en la lista con el estado **"Pendiente Sync"**.
4. **Recuperar Conexión**: Cambia el estado en la pestaña Network de vuelta a **Online**.
   - La App detectará la conexión inmediatamente.
   - Verás que el estado cambia a **"Sincronizado"** (verde).
5. **Verificar Servidor**: Revisa el archivo `server/data/db.json`. El nuevo revisor debería estar guardado allí.

## 📝 Convenciones de Código

- **Async/Await**: Todas las operaciones a DB y Red son asíncronas.
- **Módulos**: Se utiliza `type="module"` en HTML para importar la lógica.
- **Sanitización**: Los nombres de los revisores se escapan antes de renderizar para evitar XSS.
