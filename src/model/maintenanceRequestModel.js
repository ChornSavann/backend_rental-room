const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

const MaintenanceRequestModel = {
    async findActiveTenantByRoom(roomId) {
        if (!roomId) return null;
        const [rows] = await pool.query(
            `SELECT id
             FROM tenants
             WHERE room_id = ? AND status IN ('active', 'occupied', 'renting')
             ORDER BY id DESC
             LIMIT 1`,
            [Number(roomId)]
        );
        return rows[0]?.id || null;
    },

    async getAllRequests({ status, room_id, tenant_id } = {}) {
        let sql = `
      SELECT m.*,
             r.room_number,
             t.name_kh AS tenant_name_kh,
             t.name_en AS tenant_name_en,
             t.full_name AS tenant_full_name,
             t.phone AS tenant_phone
      FROM maintenance_requests m
      LEFT JOIN rooms r ON r.room_id = m.room_id
      LEFT JOIN tenants t ON t.id = m.tenant_id
      WHERE 1=1
    `;
        const params = [];

        if (status) {
            sql += ' AND m.status = ?';
            params.push(status);
        }
        if (room_id) {
            sql += ' AND m.room_id = ?';
            params.push(Number(room_id));
        }
        if (tenant_id) {
            sql += ' AND m.tenant_id = ?';
            params.push(Number(tenant_id));
        }

        sql += ' ORDER BY m.created_at DESC, m.request_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getRequestById(id) {
        const [rows] = await pool.query(
            `SELECT m.*,
              r.room_number,
              t.name_kh AS tenant_name_kh,
              t.name_en AS tenant_name_en,
              t.full_name AS tenant_full_name,
              t.phone AS tenant_phone
       FROM maintenance_requests m
       LEFT JOIN rooms r ON r.room_id = m.room_id
       LEFT JOIN tenants t ON t.id = m.tenant_id
       WHERE m.request_id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    async createRequest(payload) {
        const roomId = Number(payload.room_id);
        let tenantId = payload.tenant_id ? Number(payload.tenant_id) : null;

        // បើ Frontend អត់ផ្ញើ tenant_id មក ឲ្យ Backend ជួយរក auto តាម room_id
        if (!tenantId && roomId) {
            tenantId = await this.findActiveTenantByRoom(roomId);
        }

        const [result] = await pool.query(
            `INSERT INTO maintenance_requests (
        room_id, tenant_id, issue_title, description, cost, status
      ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
                roomId,
                tenantId,
                String(payload.issue_title).trim(),
                payload.description || null,
                toDecimal(payload.cost, 0),
                payload.status || 'pending',
            ]
        );
        return this.getRequestById(result.insertId);
    },

    async updateRequest(id, current, payload) {
        const roomId =
            payload.room_id !== undefined ? Number(payload.room_id) : current.room_id;

        let tenantId =
            payload.tenant_id !== undefined
                ? (payload.tenant_id ? Number(payload.tenant_id) : null)
                : current.tenant_id;

        // បើមានការប្តូរបន្ទប់ថ្មី តែមិនបានផ្ញើ tenant_id មក -> រក auto តាមបន្ទប់ថ្មី
        if (
            payload.room_id !== undefined &&
            Number(payload.room_id) !== Number(current.room_id) &&
            payload.tenant_id === undefined
        ) {
            tenantId = await this.findActiveTenantByRoom(roomId);
        }

        await pool.query(
            `UPDATE maintenance_requests
       SET room_id = ?, tenant_id = ?, issue_title = ?,
           description = ?, cost = ?, status = ?
       WHERE request_id = ?`,
            [
                roomId,
                tenantId,
                payload.issue_title !== undefined
                    ? String(payload.issue_title).trim()
                    : current.issue_title,
                payload.description !== undefined
                    ? (payload.description || null)
                    : current.description,
                payload.cost !== undefined
                    ? toDecimal(payload.cost, 0)
                    : toDecimal(current.cost, 0),
                payload.status ?? current.status,
                id,
            ]
        );
        return this.getRequestById(id);
    },

    async deleteRequest(id) {
        const [result] = await pool.query(
            'DELETE FROM maintenance_requests WHERE request_id = ?',
            [id]
        );
        return result.affectedRows > 0;
    },
};

module.exports = MaintenanceRequestModel;