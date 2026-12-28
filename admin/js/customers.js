document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("customersTableBody");
    const message = document.getElementById("customersMessage");

    const totalCustomers = document.getElementById("totalCustomers");
    const newCustomers = document.getElementById("newCustomers");
    const customersWithOrders = document.getElementById("customersWithOrders");

    const searchInput = document.getElementById("customerSearch");
    const clearSearch = document.getElementById("clearCustomerSearch");
    const refreshButton = document.getElementById("refreshCustomers");

    const detailsModalElement = document.getElementById("customerDetailsModal");
    const detailsBody = document.getElementById("customerDetailsBody");

    let customers = [];

    const currency = value =>
        `UGX ${Number(value || 0).toLocaleString("en-UG")}`;

    const formatDate = value => {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "—";

        return date.toLocaleDateString("en-UG", {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    };

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    async function loadCustomers() {
        if (!tableBody) return;

        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4">
                    Loading customers...
                </td>
            </tr>
        `;

        if (message) message.textContent = "";

        try {
            const response = await fetch("/api/customers", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            if (response.status === 401 || response.status === 403) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load customers.");
            }

            customers = Array.isArray(data.customers) ? data.customers : [];

            const stats = data.stats || {};

            if (totalCustomers) {
                totalCustomers.textContent =
                    Number(stats.totalCustomers || 0).toLocaleString("en-UG");
            }

            if (newCustomers) {
                newCustomers.textContent =
                    Number(stats.newCustomers || 0).toLocaleString("en-UG");
            }

            if (customersWithOrders) {
                customersWithOrders.textContent =
                    Number(stats.customersWithOrders || 0).toLocaleString("en-UG");
            }

            renderCustomers();

        } catch (error) {
            console.error("Customers loading error:", error);

            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-danger py-4">
                        Unable to load customers. Please refresh the page.
                    </td>
                </tr>
            `;

            if (message) message.textContent = error.message;
        }
    }

    function renderCustomers() {
        if (!tableBody) return;

        const search = (searchInput?.value || "").trim().toLowerCase();

        const filteredCustomers = customers.filter(customer => {
            const searchableText = [
                customer.first_name,
                customer.last_name,
                customer.email,
                customer.phone,
                customer.city,
                customer.country
            ].join(" ").toLowerCase();

            return searchableText.includes(search);
        });

        if (!filteredCustomers.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4 text-muted">
                        ${customers.length
                            ? "No customers match your search."
                            : "No customers found."}
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = filteredCustomers.map(customer => {
            const fullName = [
                customer.first_name,
                customer.last_name
            ].filter(Boolean).join(" ");

            const location = [
                customer.city,
                customer.country
            ].filter(Boolean).join(", ");

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(fullName || "Unnamed Customer")}</strong>
                    </td>

                    <td>
                        <div>${escapeHTML(customer.email || "No email")}</div>
                        <small class="text-muted">
                            ${escapeHTML(customer.phone || "No phone")}
                        </small>
                    </td>

                    <td>${escapeHTML(location || "—")}</td>

                    <td>${Number(customer.order_count || 0)}</td>

                    <td>${currency(customer.total_spent)}</td>

                    <td>${formatDate(customer.created_at)}</td>

                    <td>
                        <button
                            class="btn btn-sm btn-outline-success view-customer"
                            data-customer-id="${Number(customer.id)}">
                            <i class="bi bi-eye"></i> View
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function viewCustomer(customerId) {
        if (!detailsBody || !detailsModalElement) return;

        detailsBody.innerHTML = `
            <div class="text-center py-4">
                Loading customer details...
            </div>
        `;

        bootstrap.Modal.getOrCreateInstance(detailsModalElement).show();

        try {
            const response = await fetch(
                `/api/customers?id=${encodeURIComponent(customerId)}`,
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            if (response.status === 401 || response.status === 403) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load customer details.");
            }

            const customer = data.customer;
            const orders = Array.isArray(data.orders) ? data.orders : [];

            const fullName = [
                customer.first_name,
                customer.last_name
            ].filter(Boolean).join(" ");

            detailsBody.innerHTML = `
                <div class="mb-4">
                    <h5>${escapeHTML(fullName || "Customer")}</h5>
                    <p class="mb-1">
                        <i class="bi bi-envelope"></i>
                        ${escapeHTML(customer.email || "No email")}
                    </p>
                    <p class="mb-1">
                        <i class="bi bi-telephone"></i>
                        ${escapeHTML(customer.phone || "No phone")}
                    </p>
                    <p class="mb-1">
                        <i class="bi bi-geo-alt"></i>
                        ${escapeHTML(customer.address || "No address")}
                    </p>
                    <p class="mb-1">
                        ${escapeHTML(customer.city || "")}
                        ${escapeHTML(customer.country || "")}
                    </p>
                    <p class="text-muted small">
                        Registered: ${formatDate(customer.created_at)}
                    </p>
                </div>

                <hr>

                <h6 class="mb-3">Order History (${orders.length})</h6>

                ${orders.length ? orders.map(order => `
                    <div class="border rounded p-3 mb-3">
                        <div class="d-flex justify-content-between flex-wrap gap-2">
                            <strong>Order #${Number(order.id)}</strong>
                            <span class="badge bg-secondary">
                                ${escapeHTML(order.order_status || "Unknown")}
                            </span>
                        </div>

                        <p class="small text-muted mb-2">
                            ${formatDate(order.created_at)}
                        </p>

                        <p class="mb-2">
                            Total: <strong>${currency(order.total_amount)}</strong>
                        </p>

                        <div class="small">
                            ${(Array.isArray(order.items) ? order.items : []).map(item => `
                                <div>
                                    ${escapeHTML(item.product_name || "Product")}
                                    × ${Number(item.quantity || 0)}
                                </div>
                            `).join("") || "No order items found."}
                        </div>
                    </div>
                `).join("") : `
                    <p class="text-muted">This customer has no orders yet.</p>
                `}
            `;

        } catch (error) {
            console.error("Customer details error:", error);

            detailsBody.innerHTML = `
                <div class="alert alert-danger">
                    ${escapeHTML(error.message)}
                </div>
            `;
        }
    }

    searchInput?.addEventListener("input", renderCustomers);

    clearSearch?.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        renderCustomers();
    });

    refreshButton?.addEventListener("click", loadCustomers);

    tableBody?.addEventListener("click", event => {
        const button = event.target.closest(".view-customer");

        if (!button) return;

        const customerId = Number(button.dataset.customerId);

        if (Number.isInteger(customerId) && customerId > 0) {
            viewCustomer(customerId);
        }
    });

    loadCustomers();
});