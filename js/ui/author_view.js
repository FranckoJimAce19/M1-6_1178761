/**
 * @file ui/author_view.js
 * @description Vista del rol Autor.
 *
 * Permite al usuario crear y enviar artículos académicos para revisión.
 * Los artículos se guardan primero en IndexedDB (modo Offline-First) y se
 * sincronizan con el servidor cuando hay conexión disponible.
 */
import { guardarEnTienda, obtenerTodosEnTienda, generarUUID } from '../persistence/db.js';
import { syncService, showToast, tiempoRelativo } from '../logic/sync_service.js';

/**
 * Renderiza el Panel de Autor dentro del contenedor especificado.
 * @param {HTMLElement} contenedor - Elemento del DOM donde se inyecta la vista.
 * @param {AbortSignal} senal - Señal de cancelación para limpiar listeners al cambiar de rol.
 */
export const renderAuthorView = async (contenedor, senal) => {
    // Sincronización proactiva al cargar la vista
    syncService.verificarConectividad();

    contenedor.innerHTML = `
        <div class="view-header">
            <h2>Panel de Autor</h2>
            <p>Gestiona y envía tus artículos científicos para revisión.</p>
        </div>
        <section id="seccion-subir-articulo" class="form-container">
            <h3>Subir Nuevo Artículo</h3>
            <form id="formulario-articulo" class="premium-form">
                <div>
                    <label for="titulo-articulo">Título del Artículo:</label>
                    <input type="text" id="titulo-articulo" required placeholder="Ej. Redes Neuronales en Diagnóstico Médico">
                </div>
                <div>
                    <label for="url-articulo">URL del Documento:</label>
                    <input type="url" id="url-articulo" required placeholder="https://ejemplo.com/documento.pdf">
                </div>
                <button type="submit" id="btn-enviar">📤 Enviar a Revisión</button>
            </form>
        </section>
        <hr>
        <section id="mis-articulos">
            <h3>Mis Artículos</h3>
            <div id="lista-articulos">Cargando...</div>
        </section>
    `;

    const formulario   = document.getElementById('formulario-articulo');
    const listaEl      = document.getElementById('lista-articulos');
    const btnEnviar    = document.getElementById('btn-enviar');

    /**
     * Actualiza la lista de artículos del autor leyendo desde IndexedDB.
     * Muestra comentarios de revisores y estado de sincronización por artículo.
     */
    const actualizarLista = async () => {
        if (!document.getElementById('lista-articulos')) return;

        const articulos    = await obtenerTodosEnTienda('articles');
        const comentarios  = await obtenerTodosEnTienda('comments');
        const cola         = await obtenerTodosEnTienda('changeQueue');
        const idsPendientes = new Set(
            cola.filter(c => c.type === 'CREATE_ARTICLE').map(c => c.data.id)
        );

        if (articulos.length === 0) {
            listaEl.innerHTML = '<p class="empty-state">📝 No has subido artículos aún.</p>';
            return;
        }

        listaEl.innerHTML = articulos.map(art => {
            const comentariosDelArticulo = comentarios.filter(c => c.articleId === art.id);
            const estaPendiente          = idsPendientes.has(art.id);

            const htmlComentarios = comentariosDelArticulo.length > 0
                ? `<div class="article-comments">
                    <h5>💬 Comentarios de Revisores:</h5>
                    <ul>${comentariosDelArticulo.map(c =>
                        `<li><strong>${c.revisorId}:</strong> ${c.content}
                         <span class="time-ago">${tiempoRelativo(c.timestamp)}</span></li>`
                    ).join('')}</ul>
                   </div>`
                : '<p class="muted-note"><em>Aún no hay comentarios.</em></p>';

            return `
                <div class="article-card author-card ${estaPendiente ? 'pending-sync' : ''}">
                    <div class="card-badges">
                        ${estaPendiente
                            ? '<span class="badge badge-warning">⏳ Pendiente de subir</span>'
                            : '<span class="badge badge-success">✓ Sincronizado</span>'}
                    </div>
                    <h4>${art.title}</h4>
                    <p>Estado: <strong>${art.status}</strong></p>
                    <p class="time-ago">🕐 ${tiempoRelativo(art.timestamp)}</p>
                    <a href="${art.url}" target="_blank" rel="noopener" class="article-link">🔗 Ver documento</a>
                    ${htmlComentarios}
                </div>
            `;
        }).join('');
    };

    // Escuchar eventos globales de sincronización (se limpian automáticamente al cambiar rol)
    window.addEventListener('sync-data-received', actualizarLista, { signal: senal });
    window.addEventListener('sync-complete',      actualizarLista, { signal: senal });

    /**
     * Maneja el envío del formulario de nuevo artículo.
     * Guarda localmente en IndexedDB y encola el cambio para sincronización.
     */
    formulario.onsubmit = async (evento) => {
        evento.preventDefault();
        btnEnviar.disabled     = true;
        btnEnviar.textContent  = 'Guardando...';

        const idArticulo  = generarUUID();
        const nuevoArticulo = {
            id:        idArticulo,
            title:     document.getElementById('titulo-articulo').value.trim(),
            url:       document.getElementById('url-articulo').value.trim(),
            status:    'pendiente de asignar',
            timestamp: Date.now(),
            authorId:  1 // ID de autor simulado
        };

        try {
            // 1. Guardar en IndexedDB (funciona offline)
            await guardarEnTienda('articles', nuevoArticulo);
            // 2. Registrar en la cola de cambios para sincronización posterior
            await guardarEnTienda('changeQueue', {
                id:        generarUUID(),
                type:      'CREATE_ARTICLE',
                data:      nuevoArticulo,
                timestamp: Date.now()
            });
            showToast('📄 Artículo guardado localmente', 'info');
            syncService.verificarConectividad();
            formulario.reset();
            await actualizarLista();
        } catch (err) {
            showToast('❌ Error al guardar el artículo', 'error');
            console.error('[AUTOR]', err);
        } finally {
            btnEnviar.disabled    = false;
            btnEnviar.textContent = '📤 Enviar a Revisión';
        }
    };

    await actualizarLista();
};
