
document.addEventListener("DOMContentLoaded", function () {

    // Always use the correct admin URLs
    const ADMIN_LOGIN_URL = "/admin/";
    const ADMIN_DASHBOARD_URL = "/admin/dashboard.html";

    async function readJsonResponse(response) {
        const text = await response.text();

        try {
            return text ? JSON.parse(text) : null;
        } catch (error) {
            throw new Error(
                response.status === 404
                    ? "API route not found. Check your Vercel API deployment."
                    : "API returned a non-JSON response."
            );
        }
    }

    // =====================================
    // ADMIN LOGIN
    // =====================================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {

        const loginMessage = document.getElementById("loginMessage");
        const loginButton = loginForm.querySelector("button[type='submit']");

        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            loginMessage.textContent = "";
            loginButton.disabled = true;
            loginButton.textContent = "Signing in...";

            try {

                const response = await fetch("/api/auth", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify({ email, password })
                });

                const result = await readJsonResponse(response);

                if (!response.ok) {
                    throw new Error(result?.message || "Login failed.");
                }

                loginMessage.className = "mb-3 text-success";
                loginMessage.textContent = "Login successful! Redirecting...";

                window.location.replace(ADMIN_DASHBOARD_URL);

            } catch (error) {

                loginMessage.className = "mb-3 text-danger";
                loginMessage.textContent = error.message;

                loginButton.disabled = false;
                loginButton.textContent = "Sign In";

            }

        });

        return;
    }

    // =====================================
    // VERIFY ADMIN SESSION
    // =====================================

    async function verifyAdmin() {

        try {

            const response = await fetch("/api/verify", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!response.ok) {
                window.location.replace(ADMIN_LOGIN_URL);
                return false;
            }

            const result = await readJsonResponse(response);

            if (!result?.success || !result.admin) {
                window.location.replace(ADMIN_LOGIN_URL);
                return false;
            }

            // =====================================
            // SUPER ADMIN PAGE PROTECTION
            // =====================================

            const adminRoleValue =
                String(result.admin.role || "").toLowerCase();

            const isSuperAdmin =
                adminRoleValue === "super_admin";

            const isPaymentVerifier =
                ["super_admin", "manager"].includes(adminRoleValue);

            // Hide Admin Users navigation links from Managers and Staff.
            document.querySelectorAll('a[href]').forEach(link => {
                try {
                    const target = new URL(link.href, window.location.origin);

                    if (target.pathname.toLowerCase().endsWith("/users.html")) {
                        link.hidden = !isSuperAdmin;
                    }

                    if (target.pathname.toLowerCase().endsWith("/payment-verification.html")) {
                        link.hidden = !isPaymentVerifier;
                    }
                } catch (error) {
                    console.warn("Could not check admin navigation link:", error);
                }
            });

            // Prevent Managers and Staff from opening the Admin Users page.
            if (
                window.location.pathname.toLowerCase().endsWith("/users.html") &&
                !isSuperAdmin
            ) {
                window.location.replace("dashboard.html");
                return false;
            }
            // Prevent Staff from opening Mobile Money Verification.
            if (
                window.location.pathname.toLowerCase().endsWith("/payment-verification.html") &&
                !isPaymentVerifier
            ) {
                window.location.replace("dashboard.html");
                return false;
            }

            const adminName = document.getElementById("adminName");
            const adminRole = document.getElementById("adminRole");

            if (adminName) {
                adminName.textContent =
                    result.admin.full_name || result.admin.email;
            }

            if (adminRole) {
                adminRole.textContent = formatRole(result.admin.role);
            }

            return true;

        } catch (error) {

            console.error("Session verification failed:", error);
            window.location.replace(ADMIN_LOGIN_URL);

            return false;

        }

    }

    // =====================================
    // FORMAT ADMIN ROLE
    // =====================================

    function formatRole(role) {

        if (!role) {
            return "Administrator";
        }

        return role
            .split("_")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

    }

    // =====================================
    // ADMIN LOGOUT
    // =====================================

    function logoutAdmin() {

        const logoutButton = document.getElementById("logoutButton");

        if (!logoutButton) {
            return;
        }

        logoutButton.addEventListener("click", async function () {

            const confirmLogout = window.confirm(
                "Are you sure you want to log out?"
            );

            if (!confirmLogout) {
                return;
            }

            logoutButton.disabled = true;

            logoutButton.innerHTML =
                '<i class="bi bi-hourglass-split"></i> Logging out...';

            try {

                const response = await fetch("/api/logout", {
                    method: "POST",
                    credentials: "same-origin"
                });

                const result = await readJsonResponse(response);

                if (!response.ok) {
                    throw new Error(result?.message || "Logout failed.");
                }

                window.location.replace(ADMIN_LOGIN_URL);

            } catch (error) {

                alert(error.message);

                logoutButton.disabled = false;

                logoutButton.innerHTML =
                    '<i class="bi bi-box-arrow-right"></i> Logout';

            }

        });

    }

    // =====================================
    // LOAD DASHBOARD STATISTICS
    // =====================================

    async function loadDashboardStats() {

        try {

            const response = await fetch("/api/dashboard-stats", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Unable to load dashboard statistics.");
            }

            const result = await readJsonResponse(response);

            if (!result?.success) {
                throw new Error(result?.message || "Statistics unavailable.");
            }

            const stats = result.statistics;

            const totalProducts = document.getElementById("totalProducts");
            const totalOrders = document.getElementById("totalOrders");
            const totalCustomers = document.getElementById("totalCustomers");
            const totalRevenue = document.getElementById("totalRevenue");

            if (totalProducts) totalProducts.textContent = stats.products;
            if (totalOrders) totalOrders.textContent = stats.orders;
            if (totalCustomers) totalCustomers.textContent = stats.customers;

            if (totalRevenue) {
                totalRevenue.textContent =
                    "UGX " + Number(stats.revenue).toLocaleString("en-UG");
            }

            const revenueCollected = document.getElementById("revenueCollected");
            const outstandingPayments = document.getElementById("outstandingPayments");
            const pendingOrders = document.getElementById("pendingOrders");
            const completedOrders = document.getElementById("completedOrders");

            if (revenueCollected) {
                revenueCollected.textContent =
                    "UGX " + Number(stats.revenueCollected || 0).toLocaleString("en-UG");
            }
            if (outstandingPayments) {
                outstandingPayments.textContent =
                    "UGX " + Number(stats.outstandingPayments || 0).toLocaleString("en-UG");
            }
            if (pendingOrders) {
                pendingOrders.textContent = Number(stats.pendingOrders || 0).toLocaleString("en-UG");
            }
            if (completedOrders) {
                completedOrders.textContent =
                    Number(stats.completedOrders || 0).toLocaleString("en-UG") +
                    " / " +
                    Number(stats.lowStockProducts || 0).toLocaleString("en-UG");
            }

        } catch (error) {

            console.error("Dashboard statistics:", error.message);

        }

    }

    // =====================================
    // LOAD RECENT ORDERS
    // =====================================

    async function loadRecentOrders() {

        const ordersBody = document.getElementById("recentOrdersBody");

        if (!ordersBody) {
            return;
        }

        try {

            const response = await fetch("/api/recent-orders", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Unable to load recent orders.");
            }

            const result = await readJsonResponse(response);

            if (!result?.success) {
                throw new Error(result?.message || "Orders unavailable.");
            }

            ordersBody.replaceChildren();

            if (!result.orders.length) {

                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 5;
                cell.className = "text-center py-4 text-muted";
                cell.textContent = "No orders received yet.";

                row.appendChild(cell);
                ordersBody.appendChild(row);

                return;
            }

            result.orders.forEach(order => {

                const row = document.createElement("tr");

                const orderNumber = document.createElement("td");
                orderNumber.textContent = order.order_number || `#${order.id}`;

                const amount = document.createElement("td");
                amount.textContent =
                    "UGX " + Number(order.total).toLocaleString("en-UG");

                const payment = document.createElement("td");
                payment.appendChild(createStatusBadge(order.payment_status));

                const status = document.createElement("td");
                status.appendChild(createStatusBadge(order.order_status));

                const date = document.createElement("td");
                date.textContent = order.created_at
                    ? new Date(order.created_at).toLocaleDateString("en-UG")
                    : "Ã¢â‚¬â€";

                row.append(
                    orderNumber,
                    amount,
                    payment,
                    status,
                    date
                );

                ordersBody.appendChild(row);

            });

        } catch (error) {

            console.error("Recent orders:", error.message);

            ordersBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.className = "text-center text-danger py-4";
            cell.textContent = "Could not load recent orders.";

            row.appendChild(cell);
            ordersBody.appendChild(row);

        }

    }

    // =====================================
    // CREATE STATUS BADGES
    // =====================================

    function createStatusBadge(status) {

        const badge = document.createElement("span");

        const value = String(status || "unknown").toLowerCase();

        badge.textContent = value
            .replace(/_/g, " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());

        badge.className = "order-status-badge";

        if (["paid", "successful", "delivered"].includes(value)) {
            badge.classList.add("status-success");
        } else if (["pending", "processing", "confirmed"].includes(value)) {
            badge.classList.add("status-pending");
        } else if (["failed", "cancelled", "refunded"].includes(value)) {
            badge.classList.add("status-danger");
        } else {
            badge.classList.add("status-neutral");
        }

        return badge;

    }

    // =====================================
    // START ADMIN DASHBOARD
    // =====================================

    verifyAdmin().then(isAuthenticated => {

    if (!isAuthenticated) {
        return;
    }

    logoutAdmin();

    // Dashboard-only requests.
    const isDashboard =
        document.getElementById("totalProducts") !== null ||
        document.getElementById("totalOrders") !== null ||
        document.getElementById("recentOrdersBody") !== null;

    if (isDashboard) {
        loadDashboardStats();
        loadRecentOrders();
    }

});

});



