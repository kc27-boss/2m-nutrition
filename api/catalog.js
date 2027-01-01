
import db from "../lib/db.js";

export default async function handler(req, res) {

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");

        return res.status(405).json({
            success: false,
            message: "Method not allowed"
        });
    }

    try {

        const slug = typeof req.query?.slug === "string"
            ? req.query.slug.trim()
            : "";

        const categoryId = req.query?.category_id
            ? Number(req.query.category_id)
            : null;

        if (
            categoryId !== null &&
            (!Number.isInteger(categoryId) || categoryId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        let sql = `
            SELECT
                p.id,
                p.category_id,
                p.name,
                p.slug,
                p.description,
                p.price,
                p.image,
                p.stock_quantity,
                COALESCE(i.quantity_available, 0) AS quantity_available,
                COALESCE(i.reorder_level, 5) AS reorder_level,
                p.status,
                c.name AS category_name
            FROM products p
            LEFT JOIN categories c
                ON p.category_id = c.id
            LEFT JOIN inventory i
                ON i.product_id = p.id
            WHERE p.status = 'active'
        `;

        const params = [];

        if (slug) {
            sql += " AND p.slug = ?";
            params.push(slug);
        }

        if (categoryId !== null) {
            sql += " AND p.category_id = ?";
            params.push(categoryId);
        }

        sql += " ORDER BY p.id ASC";

        const [products] = await db.execute(sql, params);

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });

    } catch (error) {

        console.error("Catalog API error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load products."
        });

    }
}
