// Entrance: tap anywhere -> door video -> invitation

const entryScreen = document.getElementById("entryScreen");
const entryVideo = document.getElementById("entryVideo");
const invitationScreen = document.getElementById("invitationScreen");
const heroVideo = document.getElementById("heroVideo");
const scrollDown = document.getElementById("scrollDown");

// The door video stays silent so it never covers the song
entryVideo.muted = true;

let entryStarted = false;
let invitationRevealed = false;

function beginEntrance() {

    if (entryStarted) return;
    entryStarted = true;

    entryScreen.classList.add("started");

    // The wedding music starts with the very first tap
    startWeddingMusic();

    // Show the video only once its first frame is on screen (no black flash)
    entryVideo.addEventListener("playing", function () {
        entryScreen.classList.add("video-on");
    }, { once: true });

    const playAttempt = entryVideo.play();

    if (playAttempt !== undefined) {
        playAttempt.catch(function (error) {
            console.log("Entrance video could not play:", error);
            revealInvitation();
        });
    }
}

function revealInvitation() {

    if (invitationRevealed) return;
    invitationRevealed = true;

    invitationScreen.style.display = "flex";
    document.body.classList.remove("entry-active");
    window.scrollTo(0, 0);

    // Cross-fade: invitation fades in while the entrance fades out
    requestAnimationFrame(function () {
        invitationScreen.classList.add("show");
        entryScreen.classList.add("leaving");

        // Background video of the first part
        const heroPlay = heroVideo.play();
        if (heroPlay !== undefined) {
            heroPlay.catch(function () {});
        }

        updateMusicButton();
    });

    setTimeout(function () {
        entryScreen.style.display = "none";
    }, 1000);
}

entryScreen.addEventListener("click", beginEntrance);

entryScreen.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        beginEntrance();
    }
});

// "Scroll Down" cue -> Quran verse section
scrollDown.addEventListener("click", function (event) {
    event.preventDefault();
    document.getElementById("verse").scrollIntoView({ behavior: "smooth" });
});

// Video finished (or the file is missing / broken): open the invitation
entryVideo.addEventListener("ended", revealInvitation);

entryVideo.addEventListener("error", function () {
    console.log("Entrance video failed to load (check assets/entervideo.mp4)");
    if (entryStarted) revealInvitation();
});



// Countdown: 2 January 2027, 3:00 PM Cairo time (UTC+2), the same for every visitor

const WEDDING_TIME = new Date("2027-01-02T15:00:00+02:00").getTime();

const cdDays = document.getElementById("cdDays");
const cdHours = document.getElementById("cdHours");
const cdMinutes = document.getElementById("cdMinutes");
const cdSeconds = document.getElementById("cdSeconds");

function twoDigits(value) {
    return String(value).padStart(2, "0");
}

function updateCountdown() {

    const remaining = Math.max(0, WEDDING_TIME - Date.now());

    const totalSeconds = Math.floor(remaining / 1000);

    cdDays.textContent = twoDigits(Math.floor(totalSeconds / 86400));
    cdHours.textContent = twoDigits(Math.floor((totalSeconds % 86400) / 3600));
    cdMinutes.textContent = twoDigits(Math.floor((totalSeconds % 3600) / 60));
    cdSeconds.textContent = twoDigits(totalSeconds % 60);

    if (remaining === 0) {
        clearInterval(countdownTimer);
    }
}

const countdownTimer = setInterval(updateCountdown, 1000);
updateCountdown();



// Guest book: send the guest's message to the couple's Google Sheet

const gbForm = document.getElementById("gbForm");
const gbSend = document.getElementById("gbSend");
const gbStatus = document.getElementById("gbStatus");

function showGbStatus(english, arabic, isError) {

    const en = document.createElement("div");
    en.textContent = english;

    const ar = document.createElement("div");
    ar.textContent = arabic;
    ar.lang = "ar";
    ar.dir = "rtl";

    gbStatus.replaceChildren(en, ar);
    gbStatus.classList.toggle("error", isError);
}

function guestbookIsConnected() {
    return typeof GUESTBOOK_URL === "string" &&
        GUESTBOOK_URL.indexOf("https://") === 0;
}

gbForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (!guestbookIsConnected()) {
        console.log("Guest book is not connected yet: set GUESTBOOK_URL in config.js");
        showGbStatus(
            "The guest book is not connected yet.",
            "دفتر الزوار غير متصل بعد.",
            true
        );
        return;
    }

    const payload = {
        action: "add",
        name: gbForm.elements["name"].value,
        message: gbForm.elements["message"].value,
        website: gbForm.elements["website"].value
    };

    gbSend.disabled = true;
    gbSend.textContent = "SENDING...";
    gbStatus.textContent = "";

    const controller = new AbortController();
    const timeout = setTimeout(function () { controller.abort(); }, 25000);

    try {

        // Plain-text body keeps this a "simple" request (no CORS preflight)
        const response = await fetch(GUESTBOOK_URL, {
            method: "POST",
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        const result = await response.json();

        if (!result.ok) {
            throw new Error(result.error || "not_saved");
        }

        gbForm.reset();
        showGbStatus(
            "Thank you! Your message has been sent with love.",
            "شكرًا لك! وصلت رسالتك بكل حب.",
            false
        );

        launchSendConfetti();

    } catch (error) {

        // The text stays in the form so the guest can simply try again
        console.log("Guest book message failed:", error);
        showGbStatus(
            "Sorry, your message could not be sent. Please try again.",
            "عذرًا، لم يتم إرسال رسالتك. حاول مرة أخرى.",
            true
        );

    } finally {

        clearTimeout(timeout);
        gbSend.disabled = false;
        gbSend.textContent = "SEND WITH LOVE";
    }
});



