
import pool from "./db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
    getRequestIp,
    isHttpsRequest
} from "../../lib/security.js";
import { checkRateLimit } from "../../lib/rate-limit.js";

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });
    }

    try {
        const { email, password } = req.body || {};
        const normalizedEmail = String(email || "").trim().toLowerCase();
        const ip = getRequestIp(req);
        const rateLimitKey = `${ip}:${normalizedEmail}`;
        const rateLimit = await checkRateLimit(
            pool,
            "admin-login",
            rateLimitKey,
            {
                windowMs: 15 * 60 * 1000,
                maxAttempts: 10
            }
        );

        if (!rateLimit.allowed) {
            res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
            return res.status(429).json({
                success: false,
                message: "Too many login attempts. Please try again later."
            });
        }

        if (!normalizedEmail || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const [admins] = await pool.execute(
            `SELECT id, full_name, email, password_hash, role, status
             FROM admins
             WHERE email = ?
             LIMIT 1`,
            [normalizedEmail]
        );

        if (admins.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const admin = admins[0];

        if (admin.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            admin.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const token = jwt.sign(
            {
                id: admin.id,
                email: admin.email,
                role: admin.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        await pool.execute(
            "UPDATE admins SET last_login = CURRENT_TIMESTAMP WHERE id = ?",
            [admin.id]
        );

        await pool.execute(
            `INSERT INTO activity_logs
             (admin_id, action, description, ip_address)
             VALUES (?, 'ADMIN_LOGIN', 'Administrator login succeeded.', ?)`,
            [admin.id, ip]
        );

        const isHttps = isHttpsRequest(req);

        res.setHeader(
            "Set-Cookie",
            `admin_token=${token}; HttpOnly; ${isHttps ? "Secure;" : ""} SameSite=Strict; Path=/; Max-Age=28800`
        );

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            admin: {
                id: admin.id,
                full_name: admin.full_name,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.error("Admin login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to complete login."
        });
    }
}
