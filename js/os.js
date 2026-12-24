const $ = (id) => document.getElementById(id);
const phone = matchMedia("(max-width: 860px)");
const desk = $("desk");
const wins = Object.fromEntries([...document.querySelectorAll(".win")].map((w) => [w.dataset.app, w]));
let lang = localStorage.getItem("maz_lang") === "en" ? "en" : "vi";
let zTop = 10;
const t = (key) => translations[lang][key];

/* Language */
function setLang(next) {
  lang = next;
  localStorage.setItem("maz_lang", lang);
  document.documentElement.lang = lang;
  $("langToggle").textContent = lang.toUpperCase();
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nLabel)));
  renderTasks();
}

/* Windows: a composed trio on start, everything else centred with a slight cascade */
const trio = { about: [0, 0, 640, 424], downloads: [660, 26, 530, 398], terminal: [586, 440, 480, 166] };
const sizes = { skills: [860, 520], projects: [820, 460], journey: [820, 510], story: [700, 580], contact: [640, 560] };
let cascade = 0;
function place(app) {
  const W = innerWidth, H = innerHeight - 50;
  let x, y, w, h;
  if (trio[app]) {
    [x, y, w, h] = trio[app];
    x += Math.max(128, 118 + (W - 118 - 1190) / 2);
    y += Math.max(14, (H - 606) / 2);
  } else {
    [w, h] = sizes[app];
    x = 118 + (W - 118 - w) / 2 + (cascade % 4) * 26;
    y = (H - h) / 2 + (cascade++ % 4) * 22;
  }
  w = Math.min(w, W - 20);
  h = Math.min(h, H - 20);
  x = Math.max(10, Math.min(x, W - w - 10));
  y = Math.max(10, Math.min(y, H - h - 10));
  Object.assign(wins[app].style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
}
function focusWin(app) {
  Object.values(wins).forEach((w) => w.classList.toggle("on", w === wins[app]));
  if (app) wins[app].style.zIndex = ++zTop;
  renderTasks();
}
function openApp(app, takeFocus = true) {
  const w = wins[app];
  if (!w) return;
  if (!w.dataset.open) place(app);
  w.dataset.open = "1";
  w.hidden = false;
  focusWin(app);
  if (takeFocus) (app === "terminal" && !phone.matches ? $("termIn") : w).focus({ preventScroll: true });
}
function hideApp(app, close) {
  const w = wins[app];
  w.hidden = true;
  if (close) {
    delete w.dataset.open;
    delete w.dataset.max;
  }
  const next = Object.values(wins).filter((x) => !x.hidden).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
  focusWin(next?.dataset.app);
  if (location.hash === "#" + app) history.replaceState(null, "", location.pathname);
}
function maximize(app) {
  const w = wins[app], s = w.style;
  if (w.dataset.max) {
    [s.left, s.top, s.width, s.height] = w.dataset.max.split(",");
    delete w.dataset.max;
  } else {
    w.dataset.max = [s.left, s.top, s.width, s.height].join();
    Object.assign(s, { left: "0", top: "0", width: "100%", height: innerHeight - 50 + "px" });
  }
}
function renderTasks() {
  $("tasks").replaceChildren(
    ...Object.entries(wins).filter(([, w]) => w.dataset.open).map(([app, w]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = w.classList.contains("on") ? "on" : "";
      b.append(w.querySelector("header > i, header > img").cloneNode(), t("nav." + app));
      b.onclick = () => (w.classList.contains("on") ? hideApp(app) : openApp(app));
      return b;
    })
  );
}
for (const [app, w] of Object.entries(wins)) {
  const bar = w.querySelector("header");
  w.addEventListener("pointerdown", () => w.classList.contains("on") || focusWin(app));
  bar.addEventListener("click", (e) => {
    const act = e.target.closest("button")?.dataset.act;
    if (act === "max") maximize(app);
    else if (act) hideApp(app, act === "close");
  });
  bar.addEventListener("dblclick", (e) => e.target.closest("button") || maximize(app));
  bar.addEventListener("pointerdown", (e) => {
    if (phone.matches || w.dataset.max || e.button || e.target.closest("button")) return;
    const dx = e.clientX - w.offsetLeft, dy = e.clientY - w.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = (m) => {
      w.style.left = Math.max(80 - w.offsetWidth, Math.min(m.clientX - dx, innerWidth - 80)) + "px";
      w.style.top = Math.max(0, Math.min(m.clientY - dy, innerHeight - 90)) + "px";
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("lostpointercapture", () => bar.removeEventListener("pointermove", move), { once: true });
  });
}
document.addEventListener("click", (e) => {
  const app = e.target.closest('a[href^="#"]')?.hash.slice(1);
  if (!app || !wins[app]) return;
  e.preventDefault();
  history.replaceState(null, "", "#" + app);
  openApp(app);
});
addEventListener("hashchange", () => openApp(location.hash.slice(1)));
addEventListener("keydown", (e) => {
  const on = document.querySelector(".win.on");
  if (e.key === "Escape" && on) hideApp(on.dataset.app, true);
});

/* Project files */
const tabs = [...document.querySelectorAll('[role="tab"]')];
tabs.forEach((tab) => tab.addEventListener("click", () => tabs.forEach((x) => {
  x.setAttribute("aria-selected", x === tab);
  $(x.getAttribute("aria-controls")).hidden = x !== tab;
})));

/* Terminal */
function printLine(text, cmd) {
  const line = document.createElement("div");
  if (cmd) line.innerHTML = "<b>maz:~$</b> ";
  line.append(text);
  $("termOut").append(line);
  $("term").parentElement.scrollTop = 1e6;
}
$("termForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const cmd = $("termIn").value.trim().toLowerCase();
  $("termIn").value = "";
  if (!cmd) return;
  if (cmd === "clear") return $("termOut").replaceChildren();
  printLine(cmd, true);
  if (cmd === "help") printLine(t("term.help"));
  else if (cmd !== "terminal" && Object.hasOwn(wins, cmd)) {
    printLine(t("term.open") + " " + t("nav." + cmd));
    openApp(cmd);
  } else printLine(t("term.none"));
});
$("term").addEventListener("click", () => getSelection().isCollapsed && $("termIn").focus());

/* Discord ID */
$("copyDiscord").addEventListener("click", async (e) => {
  const id = e.currentTarget.dataset.copy;
  let text = t("contact.copied");
  try { await navigator.clipboard.writeText(id); } catch { text = "Discord ID: " + id; }
  $("toast").textContent = text;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2400);
});

