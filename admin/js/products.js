
const productsTableBody = document.getElementById("productsTableBody");
const productsTableContainer = document.getElementById("productsTableContainer");

const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");
const emptyMessage = document.getElementById("emptyMessage");

const totalProducts = document.getElementById("totalProducts");
const activeProducts = document.getElementById("activeProducts");
const inactiveProducts = document.getElementById("inactiveProducts");

const searchInput = document.getElementById("searchProducts");
const categoryFilter = document.getElementById("categoryFilter");
const resultsCount = document.getElementById("resultsCount");

// ADD PRODUCT ELEMENTS
const addProductForm = document.getElementById("addProductForm");
const productCategory = document.getElementById("productCategory");
const addProductMessage = document.getElementById("addProductMessage");
const saveProductButton = document.getElementById("saveProductButton");

// BULK DELETE ELEMENTS
const selectAllProducts = document.getElementById("selectAllProducts");
const bulkDeleteButton = document.getElementById("bulkDeleteButton");
const selectedCount = document.getElementById("selectedCount");
const selectionSummary = document.getElementById("selectionSummary");
const bulkDeleteModalElement = document.getElementById("bulkDeleteModal");
const bulkDeleteModal = bootstrap.Modal.getOrCreateInstance(bulkDeleteModalElement);
const deleteProductCount = document.getElementById("deleteProductCount");
const confirmBulkDeleteButton = document.getElementById("confirmBulkDeleteButton");
const deleteResultMessage = document.getElementById("deleteResultMessage");
const bulkDeleteMessage = document.getElementById("bulkDeleteMessage");

let allProducts = [];
let visibleProducts = [];
let selectedProductIds = new Set();
let deletingProducts = false;

// LOAD PRODUCTS
async function loadProducts() {
    try {
        loadingMessage.classList.remove("d-none");
        errorMessage.classList.add("d-none");

        const response = await fetch("/api/products", {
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
            throw new Error(data.message || "Unable to load products.");
        }

        allProducts = data.products || [];

        // Remove selections for products that no longer exist.
        const existingIds = new Set(
            allProducts.map(product => String(product.id))
        );

        selectedProductIds = new Set(
            [...selectedProductIds].filter(id => existingIds.has(id))
        );

        updateStatistics();
        loadCategories();
        filterProducts();

    } catch (error) {
        console.error("Products loading error:", error);

        errorMessage.textContent = error.message;
        errorMessage.classList.remove("d-none");

    } finally {
        loadingMessage.classList.add("d-none");
    }
}

// UPDATE PRODUCT COUNTS
function updateStatistics() {
    totalProducts.textContent = allProducts.length;

    activeProducts.textContent = allProducts.filter(
        product => product.status === "active"
    ).length;

    inactiveProducts.textContent = allProducts.filter(
        product => product.status === "inactive"
    ).length;
}

// LOAD CATEGORY FILTER
function loadCategories() {
    const categories = [
        ...new Set(
            allProducts
                .map(product => product.category_name)
                .filter(Boolean)
        )
    ];

    const selectedCategory = categoryFilter.value;

    categoryFilter.innerHTML = '<option value="">All Categories</option>';

    categories.sort().forEach(category => {
        const option = document.createElement("option");

        option.value = category;
        option.textContent = category;

        categoryFilter.appendChild(option);
    });

    if (categories.includes(selectedCategory)) {
        categoryFilter.value = selectedCategory;
    }
}

// LOAD CATEGORIES INTO ADD PRODUCT FORM
async function loadProductCategories() {
    try {
        productCategory.innerHTML = '<option value="">Loading categories...</option>';
        productCategory.disabled = true;

        const response = await fetch("/api/categories", {
            method: "GET",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load categories.");
        }

        productCategory.innerHTML = '<option value="">Select a category</option>';

        (data.categories || []).forEach(category => {
            const option = document.createElement("option");

            option.value = category.id;
            option.textContent = category.name;

            productCategory.appendChild(option);
        });

        if (!data.categories || data.categories.length === 0) {
            productCategory.innerHTML = '<option value="">No categories available</option>';
        }

        productCategory.disabled = false;

    } catch (error) {
        console.error("Category loading error:", error);

        productCategory.innerHTML = '<option value="">Unable to load categories</option>';
        productCategory.disabled = true;
    }
}

// DISPLAY PRODUCTS
function displayProducts(products) {
    visibleProducts = products;
    productsTableBody.innerHTML = "";

    resultsCount.textContent = `Showing ${products.length} products`;

    productsTableContainer.classList.toggle(
        "d-none",
        products.length === 0
    );

    emptyMessage.classList.toggle(
        "d-none",
        products.length !== 0
    );

    products.forEach(product => {
        const row = document.createElement("tr");

        // CHECKBOX
        const checkboxCell = document.createElement("td");
        checkboxCell.className = "select-column";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "form-check-input product-checkbox";
        checkbox.checked = selectedProductIds.has(String(product.id));
        checkbox.setAttribute("aria-label", `Select ${product.name}`);

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                selectedProductIds.add(String(product.id));
            } else {
                selectedProductIds.delete(String(product.id));
            }

            updateSelection();
        });

        checkboxCell.appendChild(checkbox);

        // PRODUCT IMAGE AND NAME
        const imageCell = document.createElement("td");

        const image = document.createElement("img");
        image.className = "product-image me-2";
        image.alt = product.name;

        if (product.image) {
            image.src = "/" + product.image.replace(/^\/+/, "");
        } else {
            image.src = "https://placehold.co/48x48?text=2M";
        }

        image.onerror = function () {
            this.src = "https://placehold.co/48x48?text=2M";
            this.onerror = null;
        };

        const name = document.createElement("span");
        name.className = "product-name";
        name.textContent = product.name;

        imageCell.appendChild(image);
        imageCell.appendChild(name);

        // CATEGORY
        const categoryCell = document.createElement("td");
        categoryCell.textContent = product.category_name || "Uncategorised";

        // PRICE
        const priceCell = document.createElement("td");
        priceCell.textContent =
            "UGX " + Number(product.price || 0).toLocaleString("en-UG");

        // STOCK
        const stockCell = document.createElement("td");
        stockCell.textContent = product.stock_quantity ?? 0;

        // STATUS
        const statusCell = document.createElement("td");

        const status = document.createElement("span");
        status.className = product.status === "active"
            ? "badge status-active"
            : product.status === "pending"
                ? "badge bg-warning text-dark"
                : "badge status-inactive";

        status.textContent = product.status || "inactive";
        statusCell.appendChild(status);

        // ACTIONS
        const actionsCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "btn btn-sm btn-outline-primary";
        editButton.innerHTML = '<i class="bi bi-pencil"></i> Edit';
        editButton.addEventListener("click", () => editProduct(product));

        actionsCell.appendChild(editButton);

        row.append(
            checkboxCell,
            imageCell,
            categoryCell,
            priceCell,
            stockCell,
            statusCell,
            actionsCell
        );

        productsTableBody.appendChild(row);
    });

    updateSelection();
}

