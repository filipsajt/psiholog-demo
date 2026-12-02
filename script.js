const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Šljiva koja raste: procvetala u uvodu, rodna na kraju ---------- */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Vraća delove grana i cvetove/plodove sa trenutkom pojavljivanja t (0..1). Jedinica je visina krošnje.
function plan(kind) {
  const r = rng(kind === "blossom" ? 41 : 97);
  const pieces = [], tips = [], MAX = 8;
  (function grow(x, y, a, len, w, d, t) {
    const bend = (r() - 0.5) * 0.55, dur = 0.16 * Math.pow(0.9, d);
    let px = x, py = y;
    const N = 8, w2 = w * 0.68;
    for (let i = 1; i <= N; i++) {
      const k = i / N, aa = a + bend * k;
      const nx = px + (Math.cos(aa) * len) / N, ny = py + (Math.sin(aa) * len) / N;
      pieces.push({ x1: px, y1: py, x2: nx, y2: ny, w: w + (w2 - w) * k, t: t + dur * k });
      if (d >= 4 && r() < (kind === "blossom" ? 0.16 : 0.05))
        tips.push({ x: nx + (r() - 0.5) * 0.022, y: ny + (r() - 0.5) * 0.022, t: t + dur + r() * 0.12, s: 0.6 + r() * 0.6, rot: r() * 6, c: r() });
      px = nx; py = ny;
    }
    if (d === MAX) {
      if (r() < 0.75) tips.push({ x: px, y: py, t: t + dur + r() * 0.1, s: 0.6 + r() * 0.6, rot: r() * 6, c: r() });
      return;
    }
    const kids = d < 2 ? 3 : r() < 0.22 ? 3 : 2;
    const spread = d === 0 ? 1.35 : 0.92;
    for (let i = 0; i < kids; i++) {
      let na = a + bend + spread * (i / (kids - 1) - 0.5) + (r() - 0.5) * 0.35;
      na += (-Math.PI / 2 - na) * 0.13;
      grow(px, py, na, len * (0.72 + r() * 0.14), w2 * (0.72 + r() * 0.2), d + 1, t + dur * 0.92);
    }
  })(0, 0, -Math.PI / 2 - 0.06, 0.24, 0.046, 0, 0);
  const end = Math.max(...tips.map((p) => p.t));
  pieces.forEach((p) => (p.t /= end)); tips.forEach((p) => (p.t /= end));
  // uklopi u jedinični okvir: visina 1, širina najviše 1.15
  const xs = tips.map((p) => p.x), top = Math.min(...tips.map((p) => p.y));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const k = 1 / Math.max(-top, (x1 - x0) / 1.15), mid = ((x0 + x1) / 2) * k;
  pieces.forEach((p) => { p.x1 *= k; p.x2 *= k; p.y1 *= k; p.y2 *= k; p.w *= k; });
  tips.forEach((p) => { p.x *= k; p.y *= k; });
  pieces.sort((a, b) => a.t - b.t); tips.sort((a, b) => a.t - b.t);
  return { pieces, tips, mid };
}

function blossom(c, x, y, s, rot, tint) {
  c.fillStyle = tint < 0.6 ? "#fff6f0" : tint < 0.86 ? "#fde0d8" : "#f6c3bd";
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5, px = x + Math.cos(a) * s * 0.62, py = y + Math.sin(a) * s * 0.62;
    c.moveTo(px + s * 0.55, py); c.arc(px, py, s * 0.55, 0, 7);
  }
  c.fill();
  c.fillStyle = "#d9788a"; c.beginPath(); c.arc(x, y, s * 0.25, 0, 7); c.fill();
}
function fruit(c, x, y, s, rot, tint) {
  if (tint < 0.6) {
    c.fillStyle = tint < 0.3 ? "#7f8d52" : "#98a565";
    c.beginPath(); c.ellipse(x, y, s * 1.15, s * 0.46, rot, 0, 7); c.fill();
  } else {
    c.fillStyle = tint < 0.82 ? "#a86fa6" : "#c48bb0";
    c.beginPath(); c.ellipse(x, y + s, s * 0.95, s * 1.12, 0, 0, 7); c.fill();
    c.fillStyle = "rgba(240,226,246,.6)";
    c.beginPath(); c.ellipse(x - s * 0.3, y + s * 0.65, s * 0.24, s * 0.42, 0.4, 0, 7); c.fill();
  }
}