// After a message is sent: small pieces scatter and drift down slowly

function launchSendConfetti() {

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

    const rect = gbSend.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    // Same soft golds, roses and browns as the rest of the invitation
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

    // 1) a burst that scatters from the send button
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



// Calm reveal: each detail fades in and rises slightly as it scrolls into view

const revealTargets = [
    ".hero-label", ".hero .rule", ".couple", ".hero-invite", ".hero-forever",
    ".hero-day", ".hero-date", ".hero-time", ".hero-venue", ".hero-chapter", ".scroll-down",
    ".verse-note", ".verse-bismillah", ".verse-text", ".verse-ref", ".verse-listen",
    ".cd-label", ".cd-title", ".cd-item", ".cd-date", ".cd-time",
    ".venue-label", ".venue-name", ".venue-city", ".venue-photo", ".venue-button",
    ".gb-label", ".gb-title", ".gb-line", ".gb-card",
    ".ft-names", ".ft-line", ".ft-created", ".ft-brand", ".ft-social li", ".ft-phone"
];

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !prefersReducedMotion) {

    const revealObserver = new IntersectionObserver(function (entries) {

        let order = 0;

        entries.forEach(function (entry) {

            if (!entry.isIntersecting) return;

            const item = entry.target;
            revealObserver.unobserve(item);

            // Items that appear together arrive one after another
            const delay = Math.min(order, 8) * 110;
            order++;

            item.style.transitionDelay = delay + "ms";
            item.classList.add("in-view");

            // Once shown, hand the element back to its normal styles
            setTimeout(function () {
                item.classList.remove("reveal", "in-view");
                item.style.transitionDelay = "";
            }, delay + 1400);
        });

    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    document.querySelectorAll(revealTargets.join(",")).forEach(function (item) {
        item.classList.add("reveal");
        revealObserver.observe(item);
    });
}



// Wedding music and Quran recitation: only one of them can play at any time

const weddingMusic = document.getElementById("weddingMusic");
const musicButton = document.getElementById("musicButton");
const musicIcon = document.getElementById("musicIcon");
const musicText = document.getElementById("musicText");

const quranAudio = document.getElementById("quranAudio");
const verseCard = document.getElementById("verseCard");
const verseHint = document.getElementById("verseHint");
const verseHintAr = document.getElementById("verseHintAr");


// Start the wedding music (called by the first tap on the entrance screen)
function startWeddingMusic() {

    weddingMusic.volume = 0.35;

    const attempt = weddingMusic.play();

    if (attempt !== undefined) {
        attempt.catch(function (error) {
            console.log("Automatic playback blocked:", error);
            updateMusicButton();
        });
    }
}

// The button always shows what the audio is really doing
function updateMusicButton() {

    if (!weddingMusic.paused) {
        musicButton.classList.add("playing");
        musicText.textContent = "PLAYING";
    } else {
        musicButton.classList.remove("playing");
        musicText.textContent = "PLAY MUSIC";
    }
}

function updateQuranCard() {

    const playing = !quranAudio.paused;

    verseCard.classList.toggle("playing", playing);
    verseCard.setAttribute("aria-pressed", String(playing));

    verseHint.textContent = playing ? "TAP TO STOP" : "TAP THE VERSE TO LISTEN";
    verseHintAr.textContent = playing ? "اضغط للإيقاف" : "اضغط على الآية للاستماع";
}

// Whenever one starts, the other stops (covers every way of starting them)
weddingMusic.addEventListener("play", function () {
    if (!quranAudio.paused) quranAudio.pause();
    updateMusicButton();
});

weddingMusic.addEventListener("pause", updateMusicButton);

quranAudio.addEventListener("play", function () {
    if (!weddingMusic.paused) weddingMusic.pause();
    updateQuranCard();
});

quranAudio.addEventListener("pause", updateQuranCard);
quranAudio.addEventListener("ended", updateQuranCard);

// Play / Pause button
musicButton.addEventListener("click", async function () {

    if (!weddingMusic.paused) {
        weddingMusic.pause();
        return;
    }

    try {
        await weddingMusic.play();
    } catch (error) {
        console.log("Music playback failed:", error);
    }
});

// If the recitation cannot start (file missing, no connection), bring the song back
let resumeSongIfQuranFails = false;

function recoverFromQuranError() {

    console.log("Quran audio could not play");

    quranAudio.pause();

    if (resumeSongIfQuranFails) {
        resumeSongIfQuranFails = false;
        startWeddingMusic();
    }
}

// A missing file raises the error on the <source>, which does not bubble up
quranAudio.querySelector("source").addEventListener("error", recoverFromQuranError);
quranAudio.addEventListener("error", recoverFromQuranError);

// Once the recitation is really playing there is nothing to recover
quranAudio.addEventListener("playing", function () {
    resumeSongIfQuranFails = false;
});

// Tap the verse: the song stops and the recitation plays (tap again to stop it)
function toggleQuran() {

    if (!quranAudio.paused) {
        resumeSongIfQuranFails = false;
        quranAudio.pause();
        return;
    }

    resumeSongIfQuranFails = !weddingMusic.paused;

    const attempt = quranAudio.play();

    if (attempt !== undefined) {
        attempt.catch(function (error) {
            if (error.name !== "AbortError") {
                recoverFromQuranError();
            }
        });
    }
}

verseCard.addEventListener("click", toggleQuran);

verseCard.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleQuran();
    }
});
