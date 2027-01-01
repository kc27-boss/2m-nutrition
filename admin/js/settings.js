const SETTINGS_FIELDS = {
    general: ["storeName", "storeTagline", "storeDescription", "storeLogo"],
    contact: [
        "contactPhone", "contactEmail", "businessAddress",
        "businessCity", "businessCountry", "whatsappNumber",
        "facebookUrl", "instagramUrl", "tiktokUrl"
    ],
    store: [
        "storeCurrency", "minimumOrder", "freeDeliveryThreshold",
        "deliveryFee", "deliveryInformation"
    ],
    preferences: [
        "announcementText", "announcementEnabled",
        "storeEnabled", "registrationEnabled"
    ]
};

const notice = document.getElementById("settingsNotice");

function showNotice(message, type = "success") {
    if (!notice) return;

    notice.style.display = "block";
    notice.textContent = message;
    notice.style.background = type === "success" ? "#eaf5ee" : "#fff4df";
    notice.style.color = type === "success" ? "#198754" : "#805b16";
    notice.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// Tab navigation
document.querySelectorAll(".settings-tab").forEach(button => {
    button.addEventListener("click", () => {
        const target = button.dataset.tab;

        document.querySelectorAll(".settings-tab").forEach(tab => {
            tab.classList.toggle("active", tab === button);
        });

        document.querySelectorAll(".settings-panel").forEach(panel => {
            panel.classList.toggle("active", panel.id === target);
        });
    });
});

// Load settings
async function loadSettings() {
    try {
        const response = await fetch("/api/settings", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load settings.");
        }

        for (const fields of Object.values(SETTINGS_FIELDS)) {
            for (const field of fields) {
                const element = document.getElementById(field);
                if (!element) continue;

                const value = result.settings[field];

                if (value === null || value === undefined) continue;

                if (element.type === "checkbox") {
                    element.checked = String(value) === "1";
                } else {
                    element.value = value;
                }
            }
        }

        showNotice("Website settings loaded successfully.");
    } catch (error) {
        console.error("Settings loading error:", error);
        showNotice(error.message || "Unable to load settings.", "error");
    }
}

// Save each section independently
document.querySelectorAll("[data-settings-form]").forEach(form => {
    form.addEventListener("submit", async event => {
        event.preventDefault();

        const section = form.dataset.settingsForm;
        const fields = SETTINGS_FIELDS[section];

        if (!fields) {
            showNotice("Unknown settings section.", "error");
            return;
        }

        const button = form.querySelector('[type="submit"]');
        const originalText = button ? button.innerHTML : "";
        const settings = {};

        fields.forEach(field => {
            const element = document.getElementById(field);
            if (!element) return;

            settings[field] = element.type === "checkbox"
                ? element.checked
                : element.value.trim();
        });

        try {
            if (button) {
                button.disabled = true;
                button.textContent = "Saving...";
            }

            const response = await fetch("/api/settings", {
                method: "PUT",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ settings })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to save settings.");
            }

            showNotice(result.message || "Settings saved successfully.");
        } catch (error) {
            console.error("Settings saving error:", error);
            showNotice(error.message || "Unable to save settings.", "error");
        } finally {
            if (button) {
                button.disabled = false;
                button.innerHTML = originalText;
            }
        }
    });
});

loadSettings();