// UPDATE SELECTED PRODUCT COUNTER
function updateSelection() {
    const count = selectedProductIds.size;

    selectedCount.textContent = count;
    selectionSummary.textContent = `${count} products selected`;

    bulkDeleteButton.style.display = count > 0 ? "inline-block" : "none";

    const visibleIds = visibleProducts.map(
        product => String(product.id)
    );

    const selectedVisible = visibleIds.filter(
        id => selectedProductIds.has(id)
    ).length;

    selectAllProducts.checked =
        visibleIds.length > 0 &&
        selectedVisible === visibleIds.length;

    selectAllProducts.indeterminate =
        selectedVisible > 0 &&
        selectedVisible < visibleIds.length;

    selectAllProducts.disabled = visibleIds.length === 0;
}

// SELECT ALL VISIBLE PRODUCTS
selectAllProducts.addEventListener("change", function () {
    visibleProducts.forEach(product => {
        const id = String(product.id);

        if (this.checked) {
            selectedProductIds.add(id);
        } else {
            selectedProductIds.delete(id);
        }
    });

    displayProducts(visibleProducts);
});

// OPEN BULK DELETE CONFIRMATION
bulkDeleteButton.addEventListener("click", function () {
    if (selectedProductIds.size === 0 || deletingProducts) {
        return;
    }

    deleteProductCount.textContent =
        `${selectedProductIds.size} product(s)`;

    deleteResultMessage.className = "alert d-none";
    confirmBulkDeleteButton.disabled = false;

    bulkDeleteModal.show();
});

