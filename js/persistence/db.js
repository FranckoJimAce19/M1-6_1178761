/**
 * @file persistence/db.js
 * @description Capa de persistencia local usando IndexedDB.
 * Proporciona funciones CRUD para las tiendas de objetos:
 * - artículos (articles)
 * - comentarios (comments)
 * - cola de cambios (changeQueue)
 */

const NOMBRE_BD    = 'PeerReviewDB';
const VERSION_BD   = 1;

/**
 * Abre (o crea) la base de datos IndexedDB.
 * Si la versión aumenta, se ejecuta `onupgradeneeded` para crear las tiendas.
 * @returns {Promise<IDBDatabase>} Instancia de la base de datos lista para usar.
 */
export const iniciarBD = () => {
    return new Promise((resolver, rechazar) => {
        const solicitud = indexedDB.open(NOMBRE_BD, VERSION_BD);

        solicitud.onupgradeneeded = (evento) => {
            const bd = evento.target.result;

            // Tienda para artículos científicos
            if (!bd.objectStoreNames.contains('articles')) {
                bd.createObjectStore('articles', { keyPath: 'id' });
            }

            // Tienda para comentarios de revisores
            if (!bd.objectStoreNames.contains('comments')) {
                bd.createObjectStore('comments', { keyPath: 'id' });
            }

            // Cola de cambios pendientes de sincronización (colaCambios)
            if (!bd.objectStoreNames.contains('changeQueue')) {
                bd.createObjectStore('changeQueue', { keyPath: 'id' });
            }
        };

        solicitud.onsuccess = () => resolver(solicitud.result);
        solicitud.onerror   = () => rechazar(solicitud.error);
    });
};

/**
 * Alias público de iniciarBD para mantener compatibilidad con imports existentes.
 */
export const initDB = iniciarBD;

/**
 * Guarda o actualiza un registro en una tienda de IndexedDB (operación `put`).
 * @param {string} nombreTienda - Nombre de la tienda ('articles', 'comments', 'changeQueue').
 * @param {Object} datos - Objeto a guardar. Debe incluir la propiedad `id`.
 * @returns {Promise<IDBValidKey>} La clave del registro guardado.
 */
export const guardarEnTienda = async (nombreTienda, datos) => {
    const bd = await iniciarBD();
    return new Promise((resolver, rechazar) => {
        const transaccion = bd.transaction(nombreTienda, 'readwrite');
        const tienda      = transaccion.objectStore(nombreTienda);
        const solicitud   = tienda.put(datos);
        solicitud.onsuccess = () => resolver(solicitud.result);
        solicitud.onerror   = () => rechazar(solicitud.error);
    });
};

/** Alias para compatibilidad con código existente. */
export const saveToStore = guardarEnTienda;

/**
 * Obtiene todos los registros de una tienda de IndexedDB.
 * @param {string} nombreTienda - Nombre de la tienda a consultar.
 * @returns {Promise<Array>} Arreglo con todos los objetos almacenados.
 */
export const obtenerTodosEnTienda = async (nombreTienda) => {
    const bd = await iniciarBD();
    return new Promise((resolver, rechazar) => {
        const transaccion = bd.transaction(nombreTienda, 'readonly');
        const tienda      = transaccion.objectStore(nombreTienda);
        const solicitud   = tienda.getAll();
        solicitud.onsuccess = () => resolver(solicitud.result);
        solicitud.onerror   = () => rechazar(solicitud.error);
    });
};

/** Alias para compatibilidad. */
export const getAllFromStore = obtenerTodosEnTienda;

/**
 * Elimina un registro de una tienda por su clave primaria.
 * @param {string} nombreTienda - Nombre de la tienda.
 * @param {IDBValidKey} id - Clave del registro a eliminar.
 * @returns {Promise<void>}
 */
export const eliminarDeTienda = async (nombreTienda, id) => {
    const bd = await iniciarBD();
    return new Promise((resolver, rechazar) => {
        const transaccion = bd.transaction(nombreTienda, 'readwrite');
        const tienda      = transaccion.objectStore(nombreTienda);
        const solicitud   = tienda.delete(id);
        solicitud.onsuccess = () => resolver(solicitud.result);
        solicitud.onerror   = () => rechazar(solicitud.error);
    });
};

/** Alias para compatibilidad. */
export const deleteFromStore = eliminarDeTienda;

/**
 * Genera un identificador único universal (UUID v4).
 * Utiliza `crypto.randomUUID()` si está disponible (contextos seguros HTTPS),
 * o un algoritmo de respaldo compatible con contextos no seguros (HTTP local/IP).
 * @returns {string} UUID en formato xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx.
 */
export const generarUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    // Respaldo para contextos no seguros (acceso por IP sin HTTPS)
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

/** Alias para compatibilidad. */
export const generateUUID = generarUUID;
