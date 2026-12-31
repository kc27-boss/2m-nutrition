
import pool from "../lib/db.js";
import path from "path";

const productsPlan = [
    {
        productId: 7,
        image: "ambec-detox-care-1777980609800.jpeg",
        name: "AMBEC Detox' Care",
        status: "active"
    },
    {
        productId: 13,
        image: "azo-1777731268440.jpeg",
        name: "AZO",
        status: "active"
    },
    {
        productId: 2,
        image: "centrum-women-50-1777731290029.jpeg",
        name: "Centrum Women 50+",
        status: "active"
    },
    {
        productId: 12,
        image: "forever-kids-1777732621139.jpeg",
        name: "Forever Kids",
        status: "pending"
    },
    {
        productId: 10,
        image: "forever-marine-collagen-1777729805761.jpeg",
        name: "Forever Marine Collagen",
        status: "active"
    },
    {
        productId: 90,
        image: "gold-standard-whey-1777982479221.jpeg",
        name: "Gold Standard Whey",
        status: "active"
    },
    {
        productId: 5,
        image: "lilcritters-1777732458206.jpeg",
        name: "Lil' Critters",
        status: "active"
    },
    {
        productId: 8,
        image: "maca-root-1777972553026.jpeg",
        name: "Maca Root",
        status: "active"
    },
    {
        productId: 33,
        image: "magnesium-glycinate-1777974719313.jpeg",
        name: "Magnesium Glycinate",
        status: "pending"
    },
    {
        productId: 21,
        image: "neocell-super-collagen-peptide-1777638668333.jpeg",
        name: "NeoCell Super Collagen Peptides",
        status: "active"
    },
    {
        productId: 95,
        image: "nitro-tech-1777982358543.jpeg",
        name: "Nitro-Tech",
        status: "pending"
    },
    {
        productId: 96,
        image: "probiotic-30-billion-1777981024999.jpeg",
        name: "Probiotic 30 Billion",
        status: "pending"
    },
    {
        productId: 1,
        image: "vitolise-men-1777972903602.jpeg",
        name: "Vitolize Men",
        status: "active"
    },
    {
        productId: 3,
        image: "zoo-friends-multi-gummies-1777731391945.jpeg",
        name: "Zoo Friends Multi Gummies",
        status: "active"
    }
];

// IDs 95 and 96 are intentionally being reassigned to new images.
const allowedImageReplacements = [95, 96];

async function preview() {
    try {
        const [rows] = await pool.query(`
            SELECT id, name, image, price, category_id, status
            FROM products
            ORDER BY id ASC
        `);

        const selected = [];
        const missing = [];
        const incorrectIds = [];

        for (const item of productsPlan) {
            const match = rows.find(
                product => Number(product.id) === item.productId
            );

            if (!match) {
                missing.push({
                    ID: item.productId,
                    "New product": item.name,
                    Image: item.image,
                    Issue: "Database ID not found"
                });
                continue;
            }

            const actualImage = path.basename(match.image || "");

            if (
                actualImage !== item.image &&
                !allowedImageReplacements.includes(item.productId)
            ) {
                incorrectIds.push({
                    ID: match.id,
                    "New product": item.name,
                    "Expected image": item.image,
                    "Database image": actualImage
                });
                continue;
            }

            selected.push({
                ID: match.id,
                "New product": item.name,
                "Current name": match.name,
                "Current price": match.price,
                "Planned status": item.status,
                "Image check": actualImage === item.image
                    ? "MATCH"
                    : "APPROVED REPLACEMENT"
            });
        }

        const activeCount = selected.filter(
            product => product["Planned status"] === "active"
        ).length;

        const pendingCount = selected.filter(
            product => product["Planned status"] === "pending"
        ).length;

        const otherInactive = rows.length - selected.length;

        console.log("\n========== PROPOSED PRODUCT CATALOGUE ==========");
        console.table(selected);

        console.log("\n========== MISSING DATABASE RECORDS ==========");
        console.table(missing);

        console.log("\n========== IMAGE MISMATCHES ==========");
        console.table(incorrectIds);

        console.log("\n========== SUMMARY ==========");
        console.log("Database records:", rows.length);
        console.log("Products correctly mapped:", selected.length);
        console.log("Active products planned:", activeCount);
        console.log("Pending products planned:", pendingCount);
        console.log("Other records planned inactive:", otherInactive);
        console.log("Missing records:", missing.length);
        console.log("Image mismatches:", incorrectIds.length);

        const ready =
            rows.length === 96 &&
            selected.length === 14 &&
            activeCount === 10 &&
            pendingCount === 4 &&
            missing.length === 0 &&
            incorrectIds.length === 0;

        console.log(
            "\nPREVIEW RESULT:",
            ready ? "READY" : "CHECK REQUIRED"
        );

        console.log("DATABASE CHANGED: NO");

    } catch (error) {
        console.error("Preview error:", error.message);
    } finally {
        await pool.end();
    }
}

preview();
