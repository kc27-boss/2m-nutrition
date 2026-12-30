document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "/api/admin-users";

    const tableBody = document.getElementById("adminsTableBody");
    const searchInput = document.getElementById("adminSearch");
    const roleFilter = document.getElementById("roleFilter");
    const adminForm = document.getElementById("adminForm");
    const modalElement = document.getElementById("adminModal");
    const modal = new bootstrap.Modal(modalElement);

    const messageBox = document.getElementById("usersMessage");
    const saveButton = document.getElementById("saveAdminBtn");

    let admins = [];
    let editingAdminId = null;

    const fields = {
        id: document.getElementById("adminId"),
        name: document.getElementById("fullName"),
        email: document.getElementById("email"),
        password: document.getElementById("adminPassword"),
        role: document.getElementById("adminRoleSelect"),
        status: document.getElementById("adminStatus")
    };

    function showMessage(message, type = "success") {
        messageBox.textContent = message;
        messageBox.className = `alert alert-${type}`;
        messageBox.classList.remove("d-none");

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function hideMessage() {
        messageBox.classList.add("d-none");
        messageBox.textContent = "";
    }

    async function apiRequest(method = "GET", data = null) {
        const options = {
            method,
            credentials: "same-origin",
            cache: "no-store",
            headers: {
                "Accept": "application/json"
            }
        };

        if (data) {
            options.headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(data);
        }

        const response = await fetch(API_URL, options);

        let result;

        try {
            result = await response.json();
        } catch {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok || !result.success) {
            if (response.status === 401) {
                window.location.replace("index.html");
                throw new Error("Your session has expired. Please sign in again.");
            }

            if (response.status === 403) {
                window.location.replace("dashboard.html");
                throw new Error("You are not authorized to manage administrators.");
            }

            throw new Error(result.message || "The request failed.");
        }

        return result;
    }

    function formatRole(role) {
        const roles = {
            super_admin: "Super Admin",
            manager: "Manager",
            staff: "Staff"
        };

        return roles[role] || role;
    }

    function formatDate(value) {
        if (!value) return "Never";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "Unknown";

        return date.toLocaleString();
    }

    function createCell(text) {
        const cell = document.createElement("td");
        cell.textContent = text ?? "";
        return cell;
    }

    function createBadge(text, className) {
        const badge = document.createElement("span");
        badge.className = className;
        badge.textContent = text;
        return badge;
    }

    function renderAdmins() {
        const search = searchInput.value.trim().toLowerCase();
        const selectedRole = roleFilter.value;

        const filtered = admins.filter(admin => {
            const matchesSearch =
                String(admin.full_name || "").toLowerCase().includes(search) ||
                String(admin.email || "").toLowerCase().includes(search);

            const matchesRole =
                !selectedRole || admin.role === selectedRole;

            return matchesSearch && matchesRole;
        });

        tableBody.replaceChildren();

        if (!filtered.length) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center py-5 text-muted";
            cell.textContent = "No administrators found.";

            row.appendChild(cell);
            tableBody.appendChild(row);
        }

        filtered.forEach(admin => {
            const row = document.createElement("tr");

            row.appendChild(createCell(admin.full_name));
            row.appendChild(createCell(admin.email));

            const roleCell = document.createElement("td");
            const roleClass = {
                super_admin: "role-super",
                manager: "role-manager",
                staff: "role-staff"
            }[admin.role] || "role-staff";

            roleCell.appendChild(
                createBadge(formatRole(admin.role), `role-badge ${roleClass}`)
            );

            row.appendChild(roleCell);

            const statusCell = document.createElement("td");
            const statusClass = admin.status === "active"
                ? "status-active"
                : "status-inactive";

            statusCell.appendChild(
                createBadge(
                    admin.status === "active" ? "Active" : "Inactive",
                    `status-badge ${statusClass}`
                )
            );

            row.appendChild(statusCell);
            row.appendChild(createCell(formatDate(admin.last_login)));

            const actionsCell = document.createElement("td");

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "user-action-btn";
            editButton.title = "Edit administrator";
            editButton.dataset.action = "edit";
            editButton.dataset.id = admin.id;
            editButton.innerHTML = '<i class="bi bi-pencil"></i>';

            const statusButton = document.createElement("button");
            statusButton.type = "button";
            statusButton.className = "user-action-btn";
            statusButton.title = admin.status === "active"
                ? "Deactivate account"
                : "Activate account";
            statusButton.dataset.action = "toggle";
            statusButton.dataset.id = admin.id;
            statusButton.innerHTML = admin.status === "active"
                ? '<i class="bi bi-person-slash"></i>'
                : '<i class="bi bi-person-check"></i>';

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "user-action-btn text-danger";
            deleteButton.title = "Delete administrator";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = admin.id;
            deleteButton.innerHTML = '<i class="bi bi-trash"></i>';

            actionsCell.append(editButton, statusButton, deleteButton);
            row.appendChild(actionsCell);

            tableBody.appendChild(row);
        });

        document.getElementById("adminCount").textContent =
            `Showing ${filtered.length} of ${admins.length} administrators`;
    }

    async function loadAdmins() {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center py-5">
                    Loading administrators...
                </td>
            </tr>
        `;

        try {
            const result = await apiRequest("GET");
            admins = Array.isArray(result.admins) ? result.admins : [];
            renderAdmins();
        } catch (error) {
            showMessage(error.message, "danger");
            tableBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center py-5 text-danger";
            cell.textContent = "Unable to load administrators.";

            row.appendChild(cell);
            tableBody.appendChild(row);
        }
    }

    function openCreateModal() {
        editingAdminId = null;
        adminForm.reset();

        fields.id.value = "";
        fields.role.value = "staff";
        fields.status.value = "active";
        fields.password.required = true;
        fields.email.disabled = false;

        document.getElementById("adminModalTitle").textContent =
            "Add Administrator";

        document.getElementById("passwordHelp").textContent =
            "Required. Minimum 12 characters.";

        saveButton.textContent = "Create Administrator";

        hideMessage();
        modal.show();
    }

    function openEditModal(admin) {
        editingAdminId = admin.id;
        adminForm.reset();

        fields.id.value = admin.id;
        fields.name.value = admin.full_name || "";
        fields.email.value = admin.email || "";
        fields.password.value = "";
        fields.role.value = admin.role;
        fields.status.value = admin.status;

        fields.password.required = false;
        fields.email.disabled = false;

        document.getElementById("adminModalTitle").textContent =
            "Edit Administrator";

        document.getElementById("passwordHelp").textContent =
            "Leave blank to keep the current password. Enter at least 12 characters to reset it.";

        saveButton.textContent = "Save Changes";

        hideMessage();
        modal.show();
    }

    document.getElementById("addAdminBtn").addEventListener("click", openCreateModal);

    searchInput.addEventListener("input", renderAdmins);
    roleFilter.addEventListener("change", renderAdmins);

    adminForm.addEventListener("submit", async event => {
        event.preventDefault();
        hideMessage();

        const data = {
            full_name: fields.name.value.trim(),
            email: fields.email.value.trim(),
            role: fields.role.value,
            status: fields.status.value
        };

        if (fields.password.value) {
            data.password = fields.password.value;
        }

        if (!editingAdminId && !data.password) {
            showMessage("Enter a password for the new administrator.", "danger");
            return;
        }

        if (data.password && data.password.length < 12) {
            showMessage("Password must contain at least 12 characters.", "danger");
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        try {
            const method = editingAdminId ? "PATCH" : "POST";

            if (editingAdminId) {
                data.id = editingAdminId;
            }

            const result = await apiRequest(method, data);

            modal.hide();
            adminForm.reset();

            showMessage(result.message || "Administrator saved successfully.");
            await loadAdmins();

        } catch (error) {
            showMessage(error.message, "danger");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = editingAdminId
                ? "Save Changes"
                : "Create Administrator";
        }
    });

    tableBody.addEventListener("click", async event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const id = Number(button.dataset.id);
        const action = button.dataset.action;
        const admin = admins.find(item => Number(item.id) === id);

        if (!admin) return;

        if (action === "edit") {
            openEditModal(admin);
            return;
        }

        if (action === "toggle") {
            const newStatus = admin.status === "active"
                ? "inactive"
                : "active";

            const confirmed = window.confirm(
                `Are you sure you want to ${newStatus === "active" ? "activate" : "deactivate"} ${admin.full_name}?`
            );

            if (!confirmed) return;

            button.disabled = true;

            try {
                const result = await apiRequest("PATCH", {
                    id,
                    status: newStatus
                });

                showMessage(result.message);
                await loadAdmins();

            } catch (error) {
                showMessage(error.message, "danger");
                button.disabled = false;
            }

            return;
        }

        if (action === "delete") {
            const confirmed = window.confirm(
                `Permanently delete ${admin.full_name} (${admin.email})? This action cannot be undone.`
            );

            if (!confirmed) return;

            button.disabled = true;

            try {
                const result = await apiRequest("DELETE", { id });

                showMessage(result.message);
                await loadAdmins();

            } catch (error) {
                showMessage(error.message, "danger");
                button.disabled = false;
            }
        }
    });

    loadAdmins();
});