/* Typed role line */
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let phrase = 0, count = 0, back = false;
(function type() {
  const text = rolePhrases[lang][phrase % rolePhrases[lang].length];
  if (still) return void ($("roleText").textContent = text);
  count = Math.min(text.length, Math.max(0, count + (back ? -1 : 1)));
  $("roleText").textContent = text.slice(0, count);
  let wait = back ? 26 : 55;
  if (!back && count === text.length) { back = true; wait = 2400; }
  else if (back && !count) { back = false; phrase++; wait = 300; }
  setTimeout(type, wait);
})();

/* Wallpaper: mountain ridges in haze at dusk */
function paint() {
  const c = $("wallpaper"), g = c.getContext("2d");
  const W = (c.width = innerWidth * Math.min(devicePixelRatio, 2)), H = (c.height = innerHeight * Math.min(devicePixelRatio, 2));
  const sky = g.createLinearGradient(0, 0, 0, H * 0.72);
  [[0, "#20253a"], [0.45, "#4c4b6b"], [0.78, "#94798b"], [1, "#d3a692"]].forEach(([p, col]) => sky.addColorStop(p, col));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const rand = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return rand(i) * (1 - u) + rand(i + 1) * u; };
  const near = [22, 24, 36], far = [168, 137, 147], N = 7;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1), base = H * (0.42 + 0.46 * k), amp = H * (0.17 + 0.1 * k);
    const mix = (haze) => `rgb(${near.map((v, j) => Math.round(v + (far[j] - v) * haze))})`;
    const fill = g.createLinearGradient(0, base - amp, 0, base + H * 0.2);
    fill.addColorStop(0, mix((1 - k) ** 1.25 * 0.86));
    fill.addColorStop(1, mix(Math.min(1, (1 - k) ** 1.1 * 1.0 + 0.05)));
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) {
      let y = 0, f = 2.1 + i * 0.35, a = 1;
      for (let o = 0; o < 7; o++, f *= 2.03, a *= 0.47) y += (noise((x / H) * f + i * 41.7 + o * 9) - 0.5) * a;
      g.lineTo(x, base - y * amp);
    }
    g.lineTo(W, H);
    g.fill();
  }
}
let timer;
addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(() => {
    paint();
    Object.keys(wins).forEach((app) => {
      if (!wins[app].dataset.open) return;
      delete wins[app].dataset.max;
      place(app);
    });
  }, 120); });

const tick = () => ($("clock").textContent = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }));
tick();
setInterval(tick, 10000);
$("langToggle").addEventListener("click", () => setLang(lang === "vi" ? "en" : "vi"));
paint();
setLang(lang);
printLine("about", true);
printLine("BrSE, FPT University Đà Nẵng");
printLine(t("term.hello"));
if (!phone.matches) ["terminal", "downloads", "about"].forEach((app) => openApp(app, false));
if (wins[location.hash.slice(1)]) openApp(location.hash.slice(1), false);
