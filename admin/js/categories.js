
"use strict";

const API_URL = "/api/categories";

let categories = [];

const table = document.getElementById("categoriesTable");
const searchInput = document.getElementById("categorySearch");
const form = document.getElementById("categoryForm");
const modalElement = document.getElementById("categoryModal");
const categoryModal = bootstrap.Modal.getOrCreateInstance(modalElement);

const nameInput = document.getElementById("categoryName");
const slugInput = document.getElementById("categorySlug");
const descriptionInput = document.getElementById("categoryDescription");
const idInput = document.getElementById("categoryId");
const saveButton = document.getElementById("saveButton");

let manuallyEditedSlug = false;

// Escape database values before displaying them in HTML.
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// Generate URL-friendly slugs.
function createSlug(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

// Display messages.
function showAlert(message, type = "success") {
    document.getElementById("alertArea").innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${escapeHTML(message)}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Send API requests.
async function apiRequest(method, body = null) {
    const options = {
        method,
        credentials: "same-origin",
        headers: {
            "Accept": "application/json"
        }
    };

    if (body !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(API_URL, options);

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (response.status === 401) {
        throw new Error("Your admin session has expired. Please log in again.");
    }

    if (!response.ok || !data.success) {
        throw new Error(data.message || "The request could not be completed.");
    }

    return data;
}

// Load categories from TiDB.
async function loadCategories() {
    table.innerHTML = `
        <tr>
            <td colspan="5" class="text-center py-5">
                <div class="spinner-border spinner-border-sm text-success"></div>
                <div class="muted mt-2">Loading categories...</div>
            </td>
        </tr>
    `;

    try {
        const data = await apiRequest("GET");

        categories = Array.isArray(data.categories)
            ? data.categories
            : [];

        updateStatistics();
        renderCategories();

    } catch (error) {
        table.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-5 text-danger">
                    ${escapeHTML(error.message)}
                    <div class="mt-3">
                        <button class="btn btn-outline-success btn-sm"
                                onclick="loadCategories()">
                            Try Again
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }
}

// Update dashboard statistics.
function updateStatistics() {
    const totalProducts = categories.reduce(
        (sum, category) => sum + Number(category.product_count || 0),
        0
    );

    const usedCategories = categories.filter(
        category => Number(category.product_count || 0) > 0
    ).length;

    document.getElementById("totalCategories").textContent =
        categories.length;

    document.getElementById("totalAssigned").textContent =
        totalProducts;

    document.getElementById("usedCategories").textContent =
        usedCategories;
}

// Format dates.
function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-UG", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// Render categories in the table.
function renderCategories() {
    const search = searchInput.value.trim().toLowerCase();

    const filtered = categories.filter(category => {
        return [
            category.name,
            category.slug,
            category.description
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );
    });

    if (filtered.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">
                        <i class="bi bi-tags"></i>
                        <strong>No categories found</strong>
                        <div class="muted mt-2">
                            Add a category or try another search.
                        </div>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    table.innerHTML = filtered.map(category => {
        const count = Number(category.product_count || 0);

        return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-3">
                        <div class="category-icon">
                            <i class="bi bi-tag"></i>
                        </div>
                        <div>
                            <div class="fw-bold">
                                ${escapeHTML(category.name)}
                            </div>
                            <div class="muted">
                                ${escapeHTML(category.description || "No description")}
                            </div>
                        </div>
                    </div>
                </td>

                <td>
                    <span class="slug">${escapeHTML(category.slug)}</span>
                </td>

                <td>
                    <span class="count-badge">
                        ${count} ${count === 1 ? "Product" : "Products"}
                    </span>
                </td>

                <td>${escapeHTML(formatDate(category.created_at))}</td>

                <td class="text-end">
                    <button class="action-btn edit-btn"
                        title="Edit category"
                        onclick="editCategory(${Number(category.id)})">
                        <i class="bi bi-pencil-square"></i>
                    </button>

                    <button class="action-btn delete-btn"
                        title="Delete category"
                        onclick="deleteCategory(${Number(category.id)})">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

// Open a blank Add Category form.
function openAddModal() {
    form.reset();

    idInput.value = "";
    slugInput.value = "";
    manuallyEditedSlug = false;

    document.getElementById("modalTitle").textContent =
        "Add New Category";

    saveButton.textContent = "Save Category";
    saveButton.disabled = false;
}

// Automatically generate slug from category name.
nameInput.addEventListener("input", () => {
    if (!manuallyEditedSlug) {
        slugInput.value = createSlug(nameInput.value);
    }
});

slugInput.addEventListener("input", () => {
    manuallyEditedSlug = true;
});

// Open Edit Category form.
function editCategory(id) {
    const category = categories.find(
        item => Number(item.id) === Number(id)
    );

    if (!category) {
        showAlert("Category not found.", "danger");
        return;
    }

    idInput.value = category.id;
    nameInput.value = category.name || "";
    slugInput.value = category.slug || "";
    descriptionInput.value = category.description || "";

    manuallyEditedSlug = true;

    document.getElementById("modalTitle").textContent =
        "Edit Category";

    saveButton.textContent = "Update Category";

    categoryModal.show();
}

// Save a new category or update an existing one.
form.addEventListener("submit", async event => {
    event.preventDefault();

    const id = idInput.value;

    const body = {
        name: nameInput.value.trim(),
        slug: createSlug(slugInput.value),
        description: descriptionInput.value.trim()
    };

    if (!body.name || !body.slug) {
        showAlert("Please enter a category name and valid slug.", "danger");
        return;
    }

    if (body.name.length > 150 || body.slug.length > 150) {
        showAlert("Category name and slug must be 150 characters or fewer.", "danger");
        return;
    }

    if (body.description.length > 60000) {
        showAlert("The description is too long.", "danger");
        return;
    }

    if (id) {
        body.id = Number(id);
    }

    saveButton.disabled = true;
    saveButton.textContent = id ? "Updating..." : "Saving...";

    try {
        const data = await apiRequest(id ? "PATCH" : "POST", body);

        categoryModal.hide();
        form.reset();

        showAlert(data.message || "Category saved successfully.");

        await loadCategories();

    } catch (error) {
        showAlert(error.message, "danger");

    } finally {
        saveButton.disabled = false;
        saveButton.textContent = id ? "Update Category" : "Save Category";
    }
});

// Delete a category safely.
async function deleteCategory(id) {
    const category = categories.find(
        item => Number(item.id) === Number(id)
    );

    if (!category) return;

    const productCount = Number(category.product_count || 0);

    if (productCount > 0) {
        showAlert(
            `Cannot delete "${category.name}". It has ${productCount} assigned products. Move those products to another category first.`,
            "warning"
        );
        return;
    }

    const confirmed = window.confirm(
        `Are you sure you want to delete "${category.name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    try {
        const data = await apiRequest("DELETE", { id });

        showAlert(data.message || "Category deleted successfully.");

        await loadCategories();

    } catch (error) {
        showAlert(error.message, "danger");
    }
}

// Search categories.
searchInput.addEventListener("input", renderCategories);

// Make functions available to HTML buttons.
window.loadCategories = loadCategories;
window.openAddModal = openAddModal;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;

// Load categories when the page opens.
document.addEventListener("DOMContentLoaded", loadCategories);