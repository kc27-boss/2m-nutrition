
import jwt from "jsonwebtoken";
import pool from "./db.js";

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "GET") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {

        const cookies = (req.headers.cookie || "")
            .split(";")
            .reduce((result, cookie) => {

                const [key, ...value] = cookie.trim().split("=");

                if (key) {
                    result[key] = value.join("=");
                }

                return result;

            }, {});

        const token = cookies.admin_token;

        if (!token || !process.env.JWT_SECRET) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const [admins] = await pool.execute(
            `SELECT id, full_name, email, role, status
             FROM admins
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (admins.length === 0 || admins[0].status !== "active") {
            return res.status(401).json({
                success: false,
                message: "Administrator account is unavailable."
            });
        }

        const admin = admins[0];

        return res.status(200).json({
            success: true,
            admin: {
                id: admin.id,
                full_name: admin.full_name,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {

        console.error("Admin verification error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired session."
        });

    }

}