class Tree {
  constructor(canvas) {
    this.el = canvas; this.kind = canvas.dataset.tree; this.plan = plan(this.kind);
    this.done = calm; this.started = false; this.size();
    new ResizeObserver(() => this.size()).observe(canvas);
    new IntersectionObserver((e, o) => {
      if (e[0].isIntersecting) { o.disconnect(); this.start(); }
    }, { threshold: this.kind === "fruit" ? 0.3 : 0 }).observe(canvas);
  }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.el.width = w * dpr; this.el.height = h * dpr;
    this.c = this.el.getContext("2d"); this.c.setTransform(dpr, 0, 0, dpr, 0, 0); this.c.lineCap = "round";
    const narrow = w < 960;
    this.u = narrow ? Math.min(w * 0.72, h * (this.kind === "fruit" ? 0.26 : 0.36)) : Math.min(h * 0.72, w * 0.34);
    this.x = w * (narrow ? 0.54 : 0.79) - this.plan.mid * this.u; this.y = this.kind === "fruit" ? (narrow ? h - 250 : h * 0.88) : h * 0.915;
    this.el.style.transformOrigin = `${this.x}px ${this.y}px`; // povetarac njiše krošnju, koren miruje
    this.i = 0; this.j = 0; this.live = []; this.rooted = false;
    if (this.done) this.draw(2);
  }
  start() {
    if (this.started) return;
    this.started = true;
    if (this.done) return;
    const t0 = performance.now(), D = 3400;
    const tick = (now) => {
      const p = (now - t0) / D, e = p >= 1 ? 1 + (p - 1) : 1 - Math.pow(1 - p, 1.7);
      if (this.done) return;
      this.draw(e);
      if (p < 1.25) requestAnimationFrame(tick); else { this.done = true; this.draw(2); }
    };
    requestAnimationFrame(tick);
    // ako pregledač pauzira animacije, stablo se ipak iscrta do kraja
    setTimeout(() => { if (!this.done) { this.done = true; this.draw(2); } }, D * 1.5);
  }
  draw(t) {
    const { c, u, x, y, plan: { pieces, tips } } = this;
    if (!this.rooted && pieces[5].t <= t) {
      this.rooted = true;
      const w = pieces[0].w * u;
      c.fillStyle = this.kind === "fruit" ? "#1d0a1d" : "#3b1c3a";
      c.beginPath(); c.moveTo(x - w * 0.5, y - w * 1.5);
      c.quadraticCurveTo(x - w * 0.5, y + w * 0.2, x - w * 1.7, y + w * 0.6);
      c.lineTo(x + w * 1.7, y + w * 0.6);
      c.quadraticCurveTo(x + w * 0.5, y + w * 0.2, x + w * 0.5, y - w * 1.5); c.fill();
    }
    c.strokeStyle = this.kind === "fruit" ? "#1d0a1d" : "#3b1c3a";
    while (this.i < pieces.length && pieces[this.i].t <= t) {
      const p = pieces[this.i++];
      c.lineWidth = Math.max(p.w * u, 0.7);
      c.beginPath(); c.moveTo(x + p.x1 * u, y + p.y1 * u); c.lineTo(x + p.x2 * u, y + p.y2 * u); c.stroke();
    }
    while (this.j < tips.length && tips[this.j].t <= t) this.live.push(tips[this.j++]);
    const put = this.kind === "fruit" ? fruit : blossom;
    this.live = this.live.filter((p) => {
      const g = Math.min((t - p.t) / 0.12, 1);
      put(c, x + p.x * u, y + p.y * u, u * 0.0135 * p.s * (0.2 + 0.8 * g), p.rot, p.c);
      return g < 1;
    });
  }
}
const trees = [...document.querySelectorAll("canvas[data-tree]")].map((el) => new Tree(el));

