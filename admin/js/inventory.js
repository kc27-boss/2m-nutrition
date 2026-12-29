
const API_URL = "/api/inventory";

let inventoryProducts = [];

const elements = {
    totalProducts: document.getElementById("totalProducts"),
    totalStock: document.getElementById("totalStock"),
    lowStock: document.getElementById("lowStock"),
    outOfStock: document.getElementById("outOfStock"),
    search: document.getElementById("searchInventory"),
    filter: document.getElementById("inventoryFilter"),
    resultsCount: document.getElementById("resultsCount"),
    tableBody: document.getElementById("inventoryTableBody"),
    tableContainer: document.getElementById("inventoryTableContainer"),
    loading: document.getElementById("inventoryLoading"),
    error: document.getElementById("inventoryError"),
    empty: document.getElementById("inventoryEmpty"),
    message: document.getElementById("inventoryMessage"),
    refresh: document.getElementById("refreshInventory")
};

function showMessage(message, type = "success") {
    elements.message.className = `alert alert-${type}`;
    elements.message.textContent = message;

    window.scrollTo({ top: 0, behavior: "smooth" });

    setTimeout(() => {
        elements.message.classList.add("d-none");
    }, 4000);
}

function getStockStatus(product) {
    const quantity = Number(product.stock_quantity || 0);
    const reorder = Number(product.reorder_level ?? 5);

    if (quantity <= 0) {
        return {
            label: "Out of Stock",
            className: "stock-empty",
            filter: "out"
        };
    }

    if (quantity <= reorder) {
        return {
            label: "Low Stock",
            className: "stock-low",
            filter: "low"
        };
    }

    return {
        label: "In Stock",
        className: "stock-good",
        filter: "good"
    };
}

function updateSummary(summary) {
    elements.totalProducts.textContent = summary.totalProducts ?? 0;
    elements.totalStock.textContent = summary.totalStock ?? 0;
    elements.lowStock.textContent = summary.lowStock ?? 0;
    elements.outOfStock.textContent = summary.outOfStock ?? 0;
}

async function loadInventory() {
    elements.loading.classList.remove("d-none");
    elements.error.classList.add("d-none");
    elements.tableContainer.classList.add("d-none");
    elements.empty.classList.add("d-none");

    try {
        const response = await fetch(API_URL, {
            method: "GET",
            credentials: "include",
            cache: "no-store"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load inventory.");
        }

        inventoryProducts = data.products || [];

        updateSummary(data.summary || {});
        renderInventory();

    } catch (error) {
        elements.error.textContent = error.message;
        elements.error.classList.remove("d-none");
    } finally {
        elements.loading.classList.add("d-none");
    }
}

function renderInventory() {
    const searchTerm = elements.search.value.trim().toLowerCase();
    const filter = elements.filter.value;

    const filteredProducts = inventoryProducts.filter(product => {
        const matchesSearch = String(product.name || "")
            .toLowerCase()
            .includes(searchTerm);

        const status = getStockStatus(product);
        const matchesFilter = filter === "all" || status.filter === filter;

        return matchesSearch && matchesFilter;
    });

    elements.tableBody.innerHTML = "";

    elements.resultsCount.textContent =
        `${filteredProducts.length} product${filteredProducts.length === 1 ? "" : "s"}`;

    if (filteredProducts.length === 0) {
        elements.tableContainer.classList.add("d-none");
        elements.empty.classList.remove("d-none");
        return;
    }

    elements.empty.classList.add("d-none");
    elements.tableContainer.classList.remove("d-none");

    filteredProducts.forEach(product => {
        const status = getStockStatus(product);
        const quantity = Number(product.stock_quantity || 0);

        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.className = "product-name";
        nameCell.textContent = product.name;

        const quantityCell = document.createElement("td");

        const quantityInput = document.createElement("input");
        quantityInput.type = "number";
        quantityInput.min = "0";
        quantityInput.step = "1";
        quantityInput.className = "form-control form-control-sm quantity-input";
        quantityInput.value = quantity;
        quantityInput.setAttribute("aria-label", `Stock quantity for ${product.name}`);

        quantityCell.appendChild(quantityInput);

        const statusCell = document.createElement("td");

        const badge = document.createElement("span");
        badge.className = `stock-badge ${status.className}`;
        badge.textContent = status.label;

        statusCell.appendChild(badge);

        const actionCell = document.createElement("td");

        const saveButton = document.createElement("button");
        saveButton.type = "button";
        saveButton.className = "btn btn-sm btn-primary";
        saveButton.innerHTML = '<i class="bi bi-check-lg"></i> Update';

        saveButton.addEventListener("click", async () => {
            await updateStock(product.id, quantityInput, saveButton);
        });

        actionCell.appendChild(saveButton);

        row.append(nameCell, quantityCell, statusCell, actionCell);

        elements.tableBody.appendChild(row);
    });
}

async function updateStock(id, input, button) {
    const quantity = Number(input.value);

    if (
        input.value.trim() === "" ||
        !Number.isSafeInteger(quantity) ||
        quantity < 0
    ) {
        showMessage("Enter a valid non-negative whole number.", "warning");
        input.focus();
        return;
    }

    const originalText = button.innerHTML;

    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Saving';

    try {
        const response = await fetch(API_URL, {
            method: "PUT",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                id,
                stock_quantity: quantity
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update stock.");
        }

        showMessage(data.message || "Stock updated successfully.");

        await loadInventory();

    } catch (error) {
        showMessage(error.message, "danger");
        button.disabled = false;
        button.innerHTML = originalText;
    }
}

elements.search.addEventListener("input", renderInventory);
elements.filter.addEventListener("change", renderInventory);
elements.refresh.addEventListener("click", loadInventory);

loadInventory();
