
import pool from "./db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const ALLOWED_ROLES = ["super_admin", "manager", "staff"];
const ALLOWED_STATUSES = ["active", "inactive"];

function getToken(req) {
    const cookie = req.headers.cookie || "";
    const match = cookie.match(/(?:^|;\s*)admin_token=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

function getIp(req) {
    return (
        req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        null
    );
}

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

async function requireSuperAdmin(req, res) {
    if (!process.env.JWT_SECRET) {
        sendError(res, 500, "Authentication is not configured.");
        return null;
    }

    const token = getToken(req);

    if (!token) {
        sendError(res, 401, "Please sign in.");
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
            sendError(res, 401, "Your administrator account is inactive or unavailable.");
            return null;
        }

        if (rows[0].role !== "super_admin") {
            sendError(res, 403, "Only Super Admins can manage administrators.");
            return null;
        }

        return rows[0];

    } catch {
        sendError(res, 401, "Your session is invalid or expired.");
        return null;
    }
}

async function writeLog(connection, adminId, action, description, ip) {
    await connection.execute(
        `INSERT INTO activity_logs
         (admin_id, action, description, ip_address)
         VALUES (?, ?, ?, ?)`,
        [adminId, action, description, ip]
    );
}

function validatePassword(password) {
    return (
        typeof password === "string" &&
        password.length >= 12 &&
        password.length <= 128
    );
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const currentAdmin = await requireSuperAdmin(req, res);

    if (!currentAdmin) return;

    if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) {
        res.setHeader("Allow", "GET, POST, PATCH, DELETE");
        return sendError(res, 405, "Method not allowed.");
    }

    if (req.method === "GET") {
        try {
            const [admins] = await pool.execute(
                `SELECT
                    id,
                    full_name,
                    email,
                    role,
                    status,
                    last_login,
                    created_at
                 FROM admins
                 ORDER BY created_at DESC`
            );

            return res.status(200).json({
                success: true,
                admins
            });

        } catch (error) {
            console.error("Admin list error:", error.message);
            return sendError(res, 500, "Unable to load administrators.");
        }
    }

    const body = req.body || {};
    const ip = getIp(req);
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // CREATE ADMINISTRATOR
        if (req.method === "POST") {
            const fullName = String(body.full_name || "").trim();
            const email = String(body.email || "").trim().toLowerCase();
            const password = body.password;
            const role = body.role;
            const status = body.status || "active";

            if (!fullName || fullName.length > 150) {
                throw new Error("Enter a valid administrator name.");
            }

            if (
                !email ||
                email.length > 190 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ) {
                throw new Error("Enter a valid email address.");
            }

            if (!validatePassword(password)) {
                throw new Error("Password must contain between 12 and 128 characters.");
            }

            if (!ALLOWED_ROLES.includes(role)) {
                throw new Error("Select a valid administrator role.");
            }

            if (!ALLOWED_STATUSES.includes(status)) {
                throw new Error("Select a valid account status.");
            }

            const passwordHash = await bcrypt.hash(password, 12);

            const [result] = await connection.execute(
                `INSERT INTO admins
                 (full_name, email, password_hash, role, status)
                 VALUES (?, ?, ?, ?, ?)`,
                [fullName, email, passwordHash, role, status]
            );

            await writeLog(
                connection,
                currentAdmin.id,
                "ADMIN_CREATED",
                `Created ${role} account for ${fullName} (${email}).`,
                ip
            );

            await connection.commit();

            return res.status(201).json({
                success: true,
                message: "Administrator created successfully.",
                admin: {
                    id: result.insertId,
                    full_name: fullName,
                    email,
                    role,
                    status
                }
            });
        }

        const id = Number(body.id || req.query?.id);

        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("A valid administrator ID is required.");
        }

        const [targets] = await connection.execute(
            `SELECT id, full_name, email, role, status
             FROM admins
             WHERE id = ?
             FOR UPDATE`,
            [id]
        );

        if (!targets.length) {
            throw new Error("Administrator not found.");
        }

        const target = targets[0];

        // UPDATE ADMINISTRATOR
        if (req.method === "PATCH") {
            const updates = [];
            const values = [];
            const changes = [];

            if (body.full_name !== undefined) {
                const name = String(body.full_name).trim();

                if (!name || name.length > 150) {
                    throw new Error("Enter a valid administrator name.");
                }

                updates.push("full_name = ?");
                values.push(name);
                changes.push("name updated");
            }

            if (body.email !== undefined) {
                const email = String(body.email).trim().toLowerCase();

                if (
                    !email ||
                    email.length > 190 ||
                    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
                ) {
                    throw new Error("Enter a valid email address.");
                }

                updates.push("email = ?");
                values.push(email);
                changes.push("email updated");
            }

            if (body.role !== undefined) {
                if (!ALLOWED_ROLES.includes(body.role)) {
                    throw new Error("Invalid administrator role.");
                }

                if (id === currentAdmin.id && body.role !== "super_admin") {
                    throw new Error("You cannot remove your own Super Admin role.");
                }

                if (body.role !== target.role) {
                    updates.push("role = ?");
                    values.push(body.role);
                    changes.push(`role changed to ${body.role}`);
                }
            }

            if (body.status !== undefined) {
                if (!ALLOWED_STATUSES.includes(body.status)) {
                    throw new Error("Invalid account status.");
                }

                if (id === currentAdmin.id && body.status !== "active") {
                    throw new Error("You cannot deactivate your own account.");
                }

                if (body.status !== target.status) {
                    updates.push("status = ?");
                    values.push(body.status);
                    changes.push(`status changed to ${body.status}`);
                }
            }

            if (body.password !== undefined) {
                if (!validatePassword(body.password)) {
                    throw new Error("Password must contain between 12 and 128 characters.");
                }

                const passwordHash = await bcrypt.hash(body.password, 12);

                updates.push("password_hash = ?");
                values.push(passwordHash);
                changes.push("password reset");
            }

            if (!updates.length) {
                throw new Error("No changes were provided.");
            }

            const losingSuperAdmin =
                target.role === "super_admin" &&
                target.status === "active" &&
                (
                    body.role === "manager" ||
                    body.role === "staff" ||
                    body.status === "inactive"
                );

            if (losingSuperAdmin) {
                const [activeAdmins] = await connection.execute(
                    `SELECT id FROM admins
                     WHERE role = 'super_admin'
                     AND status = 'active'
                     FOR UPDATE`
                );

                if (activeAdmins.length <= 1) {
                    throw new Error("You cannot remove the last active Super Admin.");
                }
            }

            values.push(id);

            await connection.execute(
                `UPDATE admins SET ${updates.join(", ")} WHERE id = ?`,
                values
            );

            await writeLog(
                connection,
                currentAdmin.id,
                "ADMIN_UPDATED",
                `Updated administrator ${target.full_name} (${target.email}): ${changes.join(", ")}.`,
                ip
            );

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Administrator updated successfully."
            });
        }

        // DELETE ADMINISTRATOR
        if (req.method === "DELETE") {
            if (id === currentAdmin.id) {
                throw new Error("You cannot delete your own account.");
            }

            if (target.role === "super_admin" && target.status === "active") {
                const [activeAdmins] = await connection.execute(
                    `SELECT id FROM admins
                     WHERE role = 'super_admin'
                     AND status = 'active'
                     FOR UPDATE`
                );

                if (activeAdmins.length <= 1) {
                    throw new Error("You cannot delete the last active Super Admin.");
                }
            }

            await writeLog(
                connection,
                currentAdmin.id,
                "ADMIN_DELETED",
                `Deleted administrator ${target.full_name} (${target.email}), ID ${target.id}.`,
                ip
            );

            // Preserve the old audit entries while removing the
            // foreign-key reference to the deleted administrator.
            await connection.execute(
                `UPDATE activity_logs
                 SET description = CONCAT(
                     COALESCE(description, ''),
                     ' [Account removed: ',
                     ?,
                     ' (',
                     ?,
                     ')]'
                 ),
                 admin_id = NULL
                 WHERE admin_id = ?`,
                [target.full_name, target.email, id]
            );

            await connection.execute(
                "DELETE FROM admins WHERE id = ?",
                [id]
            );

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Administrator deleted successfully."
            });
        }

    } catch (error) {
        await connection.rollback();

        if (error.code === "ER_DUP_ENTRY") {
            return sendError(res, 409, "That email address is already in use.");
        }

        if (
            error.message === "Administrator not found." ||
            error.message === "A valid administrator ID is required."
        ) {
            return sendError(res, 404, error.message);
        }

        console.error("Admin management error:", error.message);

        return sendError(res, 400, error.message || "Administrator operation failed.");

    } finally {
        connection.release();
    }
}
