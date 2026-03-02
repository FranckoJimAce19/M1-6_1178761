import { getAll, put, remove } from './db.js';

const API_URL = '/api/sync';
const syncIndicator = document.getElementById('sync-status');
const syncText = syncIndicator.querySelector('.status-text');

let syncInterval = null;
const CINCO_MINUTOS = 5 * 60 * 1000;

export async function checkConnectivity() {
    await new Promise(r => setTimeout(r, 100));

    if (navigator.onLine) {
        syncIndicator.classList.remove('offline');
        syncIndicator.classList.add('online');
        syncText.textContent = 'En línea';
        
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
        }
        
        await processQueue();
        await downloadAssignments(); 
    } else {
        syncIndicator.classList.remove('online');
        syncIndicator.classList.add('offline');
        syncText.textContent = 'Sin conexión';
        if (!syncInterval) {
            syncInterval = setInterval(checkConnectivity, CINCO_MINUTOS);
        }
    }
}

export async function downloadAssignments() {
    if (!navigator.onLine) return;
    
    try {
        const response = await fetch(API_URL);
        if (response.ok) {
            const data = await response.json();
            console.log(`Servidor devolvió ${data.length} asignaciones.`);
            
            const locales = await getAll('asignaciones');
            
            for (const asig of data) {
                const existe = locales.some(l => l.timestamp === asig.timestamp);
                if (!existe) {
                    asig.sync = true;
                    await put('asignaciones', asig);
                }
            }
            window.dispatchEvent(new CustomEvent('sync-complete'));
        }
    } catch (error) {
        console.error("Error al descargar asignaciones:", error);
    }
}

async function processQueue() {
    if (!navigator.onLine) return;

    const queue = await getAll('colaCambios');
    if (queue.length === 0) return;

    syncIndicator.classList.add('syncing');
    syncText.textContent = 'Sincronizando...';

    for (const item of queue) {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item.data)
            });

            if (response.ok) {
                await remove('colaCambios', item.id);
                
                const original = item.data;
                const asignaciones = await getAll('asignaciones');
                const local = asignaciones.find(a => a.timestamp === original.timestamp);
                if (local) {
                    local.sync = true;
                    await put('asignaciones', local);
                }
            }
        } catch (error) {
            console.error("Error de sincronización:", error);
            break; // Detener si falla la red
        }
    }

    syncIndicator.classList.remove('syncing');
    checkConnectivity(); 
    window.dispatchEvent(new CustomEvent('sync-complete'));
}