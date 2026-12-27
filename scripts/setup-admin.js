import bcrypt from "bcryptjs";
import pool from "../lib/db.js";

const email = (process.env.ADMIN_EMAIL || "mugandashawn1@gmail.com").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email) {
    console.error("ADMIN_EMAIL is required.");
    process.exit(1);
}

if (!password) {
    console.error("Set ADMIN_PASSWORD for this process only, then rerun this script.");
    process.exit(1);
}

try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [existing] = await pool.execute(
        "SELECT id FROM admins WHERE email = ? LIMIT 1",
        [email]
    );

    if (existing.length) {
        await pool.execute(
            "UPDATE admins SET password_hash = ?, status = 'active' WHERE id = ?",
            [passwordHash, existing[0].id]
        );
    } else {
        await pool.execute(
            `INSERT INTO admins (full_name, email, password_hash, role, status)
             VALUES (?, ?, ?, 'super_admin', 'active')`,
            ["Administrator", email, passwordHash]
        );
    }

    console.log(`Admin account is configured for ${email}.`);
} catch (error) {
    console.error("Unable to configure admin account:", error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
