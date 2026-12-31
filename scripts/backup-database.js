import mysql from "mysql2/promise";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config();

const database = process.env.DB_NAME;

if (database !== "2m_nutrition") {
    throw new Error("Safety stop: DB_NAME must be 2m_nutrition.");
}

const required = ["DB_HOST", "DB_USER", "DB_PASSWORD"];

for (const key of required) {
    if (!process.env[key]) {
        throw new Error(`Missing environment variable: ${key}`);
    }
}

const caPath = path.resolve("isrgrootx1.pem");

if (!fs.existsSync(caPath)) {
    throw new Error("CA certificate not found.");
}

const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
    port: Number(process.env.DB_PORT || 4000),
    ssl: {
        ca: fs.readFileSync(caPath),
        minVersion: "TLSv1.2",
        rejectUnauthorized: true
    }
});

const quoteIdentifier = value =>
    "`" + String(value).replace(/`/g, "``") + "`";

const sqlValue = value => {
    if (value === null || value === undefined) return "NULL";

    if (
        typeof value === "object" &&
        !(value instanceof Date) &&
        !Buffer.isBuffer(value)
    ) {
        value = JSON.stringify(value);
    }

    return connection.escape(value);
};

try {
    const [dbRows] = await connection.query(
        "SELECT DATABASE() AS database_name"
    );

    if (dbRows[0].database_name !== "2m_nutrition") {
        throw new Error("Connected to an unexpected database.");
    }

    const [objects] = await connection.query(`
        SELECT TABLE_NAME, TABLE_TYPE
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        ORDER BY TABLE_TYPE, TABLE_NAME
    `);

    const tables = objects.filter(
        item => item.TABLE_TYPE === "BASE TABLE"
    );

    const views = objects.filter(
        item => item.TABLE_TYPE === "VIEW"
    );

    if (tables.length === 0) {
        throw new Error("No database tables found.");
    }

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const backupFolder = path.resolve("backups");

    const sqlFile = path.join(
        backupFolder,
        `2m_nutrition_backup_${timestamp}.sql`
    );

    const manifestFile = path.join(
        backupFolder,
        `2m_nutrition_manifest_${timestamp}.json`
    );

    let sql = "";

    sql += "-- 2M NUTRITION DATABASE BACKUP\n";
    sql += `-- Database: ${database}\n`;
    sql += `-- Created: ${new Date().toISOString()}\n`;
    sql += "-- Contains table structures and table data.\n";
    sql += "-- Archive only: no DROP statements are included.\n\n";
    sql += "SET FOREIGN_KEY_CHECKS = 0;\n\n";

    const manifest = {
        database,
        created_at: new Date().toISOString(),
        tables: [],
        views: []
    };

    const exportedData = [];

    console.log("Connected securely to:", database);
    console.log("Tables found:", tables.length);
    console.log("Views found:", views.length);

    // Export table structures first.
    for (const item of tables) {
        const name = item.TABLE_NAME;
        const [definitions] = await connection.query(
            `SHOW CREATE TABLE ${quoteIdentifier(name)}`
        );

        const createStatement = definitions[0]["Create Table"];

        if (!createStatement) {
            throw new Error(`Could not export structure for ${name}`);
        }

        sql += `-- Structure: ${name}\n`;
        sql += createStatement + ";\n\n";
    }

    // Export all table records.
    for (const item of tables) {
        const name = item.TABLE_NAME;

        const [rows] = await connection.query(
            `SELECT * FROM ${quoteIdentifier(name)}`
        );

        console.log(`${name}: ${rows.length} records`);

        manifest.tables.push({
            name,
            record_count: rows.length
        });

        exportedData.push({
            table: name,
            records: rows
        });

        if (rows.length === 0) continue;

        const columns = Object.keys(rows[0]);

        sql += `-- Data: ${name}\n`;

        for (const row of rows) {
            const values = columns
                .map(column => sqlValue(row[column]))
                .join(", ");

            const columnNames = columns
                .map(quoteIdentifier)
                .join(", ");

            sql +=
                `INSERT INTO ${quoteIdentifier(name)} ` +
                `(${columnNames}) VALUES (${values});\n`;
        }

        sql += "\n";
    }

    // Export views after the tables and their data.
    for (const item of views) {
        const name = item.TABLE_NAME;

        const [definitions] = await connection.query(
            `SHOW CREATE VIEW ${quoteIdentifier(name)}`
        );

        const createStatement = definitions[0]["Create View"];

        if (createStatement) {
            sql += `-- View: ${name}\n`;
            sql += createStatement + ";\n\n";

            manifest.views.push(name);
        }
    }

    sql += "SET FOREIGN_KEY_CHECKS = 1;\n";

    fs.writeFileSync(sqlFile, sql, "utf8");

    fs.writeFileSync(
        manifestFile,
        JSON.stringify(
            {
                ...manifest,
                exported_files: [
                    path.basename(sqlFile),
                    path.basename(manifestFile)
                ]
            },
            null,
            2
        ),
        "utf8"
    );

    const verification = fs.statSync(sqlFile);

    if (verification.size === 0) {
        throw new Error("Backup verification failed: SQL file is empty.");
    }

    const totalRecords = manifest.tables.reduce(
        (sum, item) => sum + item.record_count,
        0
    );

    console.log("\nBACKUP COMPLETED");
    console.log("Database:", database);
    console.log("Tables exported:", tables.length);
    console.log("Views exported:", manifest.views.length);
    console.log("Total records:", totalRecords);
    console.log("SQL backup:", sqlFile);
    console.log("Manifest:", manifestFile);
    console.log("SQL file size:", verification.size, "bytes");

} finally {
    await connection.end();
}
