/**
 * server/routes/comments.js
 * Controller for comment management.
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { calculateFinalStatus } = require('../logic/status_manager');

// Add comment
router.post('/', async (req, res) => {
    const { articleId, revisorId, title, content, timestamp } = req.body;
    try {
        await pool.query(
            'INSERT INTO comments (articleId, revisorId, title, content, timestamp) VALUES (?, ?, ?, ?, ?)',
            [articleId, revisorId, title, content, timestamp]
        );
        
        // Recalculate article status based on new input
        const newStatus = await calculateFinalStatus(articleId);
        
        res.json({ success: true, newStatus });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// List comments for an article
router.get('/:articleId', async (req, res) => {
    const { articleId } = req.params;
    try {
        const [rows] = await pool.query('SELECT * FROM comments WHERE articleId = ?', [articleId]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
