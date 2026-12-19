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

const welcomeBox = document.getElementById("welcome");
const welcomeCard = welcomeBox.querySelector(".welcome-card");
const welcomeOk = document.getElementById("welcomeOk");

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


// Messages are written with textContent only, so nothing a guest types can run as code.
// With animate on, the cards arrive one under another.
function renderMessages(messages, animate) {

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

    messages.forEach(function (item, index) {

        const card = document.createElement("article");
        card.className = "card";

        // Each card waits a little longer than the one above it
        if (animate) {
            card.classList.add("enter");
            card.style.animationDelay = (0.35 + Math.min(index, 14) * 0.14) + "s";
        }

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

    // Where the confetti starts (measured while the button is still on screen)
    const buttonBox = unlockButton.getBoundingClientRect();
    const wasLocked = !gateForm.hidden;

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

        if (wasLocked && !isAutomatic) {

            // Fresh login: confetti, then the welcome note, then the messages
            renderMessages(result.messages, true);
            launchConfetti(
                buttonBox.left + buttonBox.width / 2,
                buttonBox.top + buttonBox.height / 2
            );
            showWelcome();

        } else {

            // Returning in the same tab, or pressing Refresh: straight to the messages
            messagesSection.hidden = false;
            renderMessages(result.messages, !wasLocked);
        }

    } catch (error) {

        console.log("Could not load messages:", error);
        showGate("Could not reach the guest book. Check the internet and try again.");

    } finally {

        unlockButton.disabled = false;
        refreshButton.disabled = false;
    }
}


// Welcome note: a sweet message for the couple, closed with OK
function showWelcome() {

    welcomeBox.hidden = false;

    // Let the confetti start first, then fade the note in
    setTimeout(function () {
        welcomeBox.classList.add("show");
        welcomeCard.focus();
    }, 700);
}

welcomeOk.addEventListener("click", function () {

    welcomeBox.classList.remove("show");

    setTimeout(function () {

        welcomeBox.hidden = true;

        // The messages appear now, one under another
        messagesSection.hidden = false;
        messagesSection.classList.add("reveal");
        window.scrollTo({ top: 0, behavior: "smooth" });

    }, 500);
});


// Same soft pieces as the invitation: a burst from the button, then more drifting down
function launchConfetti(originX, originY) {

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = document.createElement("canvas");
    canvas.className = "send-confetti";
    document.body.appendChild(canvas);

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);

    const colors = ["#C8A24E", "#E6CF98", "#E3A99A", "#F0B9A8", "#C9A69B", "#A8957A", "#8B6862"];
    const shapes = ["rect", "petal", "dot"];

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function makePiece(base) {
        return Object.assign(base, {
            color: colors[Math.floor(Math.random() * colors.length)],
            shape: shapes[Math.floor(Math.random() * shapes.length)],
            size: rand(4, 8),
            angle: rand(0, Math.PI * 2),
            spin: rand(-0.06, 0.06),
            flip: rand(0, Math.PI * 2),
            flipSpeed: rand(0.03, 0.08),
            swayPhase: rand(0, Math.PI * 2),
            swaySpeed: rand(0.8, 1.6),
            life: rand(3.6, 5.4),
            age: 0
        });
    }

    const small = width < 600;
    const pieces = [];

    // 1) a burst that scatters from the button
    for (let i = 0; i < (small ? 46 : 64); i++) {
        const direction = rand(0, Math.PI * 2);
        const speed = rand(1.8, 6.2);
        pieces.push(makePiece({
            x: originX + rand(-20, 20),
            y: originY + rand(-8, 8),
            vx: Math.cos(direction) * speed,
            vy: Math.sin(direction) * speed - 1.6,
            delay: 0
        }));
    }

    // 2) a few more drifting down from the top of the screen
    for (let i = 0; i < (small ? 34 : 50); i++) {
        pieces.push(makePiece({
            x: rand(0, width),
            y: rand(-60, -10),
            vx: rand(-0.3, 0.3),
            vy: rand(0.4, 1.0),
            delay: rand(0.1, 1.1)
        }));
    }

    let last = performance.now();

    function frame(now) {

        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const step = dt * 60; // 1 = one frame at 60fps

        ctx.clearRect(0, 0, width, height);

        let alive = 0;

        pieces.forEach(function (p) {

            if (p.delay > 0) {
                p.delay -= dt;
                alive++;
                return;
            }

            p.age += dt;

            if (p.age >= p.life || p.y > height + 30) return;
            alive++;

            // Air drag plus light gravity: the burst slows down, then floats gently
            const drag = Math.pow(0.975, step);
            p.vx *= drag;
            p.vy = (p.vy + 0.05 * step) * drag;

            p.x += (p.vx + Math.sin(p.age * p.swaySpeed * 2 + p.swayPhase) * 0.35) * step;
            p.y += p.vy * step;
            p.angle += p.spin * step;
            p.flip += p.flipSpeed * step;

            const fadeIn = Math.min(1, p.age / 0.2);
            const fadeOut = Math.min(1, (p.life - p.age) / 1.2);

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
            ctx.fillStyle = p.color;

            const turn = Math.max(0.2, Math.abs(Math.cos(p.flip)));

            if (p.shape === "rect") {
                ctx.scale(1, turn);
                ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
            } else if (p.shape === "petal") {
                ctx.scale(1, turn);
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size * 0.8, p.size * 0.4, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.28, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        });

        if (alive > 0) {
            requestAnimationFrame(frame);
        } else {
            canvas.remove();
        }
    }

    requestAnimationFrame(frame);

    // Safety: never leave the canvas on the page
    setTimeout(function () { canvas.remove(); }, 9000);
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
