import { songs } from "./songs.js";
import pack from "./content.enc.js";
import { fx } from "./scene.js";

const $ = (id) => document.getElementById(id);
const line = $("line"), next = $("next");
const lock = $("lock"), lockForm = $("lock-form"), dob = $("dob"), openBtn = $("open"), lockErr = $("lock-err");
const start = $("start"), songBox = $("songs"), now = $("now"), go = $("go");
const frames = $("frames"), box = $("lightbox"), boxImg = box.querySelector("img"), boxCap = box.querySelector("p");

let content = null;   // her story, filled in after she unlocks with her birthday

// ---------- Music: 70% volume, repeats, and never stays stopped ----------
// The first song in songs.js is the default. Browsers only allow sound after a tap,
// so it starts with her first touch on the lock screen.
const audio = $("bgm");
audio.loop = true;
audio.volume = 1;
let current = songs[0];
let musicOn = false;
audio.src = current.file;

const play = () => { audio.volume = 1; return audio.play().catch(() => {}); };
const resume = () => { if (musicOn && audio.paused) play(); };
function startMusic() { if (!musicOn) { musicOn = true; play(); } }

audio.play().then(() => { musicOn = true; }).catch(() => {});   // works on some browsers, others wait for a tap
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => { startMusic(); resume(); }, { passive: true });
audio.addEventListener("pause", () => { if (!document.hidden) resume(); });
audio.addEventListener("ended", () => { audio.currentTime = 0; resume(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) resume(); });

// ---------- Birthday lock ----------
// Her birthday (8 digits, DDMMYYYY) is the key that opens the locked story.
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function unlock(digits) {
  const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(digits), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: b64(pack.salt), iterations: pack.iter, hash: "SHA-256" },
    keyMaterial, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(pack.iv) }, key, b64(pack.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

// Shows 15/08/2001 while she types
dob.addEventListener("input", () => {
  const d = dob.value.replace(/\D/g, "").slice(0, 8);
  dob.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
});

function lockError(text) {
  lockErr.textContent = text;
  lockForm.classList.remove("shake");
  void lockForm.offsetWidth;
  lockForm.classList.add("shake");
}

lockForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  startMusic();
  const digits = dob.value.replace(/\D/g, "");
  if (digits.length !== 8) return lockError("Please type 8 digits: day, month, year");
  if (!window.crypto || !crypto.subtle) return lockError("Please open this link with https");
  openBtn.disabled = true;
  openBtn.textContent = "Opening...";
  lockErr.textContent = "";
  try {
    content = await unlock(digits);
  } catch {
    openBtn.disabled = false;
    openBtn.textContent = "Open";
    dob.select();
    return lockError("That doesn't look right. Try again 💗");
  }
  lock.classList.add("gone");
  setTimeout(() => lock.remove(), 1000);
  start.hidden = false;
  start.classList.add("gone");
  requestAnimationFrame(() => requestAnimationFrame(() => start.classList.remove("gone")));
});

// ---------- Song screen: a default song is already playing ----------
const buttons = [];
function mark(song) {
  current = song;
  now.textContent = "Now playing: " + song.title;
  buttons.forEach(([b, s]) => b.classList.toggle("sel", s === song));
}
for (const song of songs) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "song";
  const note = Object.assign(document.createElement("span"), { className: "note", textContent: "♪" });
  const label = document.createElement("span");
  label.append(song.title, Object.assign(document.createElement("small"), { textContent: song.artist || "" }));
  b.append(note, label);
  b.addEventListener("click", () => {
    musicOn = true;
    if (current !== song) { audio.src = song.file; mark(song); }
    play();
  });
  songBox.append(b);
  buttons.push([b, song]);
}
mark(current);

go.addEventListener("click", () => {
  start.classList.add("gone");
  setTimeout(() => start.remove(), 1000);
  show(0);
});

