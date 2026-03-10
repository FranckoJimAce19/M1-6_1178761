/**
 * @file main.js
 * @description Punto de entrada principal de la aplicación PWA.
 *
 * Responsabilidades:
 * - Inicializar el ServicioSincronizacion.
 * - Gestionar el cambio de roles (Autor, Editor, Revisor).
 * - Usar AbortController para limpiar los listeners de eventos
 *   al cambiar de vista, evitando fugas de memoria.
 */
import { renderAuthorView  } from './ui/author_view.js';
import { renderEditorView  } from './ui/editor_view.js';
import { renderRevisorView } from './ui/revisor_view.js';
import { syncService       } from './logic/sync_service.js';

// Inicializar el servicio de sincronización global al cargar la app
syncService.init();

/** @type {HTMLElement} Contenedor principal donde se inyectan las vistas. */
const contenidoApp = document.getElementById('app-content');

/**
 * Controlador de cancelación activo.
 * Al cambiar de rol, se llama a `.abort()` para eliminar todos los
 * listeners registrados por la vista anterior (evita fugas de memoria).
 * @type {AbortController|null}
 */
let controladorActual = null;

/**
 * API pública de la aplicación expuesta en `window.app`.
 * Permite que los botones inline del HTML llamen a funciones sin `import`.
 */
window.app = {
    /**
     * Cambia la vista activa al rol indicado.
     * Cancela los listeners de la vista anterior antes de renderizar la nueva.
     * @param {'autor'|'editor'|'revisor'} rol - Nombre del rol a activar.
     */
    setRole: (rol) => {
        // Cancelar listeners de la vista anterior para evitar fugas de memoria
        if (controladorActual) {
            controladorActual.abort();
        }
        controladorActual = new AbortController();
        const senal = controladorActual.signal;

        contenidoApp.innerHTML = '<p>Cargando vista...</p>';

        switch (rol) {
            case 'autor':
                renderAuthorView(contenidoApp, senal);
                break;
            case 'editor':
                renderEditorView(contenidoApp, senal);
                break;
            case 'revisor':
                renderRevisorView(contenidoApp, senal);
                break;
            default:
                contenidoApp.innerHTML = '<p>Rol no reconocido.</p>';
        }
    },

    /**
     * Fuerza una verificación inmediata de conectividad y sincronización.
     * Conectado al botón 🔄 del header.
     */
    forceSync: () => {
        syncService.verificarConectividad();
    }
};
