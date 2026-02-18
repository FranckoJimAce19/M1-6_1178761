document.addEventListener('DOMContentLoaded', () => {
    // --- Modelo de Datos ---
    const articulos = [
        { id: 1, titulo: "Inteligencia Artificial en Medicina" },
        { id: 2, titulo: "Análisis de Redes 5G en Zonas Rurales" },
        { id: 3, titulo: "Computación Cuántica: Desafíos Actuales" },
        { id: 4, titulo: "Sostenibilidad en la Industria Textil" }
    ];

    // Clave de Local Storage
    const CLAVE_STORAGE = 'asignaciones_revision_pares';

    // --- Estado ---
    let asignaciones = JSON.parse(localStorage.getItem(CLAVE_STORAGE)) || [];

    // --- Elementos del DOM ---
    const seleccionArticulo = document.getElementById('seleccion-articulo');
    const entradaRevisor = document.getElementById('nombre-revisor');
    const formularioAsignacion = document.getElementById('formulario-asignacion');
    const listaAsignaciones = document.getElementById('lista-asignaciones');
    const tituloArticuloSeleccionado = document.getElementById('titulo-articulo-seleccionado');
    const mensajeError = document.getElementById('mensaje-error');

    // --- Inicialización ---
    function inicializar() {
        // Llenar el select con los artículos
        articulos.forEach(articulo => {
            const opcion = document.createElement('option');
            opcion.value = articulo.id;
            opcion.textContent = articulo.titulo;
            seleccionArticulo.appendChild(opcion);
        });

        // Escuchar cambios en la selección para actualizar la lista
        seleccionArticulo.addEventListener('change', renderizarAsignaciones);
        
        // Renderizar si ya hay algo seleccionado (útil en refrescos de navegador)
        if (seleccionArticulo.value) {
            renderizarAsignaciones();
        }
    }

    // --- Lógica ---

    function guardarEnStorage() {
        localStorage.setItem(CLAVE_STORAGE, JSON.stringify(asignaciones));
    }

    function agregarAsignacion(e) {
        e.preventDefault();
        
        const articuloId = parseInt(seleccionArticulo.value);
        const nombreRevisor = entradaRevisor.value.trim();
        
        if (!articuloId || !nombreRevisor) return;

        // Validación de caracteres especiales (Letras, números, espacios y acentos)
        const regexNombre = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]+$/;
        if (!regexNombre.test(nombreRevisor)) {
            mostrarError("El nombre solo puede contener letras, números y espacios.");
            return;
        }

        // Validación de longitud máxima (60 caracteres)
        if (nombreRevisor.length > 60) {
            mostrarError("El nombre del revisor no puede exceder los 60 caracteres.");
            return;
        }

        // Verificación de duplicados
        const esDuplicado = asignaciones.some(a => 
            a.articuloId === articuloId && 
            a.nombreRevisor.toLowerCase() === nombreRevisor.toLowerCase()
        );

        if (esDuplicado) {
            mostrarError(`El revisor "${nombreRevisor}" ya está asignado a este artículo.`);
            return;
        }

        const nuevaAsignacion = {
            id: Date.now(),
            articuloId,
            nombreRevisor,
            estado: 'Pendiente'
        };

        asignaciones.push(nuevaAsignacion);
        guardarEnStorage();
        renderizarAsignaciones();
        
        // Reiniciar formulario
        entradaRevisor.value = '';
        mensajeError.style.display = 'none';
        console.log("Asignación guardada con éxito.");
    }

    function renderizarAsignaciones() {
        const articuloId = parseInt(seleccionArticulo.value);
        if (!articuloId) {
            tituloArticuloSeleccionado.textContent = "Seleccione un artículo";
            listaAsignaciones.innerHTML = '<p class="estado-vacio">No hay asignaciones para este artículo.</p>';
            return;
        }

        // Actualizar el título de la insignia
        const articulo = articulos.find(a => a.id === articuloId);
        tituloArticuloSeleccionado.textContent = articulo ? articulo.titulo : "Artículo no encontrado";

        // Filtrar asignaciones por este artículo
        const filtradas = asignaciones.filter(a => a.articuloId === articuloId);

        if (filtradas.length === 0) {
            listaAsignaciones.innerHTML = '<p class="estado-vacio">No hay asignaciones para este artículo.</p>';
        } else {
            listaAsignaciones.innerHTML = filtradas.map(a => `
                <div class="item-asignacion">
                    <span class="nombre-revisor">${escaparHTML(a.nombreRevisor)}</span>
                    <span class="etiqueta-estado estado-${a.estado.toLowerCase()}">${a.estado}</span>
                </div>
            `).join('');
        }
    }

    function mostrarError(msg) {
        mensajeError.textContent = msg;
        mensajeError.style.display = 'block';
    }

    function escaparHTML(str) {
        const p = document.createElement('p');
        p.textContent = str;
        return p.innerHTML;
    }

    // --- Escuchadores de Eventos ---
    formularioAsignacion.addEventListener('submit', agregarAsignacion);

    // Ejecutar inicialización
    inicializar();
});
