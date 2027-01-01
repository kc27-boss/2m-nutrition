document.addEventListener("DOMContentLoaded", function () {

    "use strict";

    const API_URL = "/api/admin-payment-attempts";

    const container = document.getElementById("attemptsContainer");
    const message = document.getElementById("paymentMessage");
    const refreshButton = document.getElementById("refreshAttempts");
    const pendingCount = document.getElementById("pendingCount");
    const pendingAmount = document.getElementById("pendingAmount");

    let currentAttempts = [];

    function money(value) {
        return "UGX " + Number(value || 0).toLocaleString("en-US", {
            maximumFractionDigits: 2
        });
    }

    function addText(parent, tag, className, value) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        element.textContent = value == null ? "" : String(value);
        parent.appendChild(element);

        return element;
    }

    function showMessage(text, type = "danger") {
        message.replaceChildren();

        const alert = document.createElement("div");
        alert.className = "alert alert-" + type;
        alert.textContent = text;

        message.appendChild(alert);
    }

    async function readResponse(response) {
        const text = await response.text();

        try {
            return text ? JSON.parse(text) : {};
        } catch (error) {
            throw new Error("The server returned an invalid response.");
        }
    }

    async function checkAdminRole() {
        const response = await fetch("/api/verify", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        const result = await readResponse(response);

        if (!response.ok || !result.success || !result.admin) {
            window.location.replace("/admin/");
            return false;
        }

        const role = String(result.admin.role || "").toLowerCase();

        if (!["super_admin", "manager"].includes(role)) {
            container.replaceChildren();

            showMessage(
                "Access denied. Only Super Admins and Managers can access payment verification.",
                "danger"
            );

            if (refreshButton) {
                refreshButton.disabled = true;
            }

            return false;
        }

        return true;
    }

    function createAttemptCard(attempt) {

        const card = document.createElement("div");
        card.className = "card mb-4 shadow-sm";

        const header = document.createElement("div");
        header.className = "card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2";

        addText(header, "strong", "", attempt.payment_reference);

        const status = document.createElement("span");
        status.className = "badge bg-warning text-dark";
        status.textContent = "Pending verification";

        header.appendChild(status);
        card.appendChild(header);

        const body = document.createElement("div");
        body.className = "card-body";

        const customerTitle = addText(body, "h5", "mb-3", "Customer details");

        const customerGrid = document.createElement("div");
        customerGrid.className = "row g-3 mb-4";

        const customerFields = [
            ["Customer", `${attempt.first_name || ""} ${attempt.last_name || ""}`.trim()],
            ["Phone", attempt.phone],
            ["Email", attempt.email || "Not provided"],
            ["Address", attempt.address || "Not provided"],
            ["City", attempt.city || "Not provided"],
            ["Country", attempt.country || "Uganda"],
            ["Created", attempt.created_at || "Not available"],
            ["Payment expiry", attempt.expires_at || "Not available"]
        ];

        customerFields.forEach(([label, value]) => {
            const column = document.createElement("div");
            column.className = "col-md-6 col-lg-3";

            addText(column, "small", "text-muted d-block", label);
            addText(column, "strong", "", value || "Not provided");

            customerGrid.appendChild(column);
        });

        body.appendChild(customerGrid);

        addText(body, "h6", "mb-2", "Items in customer's basket");

        const tableWrapper = document.createElement("div");
        tableWrapper.className = "table-responsive mb-3";

        const table = document.createElement("table");
        table.className = "table table-bordered table-sm align-middle";

        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");

        ["Product", "Quantity", "Unit price", "Subtotal"].forEach(label => {
            addText(headerRow, "th", "", label);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        (Array.isArray(attempt.items) ? attempt.items : []).forEach(item => {
            const row = document.createElement("tr");

            addText(row, "td", "", item.name || ("Product #" + item.id));
            addText(row, "td", "", item.quantity);
            addText(row, "td", "", money(item.unitPrice));
            addText(row, "td", "", money(item.subtotal));

            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        tableWrapper.appendChild(table);
        body.appendChild(tableWrapper);

        const totalBox = document.createElement("div");
        totalBox.className = "alert alert-light border";

        addText(totalBox, "div", "text-muted", "Amount customer must pay");
        addText(totalBox, "h4", "text-success mb-0", money(attempt.total));

        body.appendChild(totalBox);

        if (attempt.order_notes) {
            addText(body, "h6", "mt-3", "Customer order notes");
            addText(body, "p", "text-muted", attempt.order_notes);
        }

        addText(body, "h6", "mt-4 mb-2", "Verify actual MTN merchant payment");

        const form = document.createElement("form");
        form.className = "payment-verification-form";

        const row = document.createElement("div");
        row.className = "row g-3";

        const referenceColumn = document.createElement("div");
        referenceColumn.className = "col-md-5";

        const referenceLabel = addText(
            referenceColumn,
            "label",
            "form-label",
            "MTN transaction reference"
        );

        const referenceInput = document.createElement("input");
        referenceInput.type = "text";
        referenceInput.className = "form-control";
        referenceInput.maxLength = 150;
        referenceInput.required = true;
        referenceInput.placeholder = "Enter reference from merchant record";

        referenceColumn.appendChild(referenceInput);
        row.appendChild(referenceColumn);

        const amountColumn = document.createElement("div");
        amountColumn.className = "col-md-3";

        addText(amountColumn, "label", "form-label", "Amount actually received (UGX)");

        const amountInput = document.createElement("input");
        amountInput.type = "number";
        amountInput.className = "form-control";
        amountInput.min = "0";
        amountInput.step = "0.01";
        amountInput.required = true;
        amountInput.value = Number(attempt.total).toFixed(2);

        amountColumn.appendChild(amountInput);
        row.appendChild(amountColumn);

        const noteColumn = document.createElement("div");
        noteColumn.className = "col-md-4";

        addText(noteColumn, "label", "form-label", "Verification note (optional)");

        const noteInput = document.createElement("input");
        noteInput.type = "text";
        noteInput.className = "form-control";
        noteInput.maxLength = 1000;
        noteInput.placeholder = "Optional note";

        noteColumn.appendChild(noteInput);
        row.appendChild(noteColumn);

        form.appendChild(row);

        const buttons = document.createElement("div");
        buttons.className = "d-flex flex-wrap gap-2 mt-3";

        const verifyButton = document.createElement("button");
        verifyButton.type = "submit";
        verifyButton.className = "btn btn-success";
        verifyButton.innerHTML = '<i class="bi bi-check-circle"></i> Verify payment and create order';

        const rejectButton = document.createElement("button");
        rejectButton.type = "button";
        rejectButton.className = "btn btn-outline-danger";
        rejectButton.innerHTML = '<i class="bi bi-x-circle"></i> Reject payment attempt';

        buttons.appendChild(verifyButton);
        buttons.appendChild(rejectButton);
        form.appendChild(buttons);

        form.addEventListener("submit", async function (event) {
            event.preventDefault();

            const transactionReference = referenceInput.value.trim();
            const confirmedAmount = amountInput.value;

            if (!transactionReference) {
                showMessage("Enter the MTN transaction reference from the merchant record.");
                return;
            }

            if (
                confirmedAmount === "" ||
                !Number.isFinite(Number(confirmedAmount)) ||
                Number(confirmedAmount) <= 0
            ) {
                showMessage("Enter the actual amount received.");
                return;
            }

            const confirmed = window.confirm(
                "Have you independently confirmed this transaction in the MTN merchant record, including the exact amount received?\n\nOnly continue if the payment is genuinely present."
            );

            if (!confirmed) return;

            await submitDecision({
                paymentReference: attempt.payment_reference,
                action: "verify",
                transactionReference,
                confirmedAmount: Number(confirmedAmount),
                verificationNote: noteInput.value.trim()
            }, verifyButton, rejectButton);
        });

        rejectButton.addEventListener("click", async function () {

            const confirmed = window.confirm(
                "Reject payment attempt " + attempt.payment_reference + "?\n\nNo order will be created."
            );

            if (!confirmed) return;

            await submitDecision({
                paymentReference: attempt.payment_reference,
                action: "reject",
                verificationNote: noteInput.value.trim()
            }, verifyButton, rejectButton);
        });

        card.appendChild(body);
        body.appendChild(form);

        return card;
    }

    async function submitDecision(data, verifyButton, rejectButton) {

        verifyButton.disabled = true;
        rejectButton.disabled = true;

        try {
            const response = await fetch(API_URL, {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await readResponse(response);

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to process payment verification.");
            }

            if (data.action === "verify") {
                showMessage(
                    "Payment verified successfully. Order " +
                    (result.order?.orderNumber || "") +
                    " has been created and inventory updated.",
                    "success"
                );
            } else {
                showMessage(
                    "Payment attempt rejected. No order was created and inventory was not deducted.",
                    "warning"
                );
            }

            await loadAttempts();

        } catch (error) {
            showMessage(error.message || "Payment verification failed.");

            verifyButton.disabled = false;
            rejectButton.disabled = false;
        }
    }

    function renderAttempts(attempts) {

        container.replaceChildren();

        currentAttempts = attempts;

        pendingCount.textContent = attempts.length;

        const total = attempts.reduce(
            (sum, attempt) => sum + Number(attempt.total || 0),
            0
        );

        pendingAmount.textContent = money(total);

        if (!attempts.length) {
            const empty = document.createElement("div");
            empty.className = "alert alert-success";
            empty.textContent = "There are no pending Mobile Money payment attempts.";
            container.appendChild(empty);
            return;
        }

        attempts.forEach(attempt => {
            container.appendChild(createAttemptCard(attempt));
        });
    }

    async function loadAttempts() {

        refreshButton.disabled = true;
        refreshButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Refreshing';

        try {
            const response = await fetch(API_URL, {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
                headers: {
                    "Accept": "application/json"
                }
            });

            const result = await readResponse(response);

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load payment attempts.");
            }

            renderAttempts(Array.isArray(result.attempts) ? result.attempts : []);

        } catch (error) {
            showMessage(error.message || "Unable to load pending payments.");

            container.replaceChildren();

            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "btn btn-outline-success";
            retry.textContent = "Try again";
            retry.addEventListener("click", loadAttempts);

            container.appendChild(retry);

        } finally {
            refreshButton.disabled = false;
            refreshButton.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Refresh';
        }
    }

    refreshButton.addEventListener("click", loadAttempts);

    checkAdminRole().then(allowed => {
        if (allowed) {
            loadAttempts();
        }
    }).catch(error => {
        console.error("Payment verification access error:", error);
        showMessage("Unable to confirm administrator access. Please sign in again.");
    });

});