// ---------- Hanging photos: tap one to see it big ----------
let framesBuilt = false;
function buildFrames() {
  if (framesBuilt || !content.photos.length) return;
  framesBuilt = true;
  content.photos.slice(0, 2).forEach((ph, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "frame " + (i ? "right" : "left");
    b.setAttribute("aria-label", ph.caption || "Open photo");
    const swing = Object.assign(document.createElement("span"), { className: "swing" });
    const string = Object.assign(document.createElement("span"), { className: "string" });
    const pic = Object.assign(document.createElement("span"), { className: "pic" });
    const img = new Image();
    img.src = ph.file;
    img.alt = ph.caption || "";
    pic.append(img);
    swing.append(string, pic);
    b.append(swing);
    b.addEventListener("click", () => openBox(ph));
    frames.append(b);
  });
}
function openBox(ph) {
  boxImg.src = ph.file;
  boxImg.alt = ph.caption || "";
  boxCap.textContent = ph.caption || "";
  box.hidden = false;
  requestAnimationFrame(() => box.classList.add("open"));
}
function closeBox() {
  box.classList.remove("open");
  setTimeout(() => { box.hidden = true; }, 300);
}
box.addEventListener("click", closeBox);
addEventListener("keydown", (e) => { if (e.key === "Escape") closeBox(); });

// ---------- Small pop-up pictures (the "memorable places" screen) ----------
const peek = document.createElement("div");
peek.id = "peek";
peek.hidden = true;
document.body.append(peek);
function showPeek(list) {
  peek.replaceChildren(Object.assign(document.createElement("p"), { textContent: "Tap a picture 💗" }));
  const grid = Object.assign(document.createElement("div"), { className: "grid" });
  list.forEach((ph, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "thumb";
    b.setAttribute("aria-label", ph.caption || "Open picture");
    b.style.setProperty("--r", [-5, 4, 3, -4][i % 4] + "deg");
    b.style.animationDelay = 0.25 + i * 0.22 + "s";
    const img = new Image();
    img.src = ph.file;
    img.alt = ph.caption || "";
    b.append(img);
    b.addEventListener("click", () => openBox(ph));
    grid.append(b);
  });
  peek.append(grid);
  peek.hidden = false;
}
function hidePeek() { peek.hidden = true; peek.replaceChildren(); }

// ---------- The last page: one last message, then she can close it ----------
let replyDone = false;
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });

function openReply() {
  const r = content.reply;
  const ov = make("div", "overlay gone");
  ov.id = "reply";
  const card = make("div", "card");
  const ok = make("button", "", r.close); ok.type = "button";
  card.append(make("h1", "", r.title), make("p", "tamil", r.tamil), make("p", "", r.text), ok);
  ov.append(card);
  document.body.append(ov);
  requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.remove("gone")));
  ok.addEventListener("click", () => {
    ov.classList.add("gone");
    setTimeout(() => ov.remove(), 900);
    replyDone = true;
    next.textContent = "Replay";
    next.style.visibility = "visible";
  });
}

// ---------- Story ----------
let index = 0;
let token = 0;

// Typing effect. Letters not typed yet stay invisible but keep their place, so the text never jumps.
function type(text, my, done) {
  const letters = Array.from(text);
  let count = 0;
  const shown = document.createTextNode("");
  const rest = Object.assign(document.createElement("span"), { className: "rest" });
  line.replaceChildren(shown, rest);
  const tick = () => {
    if (my !== token) return;
    count++;
    shown.data = letters.slice(0, count).join("");
    rest.textContent = letters.slice(count).join("");
    if (count < letters.length) setTimeout(tick, 52);
    else done();
  };
  tick();
}

function show(i) {
  const story = content.story;
  index = i;
  const step = story[i];
  const my = ++token;
  if (i >= content.photosFromStep) buildFrames();
  next.style.visibility = "hidden";
  hidePeek();
  fx.theme(step.theme || "love");
  step.form ? fx.form(step.form) : fx.clearForm();
  if (step.finale) fx.finale();
  if (step.popup) showPeek(step.popup);
  type(step.text, my, () => {
    const last = i === story.length - 1;
    next.textContent = last ? (replyDone ? "Replay" : "One last thing 💌") : "Next";
    next.style.visibility = "visible";
  });
}

next.addEventListener("click", () => {
  const last = index === content.story.length - 1;
  if (last && !replyDone) return openReply();
  show(last ? 0 : index + 1);
});
next.style.visibility = "hidden";
