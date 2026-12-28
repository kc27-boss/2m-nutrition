
document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("inventoryTableBody");
    const tableContainer = document.getElementById("inventoryTableContainer");
    const loading = document.getElementById("inventoryLoading");
    const errorBox = document.getElementById("inventoryError");
    const emptyBox = document.getElementById("inventoryEmpty");

    const totalProducts = document.getElementById("totalProducts");
    const totalStock = document.getElementById("totalStock");
    const lowStock = document.getElementById("lowStock");
    const outOfStock = document.getElementById("outOfStock");

    const searchInput = document.getElementById("searchInventory");
    const filterInput = document.getElementById("inventoryFilter");
    const resultsCount = document.getElementById("resultsCount");
    const refreshButton = document.getElementById("refreshInventory");
    const messageBox = document.getElementById("inventoryMessage");

    let allProducts = [];
    let savingIds = new Set();

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    const numberFormat = value =>
        Number(value || 0).toLocaleString("en-UG");

    function showMessage(message, type = "success") {
        messageBox.textContent = message;
        messageBox.className = `alert alert-${type}`;
    }

    function hideMessage() {
        messageBox.classList.add("d-none");
    }

    function getStockStatus(product) {
        const available = Number(product.quantity_available || 0);
        const reorder = Number(product.reorder_level || 0);

        if (available <= 0) {
            return {
                label: "Out of Stock",
                className: "stock-empty"
            };
        }

        if (available <= reorder) {
            return {
                label: "Low Stock",
                className: "stock-low"
            };
        }

        return {
            label: "In Stock",
            className: "stock-good"
        };
    }

    function updateStatistics() {
        totalProducts.textContent = allProducts.length;

        totalStock.textContent = numberFormat(
            allProducts.reduce(
                (sum, product) =>
                    sum + Number(product.stock_quantity || 0),
                0
            )
        );

        lowStock.textContent = allProducts.filter(product => {
            const available = Number(product.quantity_available || 0);
            const reorder = Number(product.reorder_level || 0);

            return available > 0 && available <= reorder;
        }).length;

        outOfStock.textContent = allProducts.filter(
            product => Number(product.quantity_available || 0) <= 0
        ).length;
    }

    function renderProducts() {
        const search = searchInput.value.trim().toLowerCase();
        const filter = filterInput.value;

        const filtered = allProducts.filter(product => {
            const name = String(product.name || "").toLowerCase();
            const available = Number(product.quantity_available || 0);
            const reorder = Number(product.reorder_level || 0);
            const mismatch =
                Number(product.stock_quantity || 0) !== available;

            const matchesSearch = name.includes(search);

            let matchesFilter = true;

            if (filter === "low") {
                matchesFilter = available > 0 && available <= reorder;
            }

            if (filter === "out") {
                matchesFilter = available <= 0;
            }

            if (filter === "mismatch") {
                matchesFilter = mismatch;
            }

            return matchesSearch && matchesFilter;
        });

        resultsCount.textContent =
            `${filtered.length} product${filtered.length === 1 ? "" : "s"}`;

        tableBody.innerHTML = "";

        filtered.forEach(product => {
            const status = getStockStatus(product);
            const mismatch =
                Number(product.stock_quantity || 0) !==
                Number(product.quantity_available || 0);

            const row = document.createElement("tr");

            row.dataset.id = product.id;

            row.innerHTML = `
                <td>
                    <input
                        type="text"
                        class="form-control name-input"
                        data-field="name"
                        value="${escapeHTML(product.name)}"
                        maxlength="200"
                    >
                    <small class="text-muted">ID: ${Number(product.id)}</small>
                </td>

                <td>
                    <input
                        type="number"
                        class="form-control quantity-input"
                        data-field="stock_quantity"
                        value="${Number(product.stock_quantity || 0)}"
                        min="0"
                        step="1"
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="form-control quantity-input"
                        data-field="quantity_available"
                        value="${Number(product.quantity_available || 0)}"
                        min="0"
                        step="1"
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="form-control quantity-input"
                        data-field="reorder_level"
                        value="${Number(product.reorder_level || 0)}"
                        min="0"
                        step="1"
                    >
                </td>

                <td>
                    <span class="stock-badge ${status.className}">
                        ${status.label}
                    </span>

                    ${mismatch ? `
                        <div class="mt-1">
                            <span class="stock-badge stock-mismatch">
                                Values differ
                            </span>
                        </div>
                    ` : ""}
                </td>

                <td class="edit-actions">
                    <button
                        type="button"
                        class="btn btn-sm btn-primary save-inventory"
                    >
                        <i class="bi bi-check-lg"></i> Save
                    </button>

                    <button
                        type="button"
                        class="btn btn-sm btn-outline-secondary cancel-inventory"
                    >
                        Cancel
                    </button>
                </td>
            `;

            tableBody.appendChild(row);
        });

        tableContainer.classList.toggle("d-none", filtered.length === 0);
        emptyBox.classList.toggle("d-none", filtered.length !== 0);
    }

    async function loadInventory() {
        try {
            loading.classList.remove("d-none");
            tableContainer.classList.add("d-none");
            errorBox.classList.add("d-none");
            emptyBox.classList.add("d-none");
            hideMessage();

            const response = await fetch("/api/inventory", {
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
                throw new Error(
                    data.message || "Unable to load inventory."
                );
            }

            allProducts = data.products || [];

            updateStatistics();
            renderProducts();

        } catch (error) {
            console.error("Inventory loading error:", error);

            errorBox.textContent = error.message;
            errorBox.classList.remove("d-none");

        } finally {
            loading.classList.add("d-none");
        }
    }

    function validateRow(row) {
        const fields = {};

        for (const field of [
            "name",
            "stock_quantity",
            "quantity_available",
            "reorder_level"
        ]) {
            const input = row.querySelector(`[data-field="${field}"]`);

            if (field === "name") {
                fields[field] = input.value.trim();

                if (!fields[field] || fields[field].length > 200) {
                    throw new Error("Enter a valid product name.");
                }

                continue;
            }

            const value = input.value.trim();
            const number = Number(value);

            if (
                value === "" ||
                !Number.isSafeInteger(number) ||
                number < 0
            ) {
                throw new Error(
                    "Quantities and reorder levels must be non-negative whole numbers."
                );
            }

            fields[field] = number;
        }

        return fields;
    }

    async function saveRow(row) {
        const id = Number(row.dataset.id);

        if (savingIds.has(id)) return;

        const button = row.querySelector(".save-inventory");

        try {
            hideMessage();

            const fields = validateRow(row);

            savingIds.add(id);
            button.disabled = true;
            button.innerHTML =
                '<span class="spinner-border spinner-border-sm"></span> Saving';

            const response = await fetch("/api/inventory", {
                method: "PUT",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    id,
                    ...fields
                })
            });

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "index.html";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to save inventory."
                );
            }

            showMessage(
                `${fields.name} updated successfully.`,
                "success"
            );

            await loadInventory();

        } catch (error) {
            console.error("Inventory save error:", error);

            showMessage(error.message, "danger");

        } finally {
            savingIds.delete(id);

            if (button) {
                button.disabled = false;
                button.innerHTML =
                    '<i class="bi bi-check-lg"></i> Save';
            }
        }
    }

    tableBody.addEventListener("click", event => {
        const saveButton = event.target.closest(".save-inventory");
        const cancelButton = event.target.closest(".cancel-inventory");

        if (saveButton) {
            const row = saveButton.closest("tr");
            saveRow(row);
        }

        if (cancelButton) {
            renderProducts();
            hideMessage();
        }
    });

    searchInput.addEventListener("input", renderProducts);
    filterInput.addEventListener("change", renderProducts);
    refreshButton.addEventListener("click", loadInventory);

    loadInventory();
});
