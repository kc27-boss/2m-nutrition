
import db from "./db.js";
import jwt from "jsonwebtoken";

function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function getToken(req) {
    const cookies = (req.headers.cookie || "").split(";");

    for (const cookie of cookies) {
        const [key, ...value] = cookie.trim().split("=");

        if (key === "admin_token") {
            return value.join("=");
        }
    }

    return null;
}

async function verifyAdmin(req) {
    const token = getToken(req);

    if (!token || !process.env.JWT_SECRET) {
        return null;
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const [admins] = await db.execute(
            `SELECT id, role, status
             FROM admins
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (!admins.length || admins[0].status !== "active") {
            return null;
        }

        return admins[0];
    } catch {
        return null;
    }
}

function validateProduct(body) {
    if (!body.name || !String(body.name).trim()) {
        return "Product name is required.";
    }

    if (!Number.isInteger(Number(body.category_id)) || Number(body.category_id) <= 0) {
        return "A valid category is required.";
    }

    if (
        body.price === undefined ||
        body.price === null ||
        body.price === "" ||
        !Number.isFinite(Number(body.price)) ||
        Number(body.price) < 0
    ) {
        return "Enter a valid product price.";
    }

    if (
        body.stock_quantity === undefined ||
        body.stock_quantity === null ||
        body.stock_quantity === "" ||
        !Number.isInteger(Number(body.stock_quantity)) ||
        Number(body.stock_quantity) < 0
    ) {
        return "Enter a valid stock quantity.";
    }

    if (!["active", "inactive"].includes(body.status || "active")) {
        return "Invalid product status.";
    }

    return null;
}

async function categoryExists(categoryId) {
    const [categories] = await db.execute(
        "SELECT id FROM categories WHERE id = ? LIMIT 1",
        [categoryId]
    );

    return categories.length > 0;
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const admin = await verifyAdmin(req);

    if (!admin) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Please sign in again."
        });
    }

    try {
        // GET PRODUCTS
        if (req.method === "GET") {
            const [products] = await db.query(`
                SELECT
                    p.id,
                    p.category_id,
                    p.name,
                    p.slug,
                    p.description,
                    p.price,
                    p.image,
                    p.stock_quantity,
                    p.status,
                    c.name AS category_name
                FROM products p
                LEFT JOIN categories c
                    ON p.category_id = c.id
                ORDER BY p.id ASC
            `);

            return res.status(200).json({
                success: true,
                count: products.length,
                products
            });
        }

        // ADD PRODUCT
        if (req.method === "POST") {
            const body = req.body || {};
            const validationError = validateProduct(body);

            if (validationError) {
                return res.status(400).json({
                    success: false,
                    message: validationError
                });
            }

            const categoryId = Number(body.category_id);

            if (!(await categoryExists(categoryId))) {
                return res.status(400).json({
                    success: false,
                    message: "Selected category does not exist."
                });
            }

            const name = String(body.name).trim();
            const slug = `${slugify(name)}-${Date.now()}`;

            const [result] = await db.execute(
                `INSERT INTO products
                (
                    category_id,
                    name,
                    slug,
                    description,
                    price,
                    image,
                    stock_quantity,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    categoryId,
                    name,
                    slug,
                    String(body.description || "").trim(),
                    Number(body.price),
                    String(body.image || "").trim(),
                    Number(body.stock_quantity),
                    body.status || "active"
                ]
            );

            return res.status(201).json({
                success: true,
                message: "Product added successfully.",
                productId: result.insertId
            });
        }

        // UPDATE PRODUCT
        if (req.method === "PUT") {
            const body = req.body || {};
            const id = Number(body.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid product ID is required."
                });
            }

            const validationError = validateProduct(body);

            if (validationError) {
                return res.status(400).json({
                    success: false,
                    message: validationError
                });
            }

            const categoryId = Number(body.category_id);

            if (!(await categoryExists(categoryId))) {
                return res.status(400).json({
                    success: false,
                    message: "Selected category does not exist."
                });
            }

            const name = String(body.name).trim();
            const slug = `${slugify(name)}-${id}`;

            const [result] = await db.execute(
                `UPDATE products
                 SET
                    category_id = ?,
                    name = ?,
                    slug = ?,
                    description = ?,
                    price = ?,
                    image = ?,
                    stock_quantity = ?,
                    status = ?
                 WHERE id = ?`,
                [
                    categoryId,
                    name,
                    slug,
                    String(body.description || "").trim(),
                    Number(body.price),
                    String(body.image || "").trim(),
                    Number(body.stock_quantity),
                    body.status || "active",
                    id
                ]
            );

            if (result.affectedRows === 0) {
                const [existing] = await db.execute(
                    "SELECT id FROM products WHERE id = ? LIMIT 1",
                    [id]
                );

                if (!existing.length) {
                    return res.status(404).json({
                        success: false,
                        message: "Product not found."
                    });
                }
            }

            return res.status(200).json({
                success: true,
                message: "Product updated successfully."
            });
        }

        // SOFT DELETE: DEACTIVATE PRODUCT
        if (req.method === "DELETE") {
            const id = Number((req.body || {}).id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid product ID is required."
                });
            }

            const [result] = await db.execute(
                `UPDATE products
                 SET status = 'inactive'
                 WHERE id = ?`,
                [id]
            );

            if (result.affectedRows === 0) {
                const [existing] = await db.execute(
                    "SELECT id FROM products WHERE id = ? LIMIT 1",
                    [id]
                );

                if (!existing.length) {
                    return res.status(404).json({
                        success: false,
                        message: "Product not found."
                    });
                }
            }

            return res.status(200).json({
                success: true,
                message: "Product deactivated successfully."
            });
        }

        res.setHeader("Allow", "GET, POST, PUT, DELETE");

        return res.status(405).json({
            success: false,
            message: "Method not allowed."
        });

    } catch (error) {
        console.error("Products API error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to process product request."
        });
    }
}
