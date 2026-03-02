const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');

app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend (un nivel arriba de /server)
app.use(express.static(path.join(__dirname, '..')));

// Función para leer DB con seguridad
const readDB = () => {
    try {
        const content = fs.readFileSync(DB_PATH, 'utf-8');
        return content ? JSON.parse(content) : { asignaciones: [] };
    } catch (e) {
        return { asignaciones: [] };
    }
};

app.get('/api/sync', (req, res) => {
    const db = readDB();
    res.json(db.asignaciones || []);
});

app.post('/api/sync', (req, res) => {
    const data = req.body;
    const db = readDB();
    if (!db.asignaciones.find(a => a.timestamp === data.timestamp)) {
        db.asignaciones.push(data);
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
        console.log("Sincronización exitosa:", data.revisor);
    }

    res.status(200).json({ status: 'ok' });
});

app.get('/api/articulos', (req, res) => {
    res.json([
        { id: 1, titulo: "Inteligencia Artificial en Medicina", estado: "enviado" },
        { id: 2, titulo: "Análisis de Redes 5G en Zonas Rurales", estado: "asignado" },
        { id: 3, titulo: "Computación Cuántica: Desafíos Actuales", estado: "revision" },
        { id: 4, titulo: "Sostenibilidad en la Industria Textil", estado: "enviado" }
    ]);
});

app.listen(PORT, () => {
    console.log(`Servidor PWA M1.7 corriendo en http://localhost:${PORT}`);
});
