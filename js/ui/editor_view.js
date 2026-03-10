/**
 * @file ui/editor_view.js
 * @description Vista del rol Editor.
 *
 * Permite al editor ver todos los artículos enviados, asignarlos a revisores
 * específicos y monitorear el estado del proceso de revisión.
 * Las asignaciones se guardan en IndexedDB y se sincronizan con el servidor.
 */
import { obtenerTodosEnTienda, guardarEnTienda, generarUUID } from '../persistence/db.js';
import { syncService, showToast, tiempoRelativo } from '../logic/sync_service.js';

/**
 * Renderiza el Panel de Editor dentro del contenedor especificado.
 * @param {HTMLElement} contenedor - Elemento del DOM donde se inyecta la vista.
 * @param {AbortSignal} senal - Señal de cancelación para limpiar listeners al cambiar de rol.
 */
export const renderEditorView = async (contenedor, senal) => {
    syncService.verificarConectividad();

    contenedor.innerHTML = `
        <div class="view-header">
            <h2>Panel de Editor</h2>
            <p>Coordina el proceso de revisión por pares.</p>
        </div>
        <section id="articulos-editor" class="list-container">
            <h3>Gestión de Artículos</h3>
            <div id="lista-editor" class="grid-list">Cargando...</div>
        </section>
    `;

    const listaEditorEl = document.getElementById('lista-editor');

    /**
     * Actualiza la lista de artículos del editor.
     * Ordena los artículos sin asignar al tope de la lista.
     * Muestra el revisor ya asignado en el selector si existe.
     */
    const actualizarListaEditor = async () => {
        if (!document.getElementById('lista-editor')) return;

        const articulos = await obtenerTodosEnTienda('articles');
        if (articulos.length === 0) {
            listaEditorEl.innerHTML = '<p class="empty-state">📭 No hay artículos para gestionar.</p>';
            return;
        }

        const cola              = await obtenerTodosEnTienda('changeQueue');
        const articulosPendientes = new Set(
            cola.filter(c => c.type === 'ASSIGN_REVISOR').map(c => c.data.articleId)
        );

        // Ordenar: sin asignar primero, luego por fecha descendente
        const ordenados = [...articulos].sort((a, b) => {
            if (a.status === 'pendiente de asignar' && b.status !== 'pendiente de asignar') return -1;
            if (b.status === 'pendiente de asignar' && a.status !== 'pendiente de asignar') return 1;
            return b.timestamp - a.timestamp;
        });

        listaEditorEl.innerHTML = ordenados.map(art => {
            const estaPendiente = articulosPendientes.has(art.id);
            const claseEstado   = art.status === 'pendiente de asignar' ? 'status-pending' : 'status-assigned';
            return `
            <div class="article-card editor-card ${estaPendiente ? 'pending-sync' : ''}" id="art-${art.id}">
                <div class="card-badges">
                    ${estaPendiente ? '<span class="badge badge-warning">⏳ Sincronización pendiente</span>' : ''}
                </div>
                <h4>${art.title}</h4>
                <p>Estado: <strong class="${claseEstado}">${art.status}</strong></p>
                <p class="time-ago">🕐 ${tiempoRelativo(art.timestamp)}</p>
                <a href="${art.url}" target="_blank" rel="noopener" class="article-link">🔗 Ver documento</a>
                <div class="assignment-controls">
                    <label>Asignar Revisor:</label>
                    <select id="selector-revisor-${art.id}" ${estaPendiente ? 'disabled' : ''}>
                        <option value="">Seleccione...</option>
                        <option value="revisor_1" ${art.assignedRevisor === 'revisor_1' ? 'selected' : ''}>Revisor 1 (Ingeniería)</option>
                        <option value="revisor_2" ${art.assignedRevisor === 'revisor_2' ? 'selected' : ''}>Revisor 2 (Software)</option>
                    </select>
                    <button onclick="window.app.asignarArticulo('${art.id}')" ${estaPendiente ? 'disabled' : ''}>
                        ${estaPendiente ? '⏳ Sincronizando...' : '✅ Confirmar Asignación'}
                    </button>
                </div>
            </div>
        `;}).join('');
    };

    // Actualizar vista al recibir datos del servidor
    window.addEventListener('sync-data-received', actualizarListaEditor, { signal: senal });
    window.addEventListener('sync-complete',      actualizarListaEditor, { signal: senal });

    /**
     * Asigna un revisor a un artículo. Guarda el cambio localmente y encola
     * para sincronización. Disponible globalmente como `window.app.asignarArticulo`.
     * @param {string} idArticulo - UUID del artículo a asignar.
     */
    window.app.asignarArticulo = async (idArticulo) => {
        const selector  = document.getElementById(`selector-revisor-${idArticulo}`);
        const idRevisor = selector?.value;
        if (!idRevisor) {
            showToast('⚠️ Por favor, seleccione un revisor primero.', 'warning');
            return;
        }

        const articulos = await obtenerTodosEnTienda('articles');
        const articulo  = articulos.find(a => a.id === idArticulo);
        if (!articulo) return;

        articulo.status          = 'en revisión';
        articulo.assignedRevisor = idRevisor;

        await guardarEnTienda('articles', articulo);
        await guardarEnTienda('changeQueue', {
            id:        generarUUID(),
            type:      'ASSIGN_REVISOR',
            data:      { articleId: idArticulo, revisorId: idRevisor },
            timestamp: Date.now()
        });

        showToast(`📋 Asignado a ${idRevisor}. Se sincronizará pronto.`, 'info');
        syncService.verificarConectividad();
        await actualizarListaEditor();
    };

    // Compatibilidad con llamadas antiguas desde HTML inline
    window.app.assignArticle = window.app.asignarArticulo;

    await actualizarListaEditor();
};
