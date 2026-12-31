import mysql from "mysql2/promise";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config();

const database = "2m_nutrition_restore_test";
const caPath = path.resolve("isrgrootx1.pem");

const backupFolder = path.resolve("backups");
const sqlFile = fs.readdirSync(backupFolder)
    .filter(file => /^2m_nutrition_backup_.*\.sql$/.test(file))
    .sort()
    .pop();

if (!sqlFile) throw new Error("SQL backup not found.");

const sqlPath = path.join(backupFolder, sqlFile);
const manifestPath = path.join(
    backupFolder,
    sqlFile.replace("2m_nutrition_backup_", "2m_nutrition_manifest_")
            .replace(".sql", ".json")
);

if (!fs.existsSync(manifestPath)) {
    throw new Error("Matching manifest not found.");
}

if (!fs.existsSync(caPath)) {
    throw new Error("TiDB CA certificate not found.");
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const sql = fs.readFileSync(sqlPath, "utf8");

if (/^\s*(DROP|TRUNCATE|DELETE)\s+/im.test(sql)) {
    throw new Error("Safety stop: destructive SQL detected in backup.");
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
    },
    multipleStatements: true
});

try {
    const [db] = await connection.query("SELECT DATABASE() AS name");

    if (db[0].name !== database) {
        throw new Error("Connected to the wrong database.");
    }

    const [existing] = await connection.query(
        "SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?",
        [database]
    );

    if (Number(existing[0].total) !== 0) {
        throw new Error("Safety stop: test database is not empty.");
    }

    console.log("Restoring into:", database);
    console.log("Backup file:", sqlFile);

    await connection.query(sql);

    console.log("\nRESTORE COMMAND COMPLETED");

    let totalRecords = 0;
    let allMatch = true;

    for (const table of manifest.tables) {
        const safeName = "`" + table.name.replace(/`/g, "``") + "`";
        const [rows] = await connection.query(
            `SELECT COUNT(*) AS total FROM ${safeName}`
        );

        const actual = Number(rows[0].total);
        const expected = Number(table.record_count);
        const match = actual === expected;

        if (!match) allMatch = false;
        totalRecords += actual;

        console.log(
            `${table.name}: ${actual} records | expected ${expected} | ${match ? "MATCH" : "MISMATCH"}`
        );
    }

    console.log("\n========== RESTORE TEST SUMMARY ==========");
    console.log("Tables:", manifest.tables.length);
    console.log("Records restored:", totalRecords);
    console.log("All record counts match:", allMatch);
    console.log("Production database changed: NO");

    if (!allMatch) {
        throw new Error("Restore verification failed.");
    }

    console.log("\nRESTORE TEST: PASSED");

} finally {
    await connection.end();
}
