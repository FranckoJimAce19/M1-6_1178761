/**
 * @file ui/revisor_view.js
 * @description Vista del rol Revisor.
 *
 * Permite al revisor seleccionar su perfil, ver los artículos asignados,
 * visualizar sus comentarios anteriores y añadir nuevos comentarios.
 * Los comentarios se guardan en IndexedDB y se sincronizan con el servidor.
 */
import { obtenerTodosEnTienda, guardarEnTienda, generarUUID } from '../persistence/db.js';
import { syncService, showToast, tiempoRelativo } from '../logic/sync_service.js';

/**
 * Renderiza el Panel de Revisor dentro del contenedor especificado.
 * @param {HTMLElement} contenedor - Elemento del DOM donde se inyecta la vista.
 * @param {AbortSignal} senal - Señal de cancelación para limpiar listeners al cambiar de rol.
 */
export const renderRevisorView = async (contenedor, senal) => {
    syncService.verificarConectividad();

    contenedor.innerHTML = `
        <div class="view-header">
            <h2>Panel de Revisor</h2>
            <p>Selecciona tu perfil de revisor:</p>
            <div class="role-picker">
                <button id="btn-revisor1" class="role-btn active">👤 Revisor 1 (Ingeniería)</button>
                <button id="btn-revisor2" class="role-btn">👤 Revisor 2 (Software)</button>
            </div>
        </div>
        <section id="articulos-asignados" class="list-container">
            <h3>Artículos Asignados</h3>
            <div id="lista-revisor" class="grid-list">Cargando...</div>
        </section>
        <div id="modal-comentario" class="modal-backdrop" style="display:none;">
            <div class="modal-content premium-form">
                <h3>💬 Dejar Comentario</h3>
                <form id="formulario-comentario">
                    <input type="hidden" id="id-articulo-actual">
                    <div>
                        <label>Título del Comentario:</label>
                        <input type="text" id="titulo-comentario" required placeholder="Ej. Corrección metodológica">
                    </div>
                    <div>
                        <label>Contenido:</label>
                        <textarea id="contenido-comentario" required placeholder="Escriba su comentario detallado aquí..."></textarea>
                    </div>
                    <div class="modal-actions">
                        <button type="submit" id="btn-enviar-comentario">✅ Enviar Comentario</button>
                        <button type="button" class="btn-cancel"
                            onclick="document.getElementById('modal-comentario').style.display='none'">
                            Cancelar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;

    /** @type {string} ID del perfil de revisor activo ('revisor_1' o 'revisor_2'). */
    let idRevisorActivo = 'revisor_1';

    const listaEl         = document.getElementById('lista-revisor');
    const modal           = document.getElementById('modal-comentario');
    const formularioComentario = document.getElementById('formulario-comentario');

    /**
     * Actualiza la lista de artículos asignados al revisor activo.
     * Muestra comentarios previos y estado de sincronización por artículo.
     */
    const actualizarListaRevisor = async () => {
        if (!document.getElementById('lista-revisor')) return;

        const todosLosArticulos = await obtenerTodosEnTienda('articles');
        const asignados         = todosLosArticulos.filter(
            art => art.assignedRevisor === idRevisorActivo
        );

        if (asignados.length === 0) {
            listaEl.innerHTML = `<p class="empty-state">📭 No tienes artículos asignados como <strong>${idRevisorActivo}</strong>.</p>`;
            return;
        }

        const todosLosComentarios = await obtenerTodosEnTienda('comments');
        const cola                = await obtenerTodosEnTienda('changeQueue');
        const comentariosPendientes = new Set(
            cola.filter(c => c.type === 'ADD_COMMENT').map(c => c.data.articleId)
        );

        listaEl.innerHTML = asignados.map(art => {
            const estaPendiente        = comentariosPendientes.has(art.id);
            const misComentarios       = todosLosComentarios.filter(
                c => c.articleId === art.id && c.revisorId === idRevisorActivo
            );
            const seccionMisComentarios = misComentarios.length > 0
                ? `<div class="my-comments">
                    <h6>Mis comentarios:</h6>
                    ${misComentarios.map(c => `
                        <div class="comment-item">
                            <strong>${c.title}</strong>
                            <p>${c.content}</p>
                            <span class="time-ago">${tiempoRelativo(c.timestamp)}</span>
                        </div>`).join('')}
                   </div>`
                : '';

            return `
            <div class="article-card revisor-card ${estaPendiente ? 'pending-sync' : ''}">
                <div class="card-badges">
                    ${estaPendiente ? '<span class="badge badge-warning">⏳ Comentario pendiente de subir</span>' : ''}
                </div>
                <h4>${art.title}</h4>
                <p>Estado: <strong>${art.status}</strong></p>
                <p class="time-ago">🕐 ${tiempoRelativo(art.timestamp)}</p>
                <a href="${art.url}" target="_blank" rel="noopener" class="article-link">🔗 Ver documento</a>
                ${seccionMisComentarios}
                <button onclick="window.app.abrirModalComentario('${art.id}')" ${estaPendiente ? 'disabled' : ''} class="btn-comment">
                    ${estaPendiente ? '⏳ Sincronizando...' : '💬 Añadir Comentario'}
                </button>
            </div>
        `;}).join('');
    };

    /**
     * Cambia el perfil de revisor activo y recarga la lista.
     * @param {string} nuevoId - Nuevo ID de revisor ('revisor_1' o 'revisor_2').
     */
    const cambiarRevisor = (nuevoId) => {
        idRevisorActivo = nuevoId;
        document.getElementById('btn-revisor1').classList.toggle('active', nuevoId === 'revisor_1');
        document.getElementById('btn-revisor2').classList.toggle('active', nuevoId === 'revisor_2');
        actualizarListaRevisor();
    };

    document.getElementById('btn-revisor1').addEventListener('click', () => cambiarRevisor('revisor_1'), { signal: senal });
    document.getElementById('btn-revisor2').addEventListener('click', () => cambiarRevisor('revisor_2'), { signal: senal });

    window.addEventListener('sync-data-received', actualizarListaRevisor, { signal: senal });
    window.addEventListener('sync-complete',      actualizarListaRevisor, { signal: senal });

    /**
     * Abre el modal de comentario para el artículo indicado.
     * @param {string} idArticulo - UUID del artículo a comentar.
     */
    window.app.abrirModalComentario = (idArticulo) => {
        document.getElementById('id-articulo-actual').value = idArticulo;
        modal.style.display = 'block';
    };

    // Alias en inglés para compatibilidad
    window.app.openCommentModal = window.app.abrirModalComentario;

    /**
     * Maneja el envío del formulario de comentario.
     * Guarda en IndexedDB y encola para sincronización posterior.
     */
    formularioComentario.onsubmit = async (evento) => {
        evento.preventDefault();
        const btnEnviar       = document.getElementById('btn-enviar-comentario');
        btnEnviar.disabled    = true;
        btnEnviar.textContent = 'Guardando...';

        const idArticulo   = document.getElementById('id-articulo-actual').value;
        const idComentario = generarUUID();
        const nuevoComentario = {
            id:        idComentario,
            articleId: idArticulo,
            revisorId: idRevisorActivo,
            title:     document.getElementById('titulo-comentario').value.trim(),
            content:   document.getElementById('contenido-comentario').value.trim(),
            timestamp: Date.now()
        };

        try {
            await guardarEnTienda('comments', nuevoComentario);
            await guardarEnTienda('changeQueue', {
                id:        generarUUID(),
                type:      'ADD_COMMENT',
                data:      nuevoComentario,
                timestamp: Date.now()
            });
            showToast('💬 Comentario guardado localmente', 'info');
            syncService.verificarConectividad();
            modal.style.display = 'none';
            formularioComentario.reset();
            await actualizarListaRevisor();
        } catch (err) {
            showToast('❌ Error al guardar el comentario', 'error');
            console.error('[REVISOR]', err);
        } finally {
            btnEnviar.disabled    = false;
            btnEnviar.textContent = '✅ Enviar Comentario';
        }
    };

    await actualizarListaRevisor();
};
