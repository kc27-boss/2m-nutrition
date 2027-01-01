document.addEventListener("DOMContentLoaded", () => {
    const collectedRevenueElement = document.getElementById("collectedRevenue");
    const outstandingPaymentsElement = document.getElementById("outstandingPayments");
    const pendingPaymentCountElement = document.getElementById("pendingPaymentCount");
    const totalOrdersElement = document.getElementById("totalOrders");
    const averageOrderValueElement = document.getElementById("averageOrderValue");
    const deliveredOrdersElement = document.getElementById("deliveredOrders");
    const refundedOrdersElement = document.getElementById("refundedOrders");
    const refundedValueElement = document.getElementById("refundedValue");
    const cancelledOrdersElement = document.getElementById("cancelledOrders");
    const totalOrderValueElement = document.getElementById("totalOrderValue");

    const topProductsBody = document.getElementById("topProductsBody");
    const orderStatusBreakdown = document.getElementById("orderStatusBreakdown");
    const paymentStatusBreakdown = document.getElementById("paymentStatusBreakdown");

    const startDateInput = document.getElementById("startDate");
    const endDateInput = document.getElementById("endDate");

    const applyFiltersButton = document.getElementById("applyFilters");
    const resetFiltersButton = document.getElementById("resetFilters");
    const refreshButton = document.getElementById("refreshReports");
    const exportButton = document.getElementById("exportReports");

    const errorMessage = document.getElementById("reportsError");
    const infoMessage = document.getElementById("reportsInfo");

    let allOrders = [];
    let filteredOrders = [];
    let revenueChart = null;
    let chartPeriod = "daily";

    const currency = amount =>
        "UGX " + Number(amount || 0).toLocaleString("en-UG", {
            maximumFractionDigits: 0
        });

    const numberFormat = value =>
        Number(value || 0).toLocaleString("en-UG");

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    const getAmount = value => {
        const amount = Number(value);
        return Number.isFinite(amount) ? amount : 0;
    };

    const getPaymentStatus = order =>
        String(order.payment_status || "pending").toLowerCase();

    const getOrderStatus = order =>
        String(order.order_status || "pending").toLowerCase();

    const getOrderDate = order => {
        if (!order.created_at) return null;

        const date = new Date(order.created_at);
        return Number.isNaN(date.getTime()) ? null : date;
    };

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.style.display = "block";
    }

    function clearMessages() {
        errorMessage.textContent = "";
        errorMessage.style.display = "none";
        infoMessage.textContent = "";
        infoMessage.style.display = "none";
    }

    function showInfo(message) {
        infoMessage.textContent = message;
        infoMessage.style.display = "block";
    }

    async function loadOrders() {
        clearMessages();

        refreshButton.disabled = true;
        refreshButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';

        try {
            const response = await fetch("/api/admin-orders", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            if (response.status === 401) {
                window.location.href = "index.html";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load orders.");
            }

            allOrders = Array.isArray(data.orders) ? data.orders : [];

            applyDateFilters();

            if (allOrders.length === 0) {
                showInfo("There are currently no active orders to include in these reports.");
            }

        } catch (error) {
            console.error("Reports loading error:", error);
            showError(error.message || "Unable to load reports. Please refresh the page.");

            topProductsBody.innerHTML =
                '<tr><td colspan="4" class="report-empty">Unable to load product data.</td></tr>';

            orderStatusBreakdown.innerHTML =
                '<div class="report-empty">Unable to load order statuses.</div>';

            paymentStatusBreakdown.innerHTML =
                '<div class="report-empty">Unable to load payment statuses.</div>';

        } finally {
            refreshButton.disabled = false;
            refreshButton.innerHTML = '<i class="bi bi-arrow-clockwise"></i>';
        }
    }

    function applyDateFilters() {
        const startValue = startDateInput.value;
        const endValue = endDateInput.value;

        if (startValue && endValue && startValue > endValue) {
            showError("The start date cannot be later than the end date.");
            return;
        }

        filteredOrders = allOrders.filter(order => {
            const date = getOrderDate(order);

            if (!date) return false;

            const dateKey = [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, "0"),
                String(date.getDate()).padStart(2, "0")
            ].join("-");

            if (startValue && dateKey < startValue) return false;
            if (endValue && dateKey > endValue) return false;

            return true;
        });

        clearMessages();
        renderReports();
    }

    function renderReports() {
        const activeOrders = filteredOrders.filter(order =>
            getOrderStatus(order) !== "cancelled"
        );
        const totalOrders = activeOrders.length;

        const paidOrders = activeOrders.filter(order =>
            getPaymentStatus(order) === "paid"
        );

        const pendingOrders = activeOrders.filter(order =>
            getPaymentStatus(order) === "pending"
        );

        const refundedOrders = activeOrders.filter(order =>
            getPaymentStatus(order) === "refunded"
        );

        const deliveredOrders = activeOrders.filter(order =>
            getOrderStatus(order) === "delivered"
        );

        const cancelledOrders = filteredOrders.filter(order =>
            getOrderStatus(order) === "cancelled"
        );

        const collectedRevenue = paidOrders.reduce(
            (sum, order) => sum + getAmount(order.total), 0
        );

        const outstandingPayments = pendingOrders.reduce(
            (sum, order) => sum + getAmount(order.total), 0
        );

        const refundedValue = refundedOrders.reduce(
            (sum, order) => sum + getAmount(order.total), 0
        );

        const totalOrderValue = activeOrders.reduce(
            (sum, order) => sum + getAmount(order.total), 0
        );

        const averageOrderValue = totalOrders
            ? totalOrderValue / totalOrders
            : 0;

        collectedRevenueElement.textContent = currency(collectedRevenue);
        outstandingPaymentsElement.textContent = currency(outstandingPayments);
        pendingPaymentCountElement.textContent =
            `${numberFormat(pendingOrders.length)} orders awaiting payment`;

        totalOrdersElement.textContent = numberFormat(totalOrders);
        averageOrderValueElement.textContent = currency(averageOrderValue);
        deliveredOrdersElement.textContent = numberFormat(deliveredOrders.length);

        refundedOrdersElement.textContent = numberFormat(refundedOrders.length);
        refundedValueElement.textContent = `${currency(refundedValue)} refunded`;

        cancelledOrdersElement.textContent = numberFormat(cancelledOrders.length);
        totalOrderValueElement.textContent = currency(totalOrderValue);

        renderTopProducts();
        renderStatusBreakdowns();
        renderRevenueChart();
    }

    function renderTopProducts() {
        const productTotals = new Map();

        filteredOrders
            .filter(order => getOrderStatus(order) !== "cancelled")
            .forEach(order => {
                const items = Array.isArray(order.items) ? order.items : [];

                items.forEach(item => {
                    const productName = item.product_name || "Unnamed product";
                    const quantity = getAmount(item.quantity);
                    const itemValue = getAmount(item.subtotal);

                    if (!productTotals.has(productName)) {
                        productTotals.set(productName, {
                            name: productName,
                            quantity: 0,
                            value: 0
                        });
                    }

                    const product = productTotals.get(productName);
                    product.quantity += quantity;
                    product.value += itemValue;
                });
            });

        const products = Array.from(productTotals.values())
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 10);

        if (!products.length) {
            topProductsBody.innerHTML =
                '<tr><td colspan="4" class="report-empty">No product order data available for this date range.</td></tr>';
            return;
        }

        topProductsBody.innerHTML = products.map((product, index) => `
            <tr>
                <td>${index + 1}</td>
                <td><strong>${escapeHTML(product.name)}</strong></td>
                <td>${numberFormat(product.quantity)}</td>
                <td class="amount">${currency(product.value)}</td>
            </tr>
        `).join("");
    }

    function renderStatusBreakdowns() {
        const orderStatuses = [
            "pending",
            "confirmed",
            "processing",
            "shipped",
            "delivered",
            "cancelled"
        ];

        const paymentStatuses = [
            "pending",
            "paid",
            "failed",
            "refunded"
        ];

        orderStatusBreakdown.innerHTML = orderStatuses.map(status => {
            const count = filteredOrders.filter(order =>
                getOrderStatus(order) === status
            ).length;

            return `
                <div class="report-status-row">
                    <span class="report-status-name">${escapeHTML(status)}</span>
                    <strong class="report-status-count">${numberFormat(count)}</strong>
                </div>
            `;
        }).join("");

        paymentStatusBreakdown.innerHTML = paymentStatuses.map(status => {
            const count = filteredOrders.filter(order =>
                getPaymentStatus(order) === status
            ).length;

            return `
                <div class="report-status-row">
                    <span class="report-status-name">${escapeHTML(status)}</span>
                    <strong class="report-status-count">${numberFormat(count)}</strong>
                </div>
            `;
        }).join("");
    }

    function getDateGroup(date, period) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        if (period === "monthly") {
            return `${year}-${month}`;
        }

        if (period === "weekly") {
            const weekDate = new Date(year, date.getMonth(), date.getDate());
            const weekday = weekDate.getDay() || 7;
            weekDate.setDate(weekDate.getDate() - weekday + 1);

            const weekYear = weekDate.getFullYear();
            const weekMonth = String(weekDate.getMonth() + 1).padStart(2, "0");
            const weekDay = String(weekDate.getDate()).padStart(2, "0");

            return `${weekYear}-${weekMonth}-${weekDay}`;
        }

        return `${year}-${month}-${day}`;
    }

    function formatChartLabel(key, period) {
        if (period === "monthly") {
            const [year, month] = key.split("-");
            return new Date(Number(year), Number(month) - 1, 1)
                .toLocaleDateString("en-UG", {
                    month: "short",
                    year: "numeric"
                });
        }

        if (period === "weekly") {
            const date = new Date(`${key}T00:00:00`);
            return `Week of ${date.toLocaleDateString("en-UG", {
                day: "numeric",
                month: "short"
            })}`;
        }

        const date = new Date(`${key}T00:00:00`);
        return date.toLocaleDateString("en-UG", {
            day: "numeric",
            month: "short"
        });
    }

    function renderRevenueChart() {
        const totals = new Map();

        filteredOrders
            .filter(order =>
                getPaymentStatus(order) === "paid" &&
                getOrderStatus(order) !== "cancelled"
            )
            .forEach(order => {
                const date = getOrderDate(order);
                if (!date) return;

                const key = getDateGroup(date, chartPeriod);
                totals.set(key, (totals.get(key) || 0) + getAmount(order.total));
            });

        const sortedKeys = Array.from(totals.keys()).sort();

        const labels = sortedKeys.map(key =>
            formatChartLabel(key, chartPeriod)
        );

        const values = sortedKeys.map(key => totals.get(key));

        const canvas = document.getElementById("revenueChart");

        if (revenueChart) {
            revenueChart.destroy();
            revenueChart = null;
        }

        if (typeof Chart === "undefined") {
            return;
        }

        revenueChart = new Chart(canvas, {
            type: "line",
            data: {
                labels: labels.length ? labels : ["No paid orders"],
                datasets: [{
                    label: "Collected Revenue (UGX)",
                    data: values.length ? values : [0],
                    borderColor: "#198754",
                    backgroundColor: "rgba(25, 135, 84, 0.12)",
                    borderWidth: 3,
                    fill: true,
                    tension: 0.35,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: "index"
                },
                plugins: {
                    legend: {
                        display: true,
                        position: "top"
                    },
                    tooltip: {
                        callbacks: {
                            label: context =>
                                ` ${currency(context.raw)}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: value =>
                                "UGX " + Number(value).toLocaleString("en-UG")
                        },
                        grid: {
                            color: "#edf0f2"
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    function exportCSV() {
        if (!filteredOrders.length) {
            showError("There are no orders to export for the selected date range.");
            return;
        }

        const headers = [
            "Order Number",
            "Customer",
            "Phone",
            "Order Date",
            "Order Status",
            "Payment Status",
            "Payment Method",
            "Subtotal",
            "Delivery Fee",
            "Total",
            "Items"
        ];

        const rows = filteredOrders.map(order => {
            const customer = [
                order.first_name || "",
                order.last_name || ""
            ].join(" ").trim();

            const items = (Array.isArray(order.items) ? order.items : [])
                .map(item =>
                    `${item.product_name || "Product"} x ${item.quantity || 0}`
                )
                .join("; ");

            return [
                order.order_number || order.id,
                customer,
                order.phone || "",
                order.created_at || "",
                order.order_status || "",
                order.payment_status || "",
                order.payment_method || "",
                getAmount(order.subtotal),
                getAmount(order.delivery_fee),
                getAmount(order.total),
                items
            ];
        });

        const csvEscape = value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`;

        const csv = [
            headers.map(csvEscape).join(","),
            ...rows.map(row => row.map(csvEscape).join(","))
        ].join("\r\n");

        const blob = new Blob(["\uFEFF" + csv], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `2m-nutrition-reports-${new Date().toISOString().slice(0, 10)}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    document.querySelectorAll("[data-chart-period]").forEach(button => {
        button.addEventListener("click", () => {
            chartPeriod = button.dataset.chartPeriod;

            document.querySelectorAll("[data-chart-period]").forEach(item => {
                item.classList.remove("btn-success");
                item.classList.add("btn-outline-success");
            });

            button.classList.remove("btn-outline-success");
            button.classList.add("btn-success");

            renderRevenueChart();
        });
    });

    applyFiltersButton.addEventListener("click", applyDateFilters);

    resetFiltersButton.addEventListener("click", () => {
        startDateInput.value = "";
        endDateInput.value = "";
        clearMessages();
        applyDateFilters();
    });

    refreshButton.addEventListener("click", loadOrders);
    exportButton.addEventListener("click", exportCSV);

    loadOrders();
});
