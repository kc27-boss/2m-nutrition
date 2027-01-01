import jwt from "jsonwebtoken";
import pool from "./db.js";
import { getCookie } from "./security.js";

export function sendApiError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

export async function requireAdmin(req, res, allowedRoles = null) {
    if (!process.env.JWT_SECRET) {
        sendApiError(res, 500, "Authentication is not configured.");
        return null;
    }

    const token = getCookie(req, "admin_token");

    if (!token) {
        sendApiError(res, 401, "Please sign in.");
        return null;
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const [rows] = await pool.execute(
            `SELECT id, full_name, email, role, status
             FROM admins
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (!rows.length || rows[0].status !== "active") {
            sendApiError(res, 401, "Your administrator account is unavailable.");
            return null;
        }

        if (
            Array.isArray(allowedRoles) &&
            !allowedRoles.includes(rows[0].role)
        ) {
            sendApiError(res, 403, "You do not have permission for this action.");
            return null;
        }

        return rows[0];
    } catch (error) {
        if (
            error?.name === "JsonWebTokenError" ||
            error?.name === "TokenExpiredError"
        ) {
            sendApiError(res, 401, "Your session is invalid or expired.");
            return null;
        }

        throw error;
    }
}
