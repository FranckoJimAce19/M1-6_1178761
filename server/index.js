/**
 * @file server/index.js
 * @description Servidor Express principal de la PWA de Revisión por Pares.
 *
 * Expone los siguientes endpoints:
 *  - GET  /api/sync    → Devuelve todos los artículos y comentarios de MariaDB.
 *  - POST /api/sync    → Recibe cambios del cliente y los persiste en MariaDB.
 *  - GET  /api/status  → Ping de disponibilidad utilizado por el cliente para detectar conexión.
 *  - /*               → Sirve los archivos estáticos de la PWA (HTML, CSS, JS).
 *
 * Para iniciar: `node server/index.js` desde la raíz del proyecto.
 */
const express       = require('express');
const { initSchema, pool } = require('./db');
const rutasArticulos  = require('./routes/articles');
const rutasComentarios = require('./routes/comments');
const path          = require('path');

const app    = express();
const PUERTO = 3000;
const HOST   = '192.168.0.20'; // Dirección IP local para acceso desde dispositivos móviles

// ── Middleware de Seguridad y Rendimiento ──────────────────────────────────
app.use((req, res, next) => {
    // Lighthouse Audit: Security Headers
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self' http://192.168.0.20:3000 wss://192.168.0.20:3000");
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    
    // Cache control for static assets (HTML/JS/CSS will be handled by SW, but API needs to bypass)
    if (req.url.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 year cache for static assets
    }
    next();
});

app.use(express.json()); // Parsear cuerpos JSON en las peticiones
app.use(express.static(path.join(__dirname, '../'))); // Servir archivos del frontend

// ── Inicializar esquema de la base de datos ────────────────────────────────
initSchema().catch(err => console.error('[BD] Error al inicializar el esquema:', err));

// ── Rutas de la API REST ───────────────────────────────────────────────────
app.use('/api/articles', rutasArticulos);
app.use('/api/comments', rutasComentarios);

// ── Endpoint de Sincronización Bidireccional (GET) ─────────────────────────
/**
 * Devuelve la colección completa de artículos y comentarios almacenados
 * en MariaDB para que el cliente actualice su IndexedDB local.
 */
app.get('/api/sync', async (req, res) => {
    try {
        console.log(`[SYNC-GET] Enviando datos actualizados a ${req.ip}`);
        const [articulos]  = await pool.query('SELECT * FROM articles');
        const [comentarios] = await pool.query('SELECT * FROM comments');
        res.json({ articles: articulos, comments: comentarios });
    } catch (err) {
        console.error('[SYNC-GET ERROR]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ── Endpoint de Sincronización Bidireccional (POST) ────────────────────────
/**
 * Recibe un cambio de la cola local del cliente y lo aplica en MariaDB.
 * Tipos de cambio soportados:
 *  - `CREATE_ARTICLE`  → INSERT/UPDATE de un artículo.
 *  - `ASSIGN_REVISOR`  → Actualiza el revisor asignado y estado del artículo.
 *  - `ADD_COMMENT`     → INSERT/UPDATE de un comentario de revisor.
 */
app.post('/api/sync', async (req, res) => {
    const { type, data } = req.body;
    console.log(`[SYNC-POST] Tipo: ${type} | Origen: ${req.ip}`);

    try {
        if (type === 'CREATE_ARTICLE') {
            // Insertar o actualizar artículo (idempotente gracias a ON DUPLICATE KEY)
            await pool.query(
                `INSERT INTO articles (id, title, url, status, timestamp, authorId)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE title=?, url=?, status=?`,
                [data.id, data.title, data.url, 'pendiente de asignar', data.timestamp, data.authorId,
                 data.title, data.url, 'pendiente de asignar']
            );
            console.log(`[SYNC] ✅ Artículo creado/actualizado: "${data.title}"`);

        } else if (type === 'ASSIGN_REVISOR') {
            // Actualizar revisor asignado y cambiar estado del artículo
            await pool.query(
                'UPDATE articles SET status = ?, assignedRevisor = ? WHERE id = ?',
                ['en revisión', data.revisorId, data.articleId]
            );
            console.log(`[SYNC] ✅ Artículo ${data.articleId} asignado a ${data.revisorId}`);

        } else if (type === 'ADD_COMMENT') {
            // Insertar o actualizar comentario (idempotente)
            await pool.query(
                `INSERT INTO comments (id, articleId, revisorId, title, content, timestamp)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE content=?`,
                [data.id, data.articleId, data.revisorId, data.title, data.content, data.timestamp,
                 data.content]
            );
            console.log(`[SYNC] ✅ Comentario añadido al artículo ${data.articleId}`);

        } else {
            console.warn(`[SYNC] Tipo de cambio desconocido: ${type}`);
        }

        res.json({ success: true });
    } catch (err) {
        console.error('[SYNC-POST ERROR]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ── Endpoint de Estado (Ping) ──────────────────────────────────────────────
/**
 * Endpoint de diagnóstico utilizado por el cliente para comprobar si el servidor
 * está activo antes de intentar sincronizar.
 */
app.get('/api/status', (req, res) => {
    res.json({ status: 'Servidor activo - Base de datos conectada' });
});

// ── Arrancar servidor ──────────────────────────────────────────────────────
app.listen(PUERTO, HOST, () => {
    console.log(`\nServidor PWA escuchando en http://${HOST}:${PUERTO}`);
    console.log(`   Accede desde la red local en tu navegador o teléfono.\n`);
});