// BULK DELETE PRODUCTS
confirmBulkDeleteButton.addEventListener("click", async function () {
    if (deletingProducts || selectedProductIds.size === 0) {
        return;
    }

    const ids = [...selectedProductIds].map(Number);

    deletingProducts = true;
    confirmBulkDeleteButton.disabled = true;

    confirmBulkDeleteButton.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2"></span>Deleting...';

    try {
        const response = await fetch("/api/products", {
            method: "DELETE",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ ids })
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete products.");
        }

        const deletedIds = data.deletedIds || [];
        const protectedIds = data.protectedIds || [];
        const notFoundIds = data.notFoundIds || [];

        deletedIds.forEach(id => {
            selectedProductIds.delete(String(id));
        });

        const resultParts = [];

        resultParts.push(`${deletedIds.length} product(s) deleted.`);

        if (protectedIds.length) {
            resultParts.push(
                `${protectedIds.length} product(s) protected because they appear in existing orders.`
            );
        }

        if (notFoundIds.length) {
            resultParts.push(
                `${notFoundIds.length} product(s) were not found.`
            );
        }

        deleteResultMessage.textContent = resultParts.join(" ");
        deleteResultMessage.className = "alert alert-success mt-3";

        await loadProducts();

        // Close the confirmation window after showing the result.
        setTimeout(() => {
            bulkDeleteModal.hide();

            bulkDeleteMessage.textContent = resultParts.join(" ");
            bulkDeleteMessage.className = "alert alert-info";

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }, 1800);

    } catch (error) {
        console.error("Bulk delete error:", error);

        deleteResultMessage.textContent = error.message;
        deleteResultMessage.className = "alert alert-danger mt-3";

    } finally {
        deletingProducts = false;

        confirmBulkDeleteButton.disabled = false;
        confirmBulkDeleteButton.innerHTML =
            '<i class="bi bi-trash"></i> Yes, Delete Selected';
    }
});

// EDIT PRODUCT
async function editProduct(product) {
    const name = window.prompt("Product name", product.name);
    if (name === null) return;

    const categoryId = window.prompt("Category id", product.category_id);
    if (categoryId === null) return;

    const description = window.prompt("Description", product.description || "");
    if (description === null) return;

    const price = window.prompt("Price (UGX)", product.price);
    if (price === null) return;

    const stock = window.prompt("Stock quantity", product.stock_quantity);
    if (stock === null) return;

    const image = window.prompt("Image path", product.image || "");
    if (image === null) return;

    const status = window.prompt(
        "Status (active, pending or inactive)",
        product.status
    );

    if (status === null) return;

    try {
        const response = await fetch("/api/products", {
            method: "PUT",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                id: product.id,
                name: name.trim(),
                category_id: Number(categoryId),
                description,
                price: Number(price),
                stock_quantity: Number(stock),
                image,
                status: status.trim()
            })
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update product.");
        }

        await loadProducts();

    } catch (error) {
        alert(error.message);
    }
}

// SEARCH AND FILTER
function filterProducts() {
    const search = searchInput.value.toLowerCase().trim();
    const category = categoryFilter.value;

    const filteredProducts = allProducts.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(search) ||
            (product.description || "").toLowerCase().includes(search);

        const matchesCategory =
            !category || product.category_name === category;

        return matchesSearch && matchesCategory;
    });

    displayProducts(filteredProducts);
}

searchInput.addEventListener("input", filterProducts);
categoryFilter.addEventListener("change", filterProducts);

// DISPLAY ADD PRODUCT FORM MESSAGE
function showProductMessage(message, type) {
    addProductMessage.textContent = message;
    addProductMessage.className = `alert alert-${type}`;
}

// ADD NEW PRODUCT
addProductForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!addProductForm.checkValidity()) {
        addProductForm.reportValidity();
        return;
    }

    const product = {
        name: document.getElementById("productName").value.trim(),
        category_id: Number(productCategory.value),
        description: document.getElementById("productDescription").value.trim(),
        price: Number(document.getElementById("productPrice").value),
        stock_quantity: Number(document.getElementById("productStock").value),
        image: document.getElementById("productImage").value.trim(),
        status: document.getElementById("productStatus").value
    };

    if (!product.category_id) {
        showProductMessage("Please select a product category.", "danger");
        return;
    }

    saveProductButton.disabled = true;

    saveProductButton.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

    addProductMessage.classList.add("d-none");

    try {
        const response = await fetch("/api/products", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(product)
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to save product.");
        }

        showProductMessage("Product added successfully!", "success");

        addProductForm.reset();

        await loadProducts();

        setTimeout(() => {
            const modalElement = document.getElementById("addProductModal");
            const modal = bootstrap.Modal.getInstance(modalElement);

            if (modal) {
                modal.hide();
            }

            addProductMessage.classList.add("d-none");
        }, 1000);

    } catch (error) {
        console.error("Add product error:", error);

        showProductMessage(error.message, "danger");

    } finally {
        saveProductButton.disabled = false;

        saveProductButton.innerHTML =
            '<i class="bi bi-check-lg"></i> Save Product';
    }
});

// LOAD CATEGORIES WHEN ADD PRODUCT FORM OPENS
document.getElementById("addProductModal").addEventListener(
    "show.bs.modal",
    loadProductCategories
);

// START
loadProducts();
