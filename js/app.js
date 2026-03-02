import { getAll, put } from './modules/db.js';
import { articulosIniciales } from './modules/mockData.js';
import { checkConnectivity, downloadAssignments } from './modules/servicioSincronizacion.js';

// --- Elementos del DOM ---

const selectArticulo = document.getElementById('seleccion-articulo');
const formularioAsignacion = document.getElementById('formulario-asignacion');
const nombreRevisorInput = document.getElementById('nombre-revisor');
const listaAsignaciones = document.getElementById('lista-asignaciones');
const mensajeError = document.getElementById('mensaje-error');

const detalleFormulario = document.getElementById('detalle-formulario');

// --- Inicialización ---
async function init() {
    // 1. Cargar artículos iniciales si la DB está vacía
    const articulosExistentes = await getAll('articulos');
    if (articulosExistentes.length === 0) {
        for (const art of articulosIniciales) {
            await put('articulos', art);
        }
    }

    renderSelect();
    
    // 2. Escuchar eventos
    selectArticulo.addEventListener('change', () => {
        detalleFormulario.style.display = 'block';
        renderAsignaciones();
    });
    formularioAsignacion.addEventListener('submit', handleAsignacion);
    
    // 3. Monitor de sincronización
    window.addEventListener('sync-complete', renderAsignaciones);
    checkConnectivity();
    
    // 4. Descargar datos existentes del servidor
    downloadAssignments();
}

// --- Renderizado ---
async function renderSelect() {
    const articulos = await getAll('articulos');
    selectArticulo.innerHTML = '<option value="" disabled selected>Elija un artículo...</option>' + 
        articulos.map(art => `<option value="${art.id}">${art.titulo}</option>`).join('');
}

async function renderAsignaciones() {
    const articuloId = parseInt(selectArticulo.value);
    if (!articuloId) {
        detalleFormulario.style.display = 'none';
        return;
    }

    const todas = await getAll('asignaciones');
    const filtradas = todas.filter(asig => asig.articuloId === articuloId);

    if (filtradas.length === 0) {
        listaAsignaciones.innerHTML = '<p class="empty-state">No hay revisores asignados aún.</p>';
    } else {
        listaAsignaciones.innerHTML = filtradas.map(asig => `
            <div class="item-asignacion">
                <span class="nombre-revisor">${escaparHTML(asig.revisor)}</span>
                <span class="status-badge status-${asig.sync ? 'revision' : 'enviado'}">
                    ${asig.sync ? 'Sincronizado' : 'Pendiente Sync'}
                </span>
            </div>
        `).join('');
    }
}

function escaparHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// --- Lógica de Negocio ---
async function handleAsignacion(e) {
    e.preventDefault();
    const articuloId = parseInt(selectArticulo.value);
    const nombre = nombreRevisorInput.value.trim();

    if (!articuloId || !nombre) return;
    const regex = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]+$/;
    if (!regex.test(nombre)) {
        showError("El nombre solo puede contener letras, números y espacios.");
        return;
    }
    if (nombre.length > 60) {
        showError("El nombre del revisor no puede exceder los 60 caracteres.");
        return;
    }
    const todas = await getAll('asignaciones');
    const esDuplicado = todas.some(a => 
        a.articuloId === articuloId && 
        a.revisor.toLowerCase() === nombre.toLowerCase()
    );

    if (esDuplicado) {
        showError(`El revisor "${nombre}" ya está asignado a este artículo.`);
        return;
    }

    const nuevaAsignacion = {

        articuloId,
        revisor: nombre,
        timestamp: Date.now(),
        sync: false
    };
    await put('asignaciones', nuevaAsignacion);
    await put('colaCambios', {
        tipo: 'CREATE_ASSIGNMENT',
        data: nuevaAsignacion,
        timestamp: Date.now()
    });
    checkConnectivity();
    nombreRevisorInput.value = '';
    mensajeError.style.display = 'none';
    renderAsignaciones();
}

function showError(msg) {
    mensajeError.textContent = msg;
    mensajeError.style.display = 'block';
}

init();