/* ---------- Latice: otpadaju kad pokazivač prođe kroz krošnju ---------- */
(function petals() {
  const el = document.querySelector(".petals"), hero = document.querySelector(".hero"), tree = trees[0];
  if (calm || !el || !tree) return;
  const c = el.getContext("2d");
  let ps = [], running = false, last = 0, visible = true;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    el.width = el.clientWidth * dpr; el.height = el.clientHeight * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); new ResizeObserver(size).observe(el);
  new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(hero);
  const add = (x, y, vx) => {
    if (ps.length > 70) return;
    ps.push({ x, y, vx, vy: 0.25 + Math.random() * 0.4, r: 3 + Math.random() * 3, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.05, f: Math.random() * 6 });
    if (!running) { running = true; requestAnimationFrame(step); }
  };
  function step() {
    c.clearRect(0, 0, el.clientWidth, el.clientHeight);
    const floor = el.clientHeight * 0.95;
    ps = ps.filter((p) => p.y < floor && p.x > -20);
    for (const p of ps) {
      p.f += 0.02; p.vx *= 0.985; p.x += p.vx - 0.25 + Math.sin(p.f) * 0.45; p.y += p.vy; p.a += p.va;
      c.fillStyle = "#fff1ea"; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.62, p.a, 0, 7); c.fill();
    }
    if (ps.length) requestAnimationFrame(step); else { running = false; c.clearRect(0, 0, el.clientWidth, el.clientHeight); }
  }
  hero.addEventListener("pointermove", (e) => {
    const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, now = performance.now();
    const cx = tree.x, cy = tree.y - tree.u * 0.68;
    if (!tree.done || now - last < 60 || Math.hypot(x - cx, (y - cy) * 1.1) > tree.u * 0.5) return;
    last = now; add(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, Math.max(-3, Math.min(3, e.movementX * 0.12)));
  });
  setInterval(() => {
    if (tree.done && visible && !document.hidden && ps.length < 14)
      add(tree.x + (Math.random() - 0.5) * tree.u * 0.8, tree.y - tree.u * (0.5 + Math.random() * 0.4), 0);
  }, 750);
})();

/* ---------- Rečenice: uvek je otvorena tačno jedna ---------- */
const voices = [...document.querySelectorAll(".voice-list button")];
voices.forEach((b) => b.addEventListener("click", () => {
  voices.forEach((o) => {
    const on = o === b;
    o.setAttribute("aria-expanded", on);
    document.getElementById(o.getAttribute("aria-controls")).hidden = !on;
  });
}));

/* ---------- Vežba disanja: 5 × (4 udah, 2 zadržavanje, 6 izdah) = 60 s ---------- */
(function breathing() {
  const btn = document.getElementById("breath-btn"), plum = document.getElementById("plum");
  const phase = document.getElementById("breath-phase"), sec = document.getElementById("breath-sec");
  const dots = [...document.querySelectorAll(".breath-count li")];
  const PH = [["Udahnite", 4, 1.14], ["Zadržite", 2, 1.14], ["Izdahnite", 6, 0.82]];
  let timer = null;
  const rest = (text) => {
    clearInterval(timer); timer = null;
    phase.textContent = text; sec.textContent = ""; btn.textContent = "Počni vežbu";
    plum.classList.remove("on"); plum.style.transition = ""; plum.style.transform = "";
  };
  const run = () => {
    let round = 0, i = 0, left = 0;
    dots.forEach((d) => d.classList.remove("done"));
    btn.textContent = "Zaustavi vežbu"; plum.classList.add("on");
    const enter = () => {
      const [name, s, scale] = PH[i];
      left = s; phase.textContent = name;
      if (!calm) { plum.style.transition = `transform ${s}s cubic-bezier(.45,.05,.55,.95)`; plum.style.transform = `scale(${scale})`; }
    };
    enter(); sec.textContent = left;
    timer = setInterval(() => {
      if (--left === 0) {
        if (++i === PH.length) {
          i = 0; dots[round].classList.add("done");
          if (++round === dots.length) return rest("Kako ste sada?");
        }
        enter();
      }
      sec.textContent = left;
    }, 1000);
  };
  btn.addEventListener("click", () => (timer ? rest("Kad ste spremni") : run()));
})();

