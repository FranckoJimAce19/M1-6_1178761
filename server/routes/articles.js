/**
 * server/routes/articles.js
 * Controller for article management.
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// List articles
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM articles');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update article status/assignment
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { status, assignedRevisor } = req.body;
    try {
        await pool.query(
            'UPDATE articles SET status = ?, assignedRevisor = ? WHERE id = ?',
            [status, assignedRevisor, id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
