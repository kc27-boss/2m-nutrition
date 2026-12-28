
const ordersTableBody = document.getElementById("ordersTableBody");
const ordersMessage = document.getElementById("ordersMessage");

let allOrders = [];

const currency = amount =>
    "UGX " + Number(amount || 0).toLocaleString("en-UG");

const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

function showMessage(message, type = "danger") {
    ordersMessage.innerHTML = `
        <div class="alert alert-${type} mt-3">
            ${escapeHTML(message)}
        </div>
    `;
}

function formatDate(date) {
    if (!date) return "—";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleString("en-UG");
}

function statusBadge(status) {
    const colors = {
        pending: "warning",
        confirmed: "info",
        processing: "primary",
        shipped: "secondary",
        delivered: "success",
        cancelled: "danger",
        paid: "success",
        successful: "success",
        failed: "danger",
        refunded: "secondary"
    };

    const safeStatus = String(status || "pending").toLowerCase();

    return `
        <span class="badge text-bg-${colors[safeStatus] || "secondary"}">
            ${escapeHTML(safeStatus)}
        </span>
    `;
}

async function loadOrders() {
    ordersTableBody.innerHTML = `
        <tr>
            <td colspan="8" class="text-center py-5">
                Loading orders...
            </td>
        </tr>
    `;

    ordersMessage.innerHTML = "";

    try {
        const response = await fetch("/api/admin-orders", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load orders.");
        }

        allOrders = Array.isArray(data.orders) ? data.orders : [];

        updateStatistics();
        renderOrders();

    } catch (error) {
        console.error("Orders loading error:", error);

        ordersTableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-danger py-5">
                    Unable to load orders. Please refresh the page.
                </td>
            </tr>
        `;

        showMessage(error.message);
    }
}

function updateStatistics() {
    document.getElementById("ordersCount").textContent =
        allOrders.length;

    document.getElementById("pendingCount").textContent =
        allOrders.filter(order => order.order_status === "pending").length;

    document.getElementById("deliveredCount").textContent =
        allOrders.filter(order => order.order_status === "delivered").length;
}

function renderOrders() {
    const search = document.getElementById("orderSearch")
        .value.trim().toLowerCase();

    const selectedStatus = document.getElementById("statusFilter").value;

    const filteredOrders = allOrders.filter(order => {
        const customerName =
            `${order.first_name || ""} ${order.last_name || ""}`.toLowerCase();

        const searchable = [
            order.order_number,
            customerName,
            order.phone,
            order.email
        ].join(" ").toLowerCase();

        const matchesSearch = searchable.includes(search);

        const matchesStatus =
            !selectedStatus || order.order_status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    if (!filteredOrders.length) {
        ordersTableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center py-5">
                    No matching orders found.
                </td>
            </tr>
        `;
        return;
    }

    ordersTableBody.innerHTML = filteredOrders.map(order => {
        const customerName =
            `${order.first_name || ""} ${order.last_name || ""}`.trim() || "Customer";

        const items = Array.isArray(order.items) ? order.items : [];

        const productSummary = items.length
            ? items.map(item =>
                `${escapeHTML(item.product_name || "Product")} × ${Number(item.quantity || 0)}`
              ).join("<br>")
            : "No items found";

        return `
            <tr>
                <td>
                    <strong>${escapeHTML(order.order_number)}</strong>
                </td>

                <td>
                    <strong>${escapeHTML(customerName)}</strong><br>
                    <small>${escapeHTML(order.phone || "")}</small>
                </td>

                <td>
                    <small>${productSummary}</small>
                </td>

                <td>
                    <strong>${currency(order.total)}</strong>
                </td>

                <td>
                    ${statusBadge(order.payment_status)}
                </td>

                <td>
                    ${statusBadge(order.order_status)}
                </td>

                <td>
                    <small>${escapeHTML(formatDate(order.created_at))}</small>
                </td>

                <td>
                    <div class="d-flex gap-2 flex-wrap">
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-success"
                            onclick="viewOrder(${Number(order.id)})"
                        >
                            View
                        </button>

                        <button
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            onclick="archiveOrder(${Number(order.id)})"
                        >
                            Archive
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

function viewOrder(orderId) {
    const order = allOrders.find(item => Number(item.id) === Number(orderId));

    if (!order) return;

    const customerName =
        `${order.first_name || ""} ${order.last_name || ""}`.trim();

    const items = Array.isArray(order.items) ? order.items : [];

    const productsHTML = items.length
        ? items.map(item => `
            <tr>
                <td>${escapeHTML(item.product_name || "Product")}</td>
                <td>${Number(item.quantity || 0)}</td>
                <td>${currency(item.unit_price)}</td>
                <td>${currency(item.subtotal)}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="4">No products recorded.</td></tr>`;

    const statusOptions = [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled"
    ];

    document.getElementById("orderDetailsBody").innerHTML = `
        <div class="mb-4">
            <h6>Order Number</h6>
            <h4>${escapeHTML(order.order_number)}</h4>
            <p class="text-muted">${escapeHTML(formatDate(order.created_at))}</p>
        </div>

        <hr>

        <h6>Customer Information</h6>

        <p>
            <strong>Name:</strong> ${escapeHTML(customerName || "Customer")}<br>
            <strong>Phone:</strong> ${escapeHTML(order.phone || "—")}<br>
            <strong>Email:</strong> ${escapeHTML(order.email || "—")}
        </p>

        <h6>Delivery Information</h6>

        <p>
            ${escapeHTML(order.delivery_address || "No address recorded")}<br>
            ${escapeHTML(order.city || "")}
            ${escapeHTML(order.country || "")}
        </p>

        <hr>

        <h6>Products Ordered</h6>

        <div class="table-responsive">
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Quantity</th>
                        <th>Unit Price</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>${productsHTML}</tbody>
            </table>
        </div>

        <div class="text-end mb-4">
            <p>Subtotal: <strong>${currency(order.subtotal)}</strong></p>
            <p>Delivery: <strong>${currency(order.delivery_fee)}</strong></p>
            <h5>Total: ${currency(order.total)}</h5>
        </div>

        <hr>

        <p>
            <strong>Payment Method:</strong>
            ${escapeHTML(order.payment_method || "—")}<br>

            <strong>Payment Status:</strong>
            ${statusBadge(order.payment_status)}
        </p>

        <hr>

        <label for="newOrderStatus" class="form-label">
            Update Order Status
        </label>

        <div class="input-group">
            <select class="form-select" id="newOrderStatus">
                ${statusOptions.map(status => `
                    <option value="${status}"
                        ${order.order_status === status ? "selected" : ""}>
                        ${status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                `).join("")}
            </select>

            <button
                class="btn btn-success"
                type="button"
                onclick="updateOrderStatus(${Number(order.id)})"
            >
                Save Status
            </button>
        </div>

        ${order.order_notes ? `
            <div class="mt-3">
                <strong>Customer Notes:</strong>
                <p>${escapeHTML(order.order_notes)}</p>
            </div>
        ` : ""}
    `;

    bootstrap.Modal
        .getOrCreateInstance(document.getElementById("orderDetailsModal"))
        .show();
}

async function updateOrderStatus(orderId) {
    const select = document.getElementById("newOrderStatus");
    const newStatus = select.value;

    if (!confirm(`Update this order to "${newStatus}"?`)) {
        return;
    }

    try {
        const response = await fetch("/api/admin-orders", {
            method: "PATCH",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                id: orderId,
                order_status: newStatus
            })
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Status update failed.");
        }

        showMessage("Order status updated successfully.", "success");

        bootstrap.Modal
            .getOrCreateInstance(document.getElementById("orderDetailsModal"))
            .hide();

        await loadOrders();

    } catch (error) {
        console.error("Order update error:", error);
        alert(error.message);
    }
}

async function archiveOrder(orderId) {
    const order = allOrders.find(item => Number(item.id) === Number(orderId));

    if (!order) return;

    if (!confirm(
        `Archive order ${order.order_number}?\n\nIt will disappear from active orders but can be restored from Archived Orders.`
    )) {
        return;
    }

    try {
        const response = await fetch("/api/admin-orders", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ id: orderId })
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not archive this order.");
        }

        showMessage("Order archived successfully.", "success");

        await loadOrders();

    } catch (error) {
        console.error("Order archive error:", error);
        alert(error.message);
    }
}

document.getElementById("refreshOrders")
    .addEventListener("click", loadOrders);

document.getElementById("orderSearch")
    .addEventListener("input", renderOrders);

document.getElementById("statusFilter")
    .addEventListener("change", renderOrders);

document.getElementById("clearFilters")
    .addEventListener("click", () => {
        document.getElementById("orderSearch").value = "";
        document.getElementById("statusFilter").value = "";
        renderOrders();
    });

loadOrders();
