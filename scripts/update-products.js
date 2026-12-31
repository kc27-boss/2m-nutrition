
import pool from "../lib/db.js";
import fs from "fs";
import path from "path";

async function inspectProducts() {
    try {
        const folder = "assets/images/source/products";

        const images = fs.readdirSync(folder)
            .filter(file => /\.(jpg|jpeg|png|webp)$/i.test(file));

        const [products] = await pool.query(
            "SELECT id, name, image, price FROM products ORDER BY id"
        );

        console.log("\n========== AVAILABLE IMAGES ==========");

        images.forEach((image, index) => {
            const matches = products.filter(product =>
                path.basename(product.image || "") === image
            );

            console.log(`\n${index + 1}. ${image}`);
            console.log("Used by:", matches.length, "products");

            matches.forEach(product => {
                console.log(`  ID ${product.id}: ${product.name}`);
            });
        });

        console.log("\n========== SUMMARY ==========");
        console.log("Image files:", images.length);
        console.log("Database products:", products.length);
        console.log("Database changed: NO");

    } catch (error) {
        console.error("ERROR:", error.message);
    } finally {
        await pool.end();
    }
}

inspectProducts();
