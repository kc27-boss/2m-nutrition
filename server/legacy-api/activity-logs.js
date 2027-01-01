import pool from "./db.js";
import { requireAdmin } from "../../lib/admin-auth.js";
import { setSecurityHeaders } from "../../lib/security.js";

export default async function handler(req, res) {
    setSecurityHeaders(res);

    const admin = await requireAdmin(req, res, ["super_admin", "manager"]);
    if (!admin) return;

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {
        const [logs] = await pool.query(`
            SELECT
                al.id,
                al.admin_id,
                al.action,
                al.description,
                al.ip_address,
                al.created_at,
                a.full_name AS administrator_name,
                a.email AS administrator_email
            FROM activity_logs al
            LEFT JOIN admins a ON a.id = al.admin_id
            ORDER BY al.created_at DESC
            LIMIT 500
        `);

        return res.status(200).json({
            success: true,
            logs
        });
    } catch (error) {
        console.error("Activity log load error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load activity logs."
        });
    }
}