/* ---------- Kontakt: viber: i mailto: ne urade ništa ako nema aplikacije, zato uvek nudimo i kopiranje ---------- */
(function contact() {
  const note = document.querySelector(".contact-note");
  document.querySelectorAll("[data-app]").forEach((a) => a.addEventListener("click", () => {
    const { app, copy } = a.dataset;
    const text = document.createElement("span"), btn = document.createElement("button");
    text.append(`Ako se ${app === "Viber" ? "Viber" : "mejl"} nije otvorio, ${app === "Viber" ? "broj" : "adresa"} je `);
    const b = document.createElement("strong"); b.textContent = copy; text.append(b);
    btn.type = "button"; btn.textContent = app === "Viber" ? "Kopiraj broj" : "Kopiraj adresu";
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(copy); btn.textContent = "Kopirano"; }
      catch { getSelection().selectAllChildren(b); btn.textContent = "Označeno, kopirajte"; }
    });
    note.replaceChildren(text, btn);
    note.classList.remove("on"); void note.offsetWidth; note.classList.add("on");
  }));
})();

/* ---------- Pokret ---------- */
(function motion() {
  if (calm) return;
  document.documentElement.classList.add("motion");

  // naslovi izranjaju reč po reč
  document.querySelectorAll("h1, h2").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.replaceChildren(...words.flatMap((w, i) => {
      const o = document.createElement("span"), n = document.createElement("span");
      o.className = "w"; n.textContent = w; n.style.setProperty("--i", i); o.append(n);
      return i ? [" ", o] : [o];
    }));
  });
  // cene se pune od nule; čitač ekrana sve vreme ima pravi iznos
  const counters = new Map();
  document.querySelectorAll(".price-list dd").forEach((dd) => {
    const full = dd.textContent, m = full.match(/^([\d.]+)(.*)$/);
    if (!m) return;
    const end = +m[1].replace(/\./g, ""), real = document.createElement("span"), num = document.createElement("span");
    const show = (v) => (num.textContent = String(v).replace(/\B(?=(\d{3})+$)/g, ".") + m[2]);
    dd.style.minWidth = `${Math.ceil(dd.getBoundingClientRect().width)}px`;
    real.className = "sr"; real.textContent = full; num.setAttribute("aria-hidden", "true");
    dd.replaceChildren(real, num); show(0);
    counters.set(dd.parentElement, () => {
      const t0 = performance.now(), D = 1700;
      const tick = (now) => {
        const p = Math.min(Math.max((now - t0) / D, 0), 1);
        show(p === 1 ? end : Math.round((end * (1 - Math.pow(1 - p, 4))) / 10) * 10);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      setTimeout(() => show(end), D + 300);
    });
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); counters.get(e.target)?.(); }
  }), { threshold: 0.35, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("h1, h2, .steps li, .price-list div").forEach((el) => io.observe(el));

  // brda i sunce se razilaze dok se skroluje
  const hills = document.querySelectorAll(".hero-sky path"), sun = document.querySelector(".sun");
  const text = document.querySelector(".hero-text"), hero = document.querySelector(".hero");
  let queued = false;
  const drift = () => {
    queued = false;
    const y = Math.min(scrollY, hero.offsetHeight);
    hills.forEach((p, i) => (p.style.transform = `translateY(${y * [0.11, 0.06, 0.02][i]}px)`));
    sun.style.setProperty("--y", `${y * 0.24}px`);
    text.style.transform = `translateY(${y * 0.12}px)`;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(drift); } }, { passive: true });
  drift();
})();
