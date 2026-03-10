/**
 * @file server/db.js
 * @description Conexión y esquema de la base de datos central MariaDB.
 *
 * Implementa la `baseDatosCentral` del requisito arquitectónico.
 * Crea las tablas `articles` y `comments` automáticamente si no existen.
 *
 * ⚠️  Las credenciales están embebidas en el código por facilidad de desarrollo.
 *     En producción, usar variables de entorno (process.env.DB_PASS, etc.).
 */
const mysql = require('mysql2/promise');

/**
 * Pool de conexiones a MariaDB.
 * Reutiliza conexiones para mayor eficiencia (máx. 10 simultáneas).
 * @type {import('mysql2/promise').Pool}
 */
const pool = mysql.createPool({
    host:             '127.0.0.1',
    user:             'root',
    password:         '1902',
    database:         'peer_review_db',
    waitForConnections: true,
    connectionLimit:  10,
    queueLimit:       0,
});

/**
 * Inicializa el esquema de la base de datos.
 * Crea las tablas `articles` y `comments` si no existen.
 * Se llama una vez al arrancar el servidor.
 * @returns {Promise<void>}
 */
const inicializarEsquema = async () => {
    const conexion = await pool.getConnection();
    try {
        // Tabla de artículos científicos
        await conexion.query(`
            CREATE TABLE IF NOT EXISTS articles (
                id              VARCHAR(36)  PRIMARY KEY,
                title           VARCHAR(255) NOT NULL,
                url             TEXT         NOT NULL,
                status          VARCHAR(50)  DEFAULT 'pendiente de asignar',
                assignedRevisor VARCHAR(100),
                authorId        INT,
                timestamp       BIGINT
            )
        `);

        // Tabla de comentarios de revisores
        await conexion.query(`
            CREATE TABLE IF NOT EXISTS comments (
                id         VARCHAR(36)  PRIMARY KEY,
                articleId  VARCHAR(36),
                revisorId  VARCHAR(100),
                title      VARCHAR(255),
                content    TEXT,
                timestamp  BIGINT,
                FOREIGN KEY (articleId) REFERENCES articles(id)
            )
        `);

        console.log('Esquema de MariaDB inicializado correctamente.');
    } finally {
        conexion.release(); // Siempre liberar la conexión al pool
    }
};

module.exports = { pool, initSchema: inicializarEsquema };
