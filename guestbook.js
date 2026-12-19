// Private guest book page: the couple unlock it with a password and read every message.

const gateForm = document.getElementById("gateForm");
const passwordInput = document.getElementById("password");
const unlockButton = document.getElementById("unlockButton");
const gateNotice = document.getElementById("gateNotice");

const messagesSection = document.getElementById("messagesSection");
const countText = document.getElementById("count");
const listBox = document.getElementById("list");
const refreshButton = document.getElementById("refreshButton");
const backupButton = document.getElementById("backupButton");

const PASSWORD_KEY = "guestbookPassword";

let loadedMessages = [];


function isConnected() {
    return typeof GUESTBOOK_URL === "string" &&
        GUESTBOOK_URL.indexOf("https://") === 0;
}


// Ask the Google script for the messages (the password is checked there)
async function fetchMessages(password) {

    const response = await fetch(GUESTBOOK_URL, {
        method: "POST",
        body: JSON.stringify({ action: "list", password: password })
    });

    return response.json();
}


function formatTime(isoString) {

    const date = new Date(isoString);

    if (isNaN(date.getTime())) {
        return isoString;
    }

    return date.toLocaleString("en-GB", {
        timeZone: "Africa/Cairo",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).toUpperCase();
}


// Messages are written with textContent only, so nothing a guest types can run as code
function renderMessages(messages) {

    loadedMessages = messages;

    countText.textContent = messages.length === 1
        ? "1 MESSAGE"
        : messages.length + " MESSAGES";

    listBox.replaceChildren();

    if (messages.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty";
        empty.textContent = "No messages yet. They will appear here.";
        listBox.appendChild(empty);
        return;
    }

    messages.forEach(function (item) {

        const card = document.createElement("article");
        card.className = "card";

        const head = document.createElement("div");
        head.className = "card-head";

        // Round badge with the first letter of the guest's name
        const avatar = document.createElement("div");
        avatar.className = "card-avatar";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = (Array.from(String(item.name).trim())[0] || "?").toUpperCase();

        const who = document.createElement("div");
        who.className = "card-who";

        const name = document.createElement("h2");
        name.className = "card-name";
        name.dir = "auto";
        name.textContent = item.name;

        const time = document.createElement("p");
        time.className = "card-time";
        time.textContent = formatTime(item.time);

        const text = document.createElement("p");
        text.className = "card-message";
        text.dir = "auto";
        text.textContent = item.message;

        who.append(name, time);
        head.append(avatar, who);
        card.append(head, text);
        listBox.appendChild(card);
    });
}


function showGate(message) {
    gateForm.hidden = false;
    messagesSection.hidden = true;
    gateNotice.textContent = message || "";
}


async function unlock(password, isAutomatic) {

    if (!isConnected()) {
        showGate("The guest book is not connected yet (see config.js).");
        return;
    }

    unlockButton.disabled = true;
    refreshButton.disabled = true;
    gateNotice.textContent = "";

    try {

        const result = await fetchMessages(password);

        if (!result.ok) {

            sessionStorage.removeItem(PASSWORD_KEY);

            if (result.error === "wrong_password") {
                showGate(isAutomatic ? "" : "Wrong password. كلمة السر غير صحيحة.");
            } else if (result.error === "password_not_set") {
                showGate("Set ADMIN_PASSWORD inside the Google script first.");
            } else {
                showGate("Something went wrong. Please try again.");
            }
            return;
        }

        // Remember the password for this tab only, so a refresh does not ask again
        sessionStorage.setItem(PASSWORD_KEY, password);

        gateForm.hidden = true;
        messagesSection.hidden = false;
        renderMessages(result.messages);

    } catch (error) {

        console.log("Could not load messages:", error);
        showGate("Could not reach the guest book. Check the internet and try again.");

    } finally {

        unlockButton.disabled = false;
        refreshButton.disabled = false;
    }
}


gateForm.addEventListener("submit", function (event) {
    event.preventDefault();
    unlock(passwordInput.value, false);
});

refreshButton.addEventListener("click", function () {
    unlock(sessionStorage.getItem(PASSWORD_KEY) || "", true);
});


// Backup: a CSV file that opens in Excel / Google Sheets (Arabic text included)
function csvCell(value) {

    let text = String(value);

    // Stop spreadsheet programs from running a cell that starts like a formula
    if (/^[=+\-@\t\r]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

backupButton.addEventListener("click", function () {

    const rows = [["Time", "Name", "Message"]].concat(
        loadedMessages.map(function (item) {
            return [item.time, item.name, item.message];
        })
    );

    const csv = rows.map(function (row) {
        return row.map(csvCell).join(",");
    }).join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");

    link.href = URL.createObjectURL(blob);
    link.download = "guest-book-backup.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
});


// Returning within the same tab session: open straight away
const savedPassword = sessionStorage.getItem(PASSWORD_KEY);

if (savedPassword) {
    unlock(savedPassword, true);
}
