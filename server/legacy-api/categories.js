
import pool from "./db.js";
import jwt from "jsonwebtoken";

async function verifyAdmin(req) {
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
        return false;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [admins] = await pool.execute(
        "SELECT id, status FROM admins WHERE id = ? LIMIT 1",
        [decoded.id]
    );

    return admins.length > 0 && admins[0].status === "active";
}

function makeSlug(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function parseBody(req) {
    return typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body || {};
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    try {
        const authenticated = await verifyAdmin(req);

        if (!authenticated) {
            return res.status(401).json({
                success: false,
                message: "Administrator authentication required."
            });
        }

        // GET: List categories and their product counts.
        if (req.method === "GET") {
            const [categories] = await pool.query(`
                SELECT
                    c.id,
                    c.name,
                    c.slug,
                    c.description,
                    c.created_at,
                    COUNT(p.id) AS product_count
                FROM categories c
                LEFT JOIN products p ON p.category_id = c.id
                GROUP BY
                    c.id,
                    c.name,
                    c.slug,
                    c.description,
                    c.created_at
                ORDER BY c.name ASC
            `);

            return res.status(200).json({
                success: true,
                count: categories.length,
                categories
            });
        }

        // POST: Create a category.
        if (req.method === "POST") {
            const body = parseBody(req);
            const name = String(body.name || "").trim();
            const description = String(body.description || "").trim();
            const slug = makeSlug(body.slug || name);

            if (!name || name.length > 150) {
                return res.status(400).json({
                    success: false,
                    message: "Category name is required and must be 150 characters or fewer."
                });
            }

            if (!slug || slug.length > 150) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid category slug."
                });
            }

            const [result] = await pool.execute(
                `INSERT INTO categories (name, slug, description)
                 VALUES (?, ?, ?)`,
                [name, slug, description || null]
            );

            return res.status(201).json({
                success: true,
                message: "Category created successfully.",
                category: {
                    id: result.insertId,
                    name,
                    slug,
                    description: description || null,
                    product_count: 0
                }
            });
        }

        // PATCH: Update a category.
        if (req.method === "PATCH") {
            const body = parseBody(req);
            const id = Number(body.id);
            const name = String(body.name || "").trim();
            const description = String(body.description || "").trim();
            const slug = makeSlug(body.slug || name);

            if (!Number.isInteger(id) || id < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid category ID is required."
                });
            }

            if (!name || name.length > 150 || !slug || slug.length > 150) {
                return res.status(400).json({
                    success: false,
                    message: "Valid category name and slug are required."
                });
            }

            const [result] = await pool.execute(
                `UPDATE categories
                 SET name = ?, slug = ?, description = ?
                 WHERE id = ?`,
                [name, slug, description || null, id]
            );

            if (result.affectedRows === 0) {
                const [existing] = await pool.execute(
                    "SELECT id FROM categories WHERE id = ? LIMIT 1",
                    [id]
                );

                if (existing.length === 0) {
                    return res.status(404).json({
                        success: false,
                        message: "Category not found."
                    });
                }
            }

            return res.status(200).json({
                success: true,
                message: "Category updated successfully."
            });
        }

        // DELETE: Only delete categories with no assigned products.
        if (req.method === "DELETE") {
            const body = parseBody(req);
            const id = Number(body.id);

            if (!Number.isInteger(id) || id < 1) {
                return res.status(400).json({
                    success: false,
                    message: "A valid category ID is required."
                });
            }

            const connection = await pool.getConnection();

            try {
                await connection.beginTransaction();

                const [categories] = await connection.execute(
                    "SELECT id FROM categories WHERE id = ? FOR UPDATE",
                    [id]
                );

                if (categories.length === 0) {
                    await connection.rollback();

                    return res.status(404).json({
                        success: false,
                        message: "Category not found."
                    });
                }

                const [products] = await connection.execute(
                    "SELECT COUNT(*) AS total FROM products WHERE category_id = ?",
                    [id]
                );

                if (Number(products[0].total) > 0) {
                    await connection.rollback();

                    return res.status(409).json({
                        success: false,
                        message: "This category contains products. Move those products to another category before deleting it."
                    });
                }

                await connection.execute(
                    "DELETE FROM categories WHERE id = ?",
                    [id]
                );

                await connection.commit();

                return res.status(200).json({
                    success: true,
                    message: "Category deleted successfully."
                });
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        }

        res.setHeader("Allow", "GET, POST, PATCH, DELETE");

        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });

    } catch (error) {
        console.error("Categories API error:", error.message);

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Your admin session is invalid or expired."
            });
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A category with this URL slug already exists."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to process the categories request."
        });
    }
}
