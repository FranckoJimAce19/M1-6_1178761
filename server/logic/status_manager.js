/**
 * server/logic/status_manager.js
 * Consolidates reviewer feedback to determine the final decision status.
 */
const { pool } = require('../db');

const calculateFinalStatus = async (articleId) => {
    try {
        // Fetch all comments (decisions) for this article
        const [comments] = await pool.query(
            'SELECT revisorId, title FROM comments WHERE articleId = ?',
            [articleId]
        );

        if (comments.length === 0) return 'pendiente de asignar';

        let accepted = 0;
        let rejected = 0;

        // In this MVP, we assume the comment title contains 'Aceptado' or 'Rechazado' 
        // Or we could add a structured 'decision' field to the comment table.
        // Let's assume a convention for now or plan to add the field.
        comments.forEach(c => {
            const decision = c.title.toLowerCase();
            if (decision.includes('acepta')) accepted++;
            else if (decision.includes('rechaza')) rejected++;
        });

        // Determine status based on counts
        let finalStatus = '';
        if (accepted > 0 && rejected === 0) {
            finalStatus = `Aceptado (${accepted} aceptados)`;
        } else if (rejected > 0) {
            finalStatus = `Rechazado con comentarios (${accepted} aceptados, ${rejected} rechazados)`;
        } else {
            finalStatus = 'En revisión';
        }

        // Update the article record
        await pool.query(
            'UPDATE articles SET status = ? WHERE id = ?',
            [finalStatus, articleId]
        );

        return finalStatus;
    } catch (err) {
        console.error('Error calculating status:', err);
        throw err;
    }
};

module.exports = { calculateFinalStatus };
