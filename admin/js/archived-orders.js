
document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("archivedOrdersTableBody");
    const message = document.getElementById("archivedOrdersMessage");
    const refreshButton = document.getElementById("refreshArchivedOrders");

    const countElement = document.getElementById("archivedOrdersCount");
    const valueElement = document.getElementById("archivedOrdersValue");

    const detailsModalElement = document.getElementById("archivedOrderDetailsModal");
    const detailsBody = document.getElementById("archivedOrderDetailsBody");

    let archivedOrders = [];

    const currency = value =>
        `UGX ${Number(value || 0).toLocaleString("en-UG")}`;

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    const formatDate = value => {
        if (!value) return "â€”";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "â€”";

        return date.toLocaleString("en-UG", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    function showMessage(text, type = "success") {
        if (!message) return;

        message.innerHTML = `
            <div class="alert alert-${type} alert-dismissible fade show" role="alert">
                ${escapeHTML(text)}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
    }

    async function loadArchivedOrders() {
        if (!tableBody) return;

        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4">
                    Loading archived orders...
                </td>
            </tr>
        `;

        try {
            const response = await fetch("/api/admin-orders?archived=true", {
                credentials: "same-origin",
                cache: "no-store"
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load archived orders.");
            }

            archivedOrders = Array.isArray(data.orders) ? data.orders : [];

            const totalValue = archivedOrders.reduce(
                (sum, order) => sum + Number(order.total || 0),
                0
            );

            if (countElement) {
                countElement.textContent = archivedOrders.length.toLocaleString("en-UG");
            }

            if (valueElement) {
                valueElement.textContent = currency(totalValue);
            }

            renderArchivedOrders();

        } catch (error) {
            console.error("Archived orders error:", error);

            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-danger py-4">
                        Unable to load archived orders. Please refresh.
                    </td>
                </tr>
            `;

            showMessage(error.message, "danger");
        }
    }

    function renderArchivedOrders() {
        if (!tableBody) return;

        if (!archivedOrders.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted py-5">
                        <i class="bi bi-archive fs-2 d-block mb-2"></i>
                        No archived orders found.
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = archivedOrders.map(order => {
            const customerName = [
                order.first_name,
                order.last_name
            ].filter(Boolean).join(" ");

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(order.order_number || `#${order.id}`)}</strong>
                    </td>

                    <td>${escapeHTML(customerName || "Unknown Customer")}</td>

                    <td>${escapeHTML(order.phone || "â€”")}</td>

                    <td>${currency(order.total)}</td>

                    <td>
                        <span class="badge bg-secondary">
                            ${escapeHTML(order.order_status || "Unknown")}
                        </span>
                    </td>

                    <td>${formatDate(order.archived_at)}</td>

                    <td>
                        <div class="d-flex gap-2 flex-wrap">
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-primary view-archived-order"
                                data-order-id="${Number(order.id)}">
                                <i class="bi bi-eye"></i> View
                            </button>

                            <button
                                type="button"
                                class="btn btn-sm btn-success restore-archived-order"
                                data-order-id="${Number(order.id)}">
                                <i class="bi bi-arrow-counterclockwise"></i> Restore
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-danger delete-archived-order"
                                data-order-id="${Number(order.id)}">
                                <i class="bi bi-trash"></i> Delete Permanently
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    function viewArchivedOrder(orderId) {
        const order = archivedOrders.find(
            item => Number(item.id) === Number(orderId)
        );

        if (!order || !detailsBody || !detailsModalElement) return;

        const customerName = [
            order.first_name,
            order.last_name
        ].filter(Boolean).join(" ");

        const items = Array.isArray(order.items) ? order.items : [];

        detailsBody.innerHTML = `
            <div class="row g-3 mb-4">
                <div class="col-md-6">
                    <h6>Order Information</h6>
                    <p class="mb-1"><strong>Order:</strong> ${escapeHTML(order.order_number || `#${order.id}`)}</p>
                    <p class="mb-1"><strong>Date:</strong> ${formatDate(order.created_at)}</p>
                    <p class="mb-1"><strong>Archived:</strong> ${formatDate(order.archived_at)}</p>
                    <p class="mb-1"><strong>Status:</strong> ${escapeHTML(order.order_status || "Unknown")}</p>
                    <p class="mb-1"><strong>Payment:</strong> ${escapeHTML(order.payment_status || "Unknown")}</p>
                    <p class="mb-1"><strong>Method:</strong> ${escapeHTML(order.payment_method || "â€”")}</p>
                </div>

                <div class="col-md-6">
                    <h6>Customer Information</h6>
                    <p class="mb-1"><strong>Name:</strong> ${escapeHTML(customerName || "Unknown Customer")}</p>
                    <p class="mb-1"><strong>Email:</strong> ${escapeHTML(order.email || "â€”")}</p>
                    <p class="mb-1"><strong>Phone:</strong> ${escapeHTML(order.phone || "â€”")}</p>
                    <p class="mb-1"><strong>Address:</strong> ${escapeHTML(order.delivery_address || "â€”")}</p>
                </div>
            </div>

            <hr>

            <h6>Order Items</h6>

            ${items.length ? `
                <div class="table-responsive">
                    <table class="table table-bordered align-middle">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>Quantity</th>
                                <th>Unit Price</th>
                                <th>Subtotal</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${items.map(item => `
                                <tr>
                                    <td>${escapeHTML(item.product_name || "Product")}</td>
                                    <td>${Number(item.quantity || 0)}</td>
                                    <td>${currency(item.unit_price)}</td>
                                    <td>${currency(item.subtotal)}</td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            ` : `
                <p class="text-muted">No order items found.</p>
            `}

            <div class="text-end">
                <p class="mb-1">Subtotal: ${currency(order.subtotal)}</p>
                <p class="mb-1">Delivery: ${currency(order.delivery_fee)}</p>
                <h5>Total: ${currency(order.total)}</h5>
            </div>

            ${order.order_notes ? `
                <hr>
                <h6>Order Notes</h6>
                <p>${escapeHTML(order.order_notes)}</p>
            ` : ""}
        `;

        bootstrap.Modal.getOrCreateInstance(detailsModalElement).show();
    }

    async function restoreOrder(orderId, button) {
        const order = archivedOrders.find(
            item => Number(item.id) === Number(orderId)
        );

        if (!order) return;

        const orderName = order.order_number || `#${order.id}`;

        const confirmed = window.confirm(
            `Restore order ${orderName}?\n\nIt will return to the active Orders list.`
        );

        if (!confirmed) return;

        if (button) {
            button.disabled = true;
            button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Restoring...';
        }

        try {
            const response = await fetch("/api/admin-orders", {
                method: "PUT",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    id: orderId
                })
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to restore order.");
            }

            showMessage(`Order ${orderName} restored successfully.`, "success");

            await loadArchivedOrders();

        } catch (error) {
            console.error("Restore order error:", error);

            showMessage(error.message, "danger");

            if (button) {
                button.disabled = false;
                button.innerHTML = '<i class="bi bi-arrow-counterclockwise"></i> Restore';
            }
        }
    }


    async function deleteArchivedOrder(orderId, button) {
        const order = archivedOrders.find(
            item => Number(item.id) === Number(orderId)
        );

        if (!order) return;

        const orderName = order.order_number || `#${order.id}`;

        const confirmed = window.confirm(
            `PERMANENTLY DELETE ORDER ${orderName}?\n\n` +
            `This will delete the order, its payment records, and its order items.\n\n` +
            `This action CANNOT be undone.`
        );

        if (!confirmed) return;

        if (button) {
            button.disabled = true;
            button.innerHTML =
                '<span class="spinner-border spinner-border-sm"></span> Deleting...';
        }

        try {
            const response = await fetch("/api/admin-orders", {
                method: "DELETE",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: orderId })
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to permanently delete order."
                );
            }

            showMessage(
                `Order ${orderName} was permanently deleted.`,
                "success"
            );

            await loadArchivedOrders();

        } catch (error) {
            console.error("Delete archived order error:", error);
            showMessage(error.message, "danger");

            if (button) {
                button.disabled = false;
                button.innerHTML =
                    '<i class="bi bi-trash"></i> Delete Permanently';
            }
        }
    }
    tableBody?.addEventListener("click", event => {
        const viewButton = event.target.closest(".view-archived-order");
        const restoreButton = event.target.closest(".restore-archived-order");
        const deleteButton = event.target.closest(".delete-archived-order");

        if (deleteButton) {
            deleteArchivedOrder(
                Number(deleteButton.dataset.orderId),
                deleteButton
            );
        }

        if (viewButton) {
            viewArchivedOrder(Number(viewButton.dataset.orderId));
        }

        if (restoreButton) {
            restoreOrder(
                Number(restoreButton.dataset.orderId),
                restoreButton
            );
        }
    });

    refreshButton?.addEventListener("click", loadArchivedOrders);

    loadArchivedOrders();
});
