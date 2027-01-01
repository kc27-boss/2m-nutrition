import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import catalogHandler from "../api/catalog.js";
import adminOrdersHandler from "../api/admin-orders.js";
import adminPaymentAttemptsHandler from "../api/admin-payment-attempts.js";
import paymentAttemptsHandler from "../api/payment-attempts.js";
import testDbHandler from "../api/test-db.js";
import paymentStatusHandler from "../api/payment-status.js";
import apiHandler from "../api/[...path].js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 3000);

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

function createResponse(res) {
    res.status = function status(code) {
        res.statusCode = code;
        return res;
    };
    res.json = function json(body) {
        if (!res.getHeader("Content-Type")) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
        }
        res.end(JSON.stringify(body));
        return res;
    };
    return res;
}

async function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];

        req.on("data", chunk => chunks.push(Buffer.from(chunk)));
        req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
        req.on("error", reject);
    });
}

const server = http.createServer(async (req, res) => {
    createResponse(res);

    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    let pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith("/api/") || pathname === "/api") {
        const rawBody = await readRequestBody(req);
        let body = {};

        if (rawBody) {
            try {
                body = JSON.parse(rawBody);
            } catch (error) {
                console.error("Local API JSON parse error:", error.message, "body bytes:", Buffer.byteLength(rawBody));
                body = {};
            }
        }

        const routeName = pathname === "/api"
            ? "index"
            : pathname.slice(5).split("/").filter(Boolean)[0];

        const vercelReq = {
            method: req.method,
            headers: req.headers,
            body,
            query: Object.assign(
                routeName ? { path: [routeName] } : {},
                Object.fromEntries(url.searchParams.entries())
            )
        };

        try {
            if (pathname === "/api/catalog") {
                await catalogHandler(vercelReq, res);
            } else if (pathname === "/api/admin-orders") {
                await adminOrdersHandler(vercelReq, res);
            } else if (pathname === "/api/admin-payment-attempts") {
                await adminPaymentAttemptsHandler(vercelReq, res);
            } else if (pathname === "/api/payment-attempts") {
                await paymentAttemptsHandler(vercelReq, res);
            } else if (pathname === "/api/payment-status") {
                await paymentStatusHandler(vercelReq, res);
            } else if (pathname === "/api/test-db") {
                await testDbHandler(vercelReq, res);
            } else {
                await apiHandler(vercelReq, res);
            }
        } catch (error) {
            console.error(error);
            res.status(500).json({
                success: false,
                message: "Local API error."
            });
        }
        return;
    }

    if (pathname === "/") pathname = "/index.html";

    const relativePath = pathname.replace(/^\/+/, "");
    let filePath = path.resolve(root, relativePath);

    // Support clean URLs in the local development server.
    if (
        !path.extname(filePath) &&
        !fs.existsSync(filePath) &&
        fs.existsSync(filePath + ".html")
    ) {
        filePath += ".html";
    }

    if (!filePath.startsWith(root + path.sep) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.end("Not found");
        return;
    }

    res.setHeader("Content-Type", mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
    console.log(`2M Nutrition local server: http://localhost:${port}`);
    console.log(`Dashboard: http://localhost:${port}/admin/index.html`);
});

