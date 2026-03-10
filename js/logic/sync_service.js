import { getAllFromStore, deleteFromStore, saveToStore } from '../persistence/db.js';

/** Ruta del endpoint de sincronización bidireccional. */
const RUTA_SINCRONIZACION = '/api/sync';

// ── Sistema de Notificaciones Toast ───────────────────────────────────────

/**
 * Muestra una notificación temporal tipo "toast" en la esquina inferior derecha.
 * Crea el contenedor `#toast-container` automáticamente si no existe.
 * @param {string} mensaje - Texto a mostrar en la notificación.
 * @param {'info'|'success'|'warning'|'error'} [tipo='info'] - Color/tipo del toast.
 */
const mostrarToast = (mensaje, tipo = 'info') => {
    let contenedor = document.getElementById('toast-container');
    if (!contenedor) {
        contenedor = document.createElement('div');
        contenedor.id = 'toast-container';
        document.body.appendChild(contenedor);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${tipo}`;
    toast.textContent = mensaje;
    contenedor.appendChild(toast);
    // Animación de entrada
    setTimeout(() => toast.classList.add('show'), 10);
    // Animación de salida y eliminación del DOM
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
};

// ── Utilidad de Tiempo Relativo ────────────────────────────────────────────

/**
 * Convierte un timestamp Unix (ms) en una descripción relativa legible.
 * Ejemplos: "Hace un momento", "Hace 5 min", "Hace 2h", "10/03/2026".
 * @param {number} timestamp - Marca de tiempo en milisegundos desde epoch.
 * @returns {string} Descripción relativa del tiempo transcurrido.
 */
export const tiempoRelativo = (timestamp) => {
    const segundos = Math.floor((Date.now() - timestamp) / 1000);
    if (segundos < 60)  return 'Hace un momento';
    const minutos = Math.floor(segundos / 60);
    if (minutos  < 60)  return `Hace ${minutos} min`;
    const horas   = Math.floor(minutos / 60);
    if (horas    < 24)  return `Hace ${horas}h`;
    return new Date(timestamp).toLocaleDateString('es-ES');
};

/** Alias en inglés para compatibilidad con imports existentes. */
export const timeAgo = tiempoRelativo;

// ── Clase ServicioSincronizacion ───────────────────────────────────────────

/**
 * @class ServicioSincronizacion
 * @description Gestiona la sincronización bidireccional entre IndexedDB y el servidor.
 *
 * Flujo principal:
 * 1. `init()` — Registra listeners de red y lanza el primer chequeo.
 * 2. `verificarConectividad()` — Punto de entrada público con debounce.
 * 3. `_ejecutarChequeo()` — Hace ping real al servidor; determina estado.
 * 4. `procesarCola()` — Sube cambios locales al servidor si está disponible.
 * 5. `descargarDatos()` — Trae datos del servidor respetando cambios pendientes.
 */
class ServicioSincronizacion {
    constructor() {
        /** @type {boolean} Indica si hay una sincronización de subida en curso. */
        this.estaSincronizando = false;
        /** @type {boolean} Indica si el servidor respondió exitosamente al último ping. */
        this.servidorAlcanzable = false;
        /** @type {HTMLElement|null} Indicador visual en el header. */
        this.elementoEstado = null;
        /** @type {HTMLElement|null} Texto de estado junto al indicador. */
        this.textoEstado = null;
        /** @type {number|null} ID del timer de debounce. */
        this._timerDebounce = null;
        /** @type {number} Retardo actual del backoff exponencial (ms). */
        this._retardoBackoff = 30000; // 30 segundos inicial
        /** @type {number|null} ID del timer de backoff. */
        this._timerBackoff = null;
    }

    /**
     * Inicializa el servicio: enlaza elementos del DOM, registra listeners de red
     * y programa el primer ciclo de reconexión automática.
     * Llamar una sola vez desde `main.js`.
     */
    init() {
        this.elementoEstado = document.getElementById('sync-status');
        this.textoEstado    = document.getElementById('sync-status-text');

        // Chequeo inicial al cargar
        this.verificarConectividad();

        // Reaccionar a cambios de red del navegador
        window.addEventListener('online',  () => this.verificarConectividad());
        window.addEventListener('offline', () => this.verificarConectividad());

        // Iniciar ciclo de reconexión automática con backoff exponencial
        this._programarBackoff();
    }

    /**
     * Punto de entrada público para verificar conectividad.
     * Aplica un debounce de 300ms para evitar múltiples llamadas simultáneas
     * (ej. cuando se carga una vista y el evento 'online' se dispara a la vez).
     */
    verificarConectividad() {
        clearTimeout(this._timerDebounce);
        this._timerDebounce = setTimeout(() => this._ejecutarChequeo(), 300);
    }

    /** Alias en inglés para compatibilidad. */
    checkConnectivity() { return this.verificarConectividad(); }

    /**
     * Programa el próximo ciclo de reconexión automática con retardo exponencial.
     * Si el servidor está caído: retardo se duplica (máx. 5 min).
     * Si el servidor vuelve:     retardo se reinicia a 30 segundos.
     * @private
     */
    _programarBackoff() {
        clearTimeout(this._timerBackoff);
        this._timerBackoff = setTimeout(async () => {
            await this._ejecutarChequeo();
            if (!this.servidorAlcanzable) {
                this._retardoBackoff = Math.min(this._retardoBackoff * 2, 300000);
            } else {
                this._retardoBackoff = 30000;
            }
            this._programarBackoff();
        }, this._retardoBackoff);
    }

    /**
     * Realiza el chequeo real de conectividad:
     * 1. Hace ping a `/api/status` con `cache: 'no-store'`.
     * 2. Actualiza el indicador visual del header.
     * 3. Si el servidor responde: procesa la cola y descarga datos frescos.
     * 4. Si no: actualiza el texto con el número de cambios pendientes.
     * @private
     */
    async _ejecutarChequeo() {
        if (!this.elementoEstado || !this.textoEstado) return;

        this.servidorAlcanzable = false;

        if (navigator.onLine) {
            try {
                const respuesta = await fetch('/api/status', {
                    method: 'GET',
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' }
                });
                this.servidorAlcanzable = respuesta.ok;
            } catch {
                this.servidorAlcanzable = false;
            }
        }

        if (this.servidorAlcanzable) {
            this.elementoEstado.className = 'online';
            const colaAntes = await getAllFromStore('changeQueue');
            this.textoEstado.textContent = 'En línea';
            await this.procesarCola();
            await this.descargarDatos();
            const colaDespues = await getAllFromStore('changeQueue');
            if (colaAntes.length > 0 && colaDespues.length < colaAntes.length) {
                mostrarToast('✅ Datos sincronizados con el servidor', 'success');
            }
        } else {
            this.elementoEstado.className = 'offline';
            const cola = await getAllFromStore('changeQueue');
            if (cola.length > 0) {
                this.textoEstado.textContent = `Pendiente (${cola.length})`;
            } else {
                this.textoEstado.textContent = navigator.onLine ? 'Servidor no disponible' : 'Desconectado';
            }
        }
    }

    /**
     * Procesa la cola de cambios locales (colaCambios) y los envía al servidor.
     * Se detiene ante el primer error de red o respuesta fallida del servidor.
     * Al finalizar, dispara el evento global `sync-complete`.
     */
    async procesarCola() {
        if (!this.servidorAlcanzable || this.estaSincronizando) return;

        const cola = await getAllFromStore('changeQueue');
        if (cola.length === 0) return;

        this.estaSincronizando = true;
        this.elementoEstado?.classList.add('syncing');

        for (const cambio of cola) {
            try {
                const respuesta = await fetch(RUTA_SINCRONIZACION, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Cache-Control': 'no-cache'
                    },
                    cache: 'no-store',
                    body: JSON.stringify(cambio)
                });

                if (respuesta.ok) {
                    // Eliminar de la cola local una vez confirmado por el servidor
                    await deleteFromStore('changeQueue', cambio.id);
                } else {
                    console.warn('[SYNC] Error del servidor:', respuesta.status);
                    break; // Reintentar en el próximo ciclo
                }
            } catch (err) {
                console.warn('[SYNC] Sin red durante procesarCola:', err.message);
                this.servidorAlcanzable = false;
                break;
            }
        }

        this.estaSincronizando = false;
        this.elementoEstado?.classList.remove('syncing');
        window.dispatchEvent(new CustomEvent('sync-complete'));
    }

    /**
     * Descarga datos actualizados desde el servidor y los guarda en IndexedDB.
     * Los registros con cambios locales pendientes NO se sobreescriben,
     * para evitar perder trabajo no sincronizado.
     * Al finalizar, dispara el evento global `sync-data-received`.
     */
    async descargarDatos() {
        if (!this.servidorAlcanzable) return;

        try {
            const respuesta = await fetch(RUTA_SINCRONIZACION, {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache' }
            });
            if (!respuesta.ok) return;

            const datos = await respuesta.json();
            const cola  = await getAllFromStore('changeQueue');

            // Construir conjunto de IDs con ediciones locales pendientes
            const idsPendientes = new Set([
                ...cola.map(c => c.data?.id),
                ...cola.map(c => c.data?.articleId)
            ].filter(Boolean));

            // Actualizar artículos (sin sobreescribir pendientes)
            for (const articulo of datos.articles) {
                if (!idsPendientes.has(articulo.id)) {
                    await saveToStore('articles', articulo);
                }
            }

            // Actualizar comentarios (sin sobreescribir pendientes)
            for (const comentario of datos.comments) {
                if (!idsPendientes.has(comentario.id)) {
                    await saveToStore('comments', comentario);
                }
            }

            window.dispatchEvent(new CustomEvent('sync-data-received'));
        } catch (err) {
            console.warn('[SYNC] Error en descargarDatos:', err.message);
            this.servidorAlcanzable = false;
        }
    }
}

/** Instancia singleton del servicio de sincronización. */
export const syncService = new ServicioSincronizacion();

/** Exportar mostrarToast para uso en las vistas. */
export { mostrarToast as showToast };
