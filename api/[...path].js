
import auth from "../server/legacy-api/auth.js";
import verify from "../server/legacy-api/verify.js";
import logout from "../server/legacy-api/logout.js";
import dashboardStats from "../server/legacy-api/dashboard-stats.js";
import recentOrders from "../server/legacy-api/recent-orders.js";
import categories from "../server/legacy-api/categories.js";
import dbTest from "../server/legacy-api/db-test.js";
import apiIndex from "../server/legacy-api/index.js";
import customers from "../server/legacy-api/customers.js";
import inventory from "../server/legacy-api/inventory.js";
import orders from "../server/legacy-api/orders.js";
import products from "../server/legacy-api/products.js";

const handlers = {
    auth,
    verify,
    logout,
    "dashboard-stats": dashboardStats,
    "recent-orders": recentOrders,
    categories,
    "db-test": dbTest,
    index: apiIndex,
    customers,
    inventory,
    orders,
    products
};

export default function handler(req, res) {
    // First try Vercel's catch-all query parameter.
    let pathParts = Array.isArray(req.query?.path)
        ? req.query.path
        : typeof req.query?.path === "string"
            ? [req.query.path]
            : [];

    // If Vercel does not provide it, extract the route from the URL.
    if (pathParts.length === 0) {
        const pathname = new URL(
            req.url,
            `https://${req.headers.host || "localhost"}`
        ).pathname;

        pathParts = pathname
            .replace(/^\/api\/?/i, "")
            .split("/")
            .filter(Boolean);
    }

    const route = pathParts
        .map(part => String(part).toLowerCase())
        .find(part => Object.prototype.hasOwnProperty.call(handlers, part));

    if (!route) {
        return res.status(404).json({
            success: false,
            message: "API route not found."
        });
    }

    return handlers[route](req, res);
}
