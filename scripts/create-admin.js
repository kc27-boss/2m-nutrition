
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import readline from "readline";

dotenv.config();

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function createAdmin() {
    let connection;

    try {
        console.log("\n=== 2M NUTRITION ADMIN SETUP ===\n");

        const fullName = await ask("Admin full name: ");
        const email = await ask("Admin email: ");
        const password = await ask("Admin password: ");

        if (!fullName.trim() || !email.trim() || password.length < 12) {
            throw new Error(
                "Enter a name, valid email and password of at least 12 characters."
            );
        }

        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            port: Number(process.env.DB_PORT || 4000),
            ssl: {
                minVersion: "TLSv1.2",
                rejectUnauthorized: true
            }
        });

        const [existing] = await connection.execute(
            "SELECT id FROM admins WHERE email = ?",
            [email.trim().toLowerCase()]
        );

        if (existing.length > 0) {
            throw new Error("An administrator with this email already exists.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await connection.execute(
            `INSERT INTO admins
            (full_name, email, password_hash, role, status)
            VALUES (?, ?, ?, 'super_admin', 'active')`,
            [
                fullName.trim(),
                email.trim().toLowerCase(),
                passwordHash
            ]
        );

        console.log("\nSUCCESS! Super Administrator created.");
        console.log("Email:", email.trim().toLowerCase());
        console.log("Role: super_admin");

    } catch (error) {
        console.error("\nADMIN SETUP FAILED:", error.message);
        process.exitCode = 1;

    } finally {
        if (connection) await connection.end();
        rl.close();
    }
}

createAdmin();
