
import pool from "./db.js";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    // AUTHENTICATE ADMIN
    async function authenticateAdmin() {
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

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const [admins] = await pool.execute(
                `SELECT id, status
                 FROM admins
                 WHERE id = ?
                 LIMIT 1`,
                [decoded.id]
            );

            return admins.length > 0 &&
                admins[0].status === "active";

        } catch {
            return false;
        }
    }

    // CHECK ADMIN ACCESS
    const authenticated = await authenticateAdmin();

    if (!authenticated) {
        return res.status(401).json({
            success: false,
            message: "Authentication required."
        });
    }

    // GET PRODUCTS
    if (req.method === "GET") {
        try {
            const [products] = await pool.query(`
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
                ORDER BY p.id DESC
            `);

            return res.status(200).json({
                success: true,
                count: products.length,
                products
            });

        } catch (error) {
            console.error("Products API error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to load products."
            });
        }
    }

    // CREATE PRODUCT
    if (req.method === "POST") {
        try {
            const {
                category_id,
                name,
                description,
                price,
                image,
                stock_quantity,
                status
            } = req.body || {};

            if (
                !category_id ||
                !name ||
                price === undefined ||
                price === "" ||
                stock_quantity === undefined ||
                stock_quantity === ""
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide all required product details."
                });
            }

            const categoryId = Number(category_id);
            const productPrice = Number(price);
            const stock = Number(stock_quantity);
            const productName = String(name).trim();

            if (
                !Number.isInteger(categoryId) ||
                categoryId <= 0 ||
                !productName ||
                productName.length > 200 ||
                !Number.isFinite(productPrice) ||
                productPrice < 0 ||
                !Number.isInteger(stock) ||
                stock < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please check the product details."
                });
            }

            const [categories] = await pool.execute(
                "SELECT id FROM categories WHERE id = ? LIMIT 1",
                [categoryId]
            );

            if (!categories.length) {
                return res.status(400).json({
                    success: false,
                    message: "Selected category does not exist."
                });
            }

            let slug = productName
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");

            if (!slug) {
                return res.status(400).json({
                    success: false,
                    message: "Product name must contain letters or numbers."
                });
            }

            const [existing] = await pool.execute(
                "SELECT id FROM products WHERE slug = ? LIMIT 1",
                [slug]
            );

            if (existing.length) {
                slug += "-" + Date.now();
            }

            const productDescription = description
                ? String(description).trim()
                : "";

            const productImage = image
                ? String(image).trim()
                : "";

            const productStatus = ["active", "pending", "inactive"].includes(status)
                ? status
                : "inactive";

            const [result] = await pool.execute(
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
                    productName,
                    slug,
                    productDescription,
                    productPrice,
                    productImage,
                    stock,
                    productStatus
                ]
            );

            return res.status(201).json({
                success: true,
                message: "Product created successfully.",
                productId: result.insertId
            });

        } catch (error) {
            console.error("Create product error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to create product."
            });
        }
    }

    // UPDATE PRODUCT
    if (req.method === "PUT") {
        try {
            const id = Number(req.body?.id);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid product id is required."
                });
            }

            const fields = req.body || {};

            const [existing] = await pool.execute(
                "SELECT id FROM products WHERE id = ? LIMIT 1",
                [id]
            );

            if (!existing.length) {
                return res.status(404).json({
                    success: false,
                    message: "Product not found."
                });
            }

            const categoryId = Number(fields.category_id);
            const productPrice = Number(fields.price);
            const stock = Number(fields.stock_quantity);
            const name = String(fields.name || "").trim();

            if (
                !Number.isInteger(categoryId) ||
                categoryId <= 0 ||
                !name ||
                name.length > 200 ||
                !Number.isFinite(productPrice) ||
                productPrice < 0 ||
                !Number.isInteger(stock) ||
                stock < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please check the product details."
                });
            }

            const [categories] = await pool.execute(
                "SELECT id FROM categories WHERE id = ? LIMIT 1",
                [categoryId]
            );

            if (!categories.length) {
                return res.status(400).json({
                    success: false,
                    message: "Selected category does not exist."
                });
            }

            let slug = name
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");

            const [slugConflict] = await pool.execute(
                `SELECT id FROM products
                 WHERE slug = ? AND id <> ?
                 LIMIT 1`,
                [slug, id]
            );

            if (slugConflict.length) {
                slug += "-" + id;
            }

            await pool.execute(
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
                    String(fields.description || "").trim(),
                    productPrice,
                    String(fields.image || "").trim(),
                    stock,
                    ["active", "pending", "inactive"].includes(fields.status)
                        ? fields.status
                        : "inactive",
                    id
                ]
            );

            return res.status(200).json({
                success: true,
                message: "Product updated successfully."
            });

        } catch (error) {
            console.error("Update product error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to update product."
            });
        }
    }

    // DELETE ONE OR MULTIPLE PRODUCTS
    if (req.method === "DELETE") {
        let connection;

        try {
            const requestedIds = Array.isArray(req.body?.ids)
                ? req.body.ids
                : [req.body?.id];

            const ids = [...new Set(requestedIds.map(Number))];

            if (
                !ids.length ||
                ids.length > 100 ||
                ids.some(id => !Number.isSafeInteger(id) || id <= 0)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Select between 1 and 100 valid products."
                });
            }

            connection = await pool.getConnection();

            await connection.beginTransaction();

            const placeholders = ids.map(() => "?").join(",");

            const [foundProducts] = await connection.execute(
                `SELECT id
                 FROM products
                 WHERE id IN (${placeholders})
                 FOR UPDATE`,
                ids
            );

            const foundIds = foundProducts.map(
                product => Number(product.id)
            );

            const notFoundIds = ids.filter(
                id => !foundIds.includes(id)
            );

            let protectedIds = [];
            let deletedIds = [];

            if (foundIds.length) {
                const foundPlaceholders = foundIds
                    .map(() => "?")
                    .join(",");

                const [orderedProducts] = await connection.execute(
                    `SELECT DISTINCT product_id
                     FROM order_items
                     WHERE product_id IN (${foundPlaceholders})`,
                    foundIds
                );

                protectedIds = orderedProducts.map(
                    product => Number(product.product_id)
                );

                const safeIds = foundIds.filter(
                    id => !protectedIds.includes(id)
                );

                if (safeIds.length) {
                    const safePlaceholders = safeIds
                        .map(() => "?")
                        .join(",");

                    await connection.execute(
                        `DELETE FROM products
                         WHERE id IN (${safePlaceholders})`,
                        safeIds
                    );

                    deletedIds = safeIds;
                }
            }

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Product deletion completed.",
                deletedIds,
                protectedIds,
                notFoundIds
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }

            console.error("Delete products error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to delete selected products."
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }

    res.setHeader("Allow", "GET, POST, PUT, DELETE");

    return res.status(405).json({
        success: false,
        message: "Method not allowed."
    });
}
