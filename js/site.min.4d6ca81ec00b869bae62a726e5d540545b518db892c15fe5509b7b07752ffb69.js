// Theme button: auto (follow the OS) -> light -> dark -> auto. The choice is kept in this browser only.
(function () {
  var btn = document.getElementById("theme-toggle");
  if (!btn) return;
  var root = document.documentElement;
  function current() { return root.dataset.theme || "auto"; }
  function show() { btn.title = "Colour theme: " + current() + " (click to change)"; }
  btn.addEventListener("click", function () {
    var next = { auto: "light", light: "dark", dark: "auto" }[current()];
    if (next === "auto") delete root.dataset.theme; else root.dataset.theme = next;
    try { if (next === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", next); } catch (e) {}
    show();
  });
  show();
})();

// Blog tag filter: chips at the top of the blog list; #tag=name in the address selects one.
(function () {
  var list = document.getElementById("posts");
  var chips = document.querySelectorAll(".chip");
  if (!list || !chips.length) return;
  function select(tag) {
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.dataset.tag === tag)); });
    list.querySelectorAll(".post-item").forEach(function (li) {
      li.hidden = tag !== "" && li.dataset.tags.split(" ").indexOf(tag) < 0;
    });
  }
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      select(c.dataset.tag);
      history.replaceState(null, "", c.dataset.tag ? "#tag=" + encodeURIComponent(c.dataset.tag) : location.pathname);
    });
  });
  var m = location.hash.match(/^#tag=(.+)$/);
  if (m) select(decodeURIComponent(m[1]));
})();

// Header badge and the large star of the home page, on one timeline:
//   badge:     circle -> soft 10-point "stamp" star -> turns 36° counter-clockwise -> circle -> pause
//   home star: softer 12-point star -> full star -> turns 30° counter-clockwise -> softer star -> pause
// Each turn is exactly one point, so the shapes line up again. Off when the reader prefers reduced motion.
(function () {
  if (!window.requestAnimationFrame) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var NS = "http://www.w3.org/2000/svg";
  function swapForPath(el) {            // keep class/transform, draw with a path from now on
    if (!el) return null;
    if (el.tagName.toLowerCase() === "path") return el;
    var p = document.createElementNS(NS, "path");
    if (el.getAttribute("class")) p.setAttribute("class", el.getAttribute("class"));
    el.parentNode.replaceChild(p, el);
    return p;
  }
  var badge = swapForPath(document.getElementById("mono-shape"));
  var heroStar = document.querySelector(".hero-art .s1");
  if (!badge && !heroStar) return;

  var MORPH = 1100, TURN = 1300, HOLD = 700;               // ms; HOLD = time spent at rest
  var CYCLE = MORPH + TURN + MORPH + HOLD;
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // a wavy star: n points, radius between r*(1-2*amp) and r, centred at (c, c), turned by rot (radians)
  function wave(n, c, r, amp, rot, steps) {
    var d = "";
    for (var i = 0; i < steps; i++) {
      var a = i / steps * 2 * Math.PI;
      var rr = r * (1 - amp + amp * Math.cos(n * a));
      d += (i ? "L" : "M") + (c + rr * Math.sin(a + rot)).toFixed(2) + " " + (c - rr * Math.cos(a + rot)).toFixed(2);
    }
    return d + "Z";
  }
  // badge (100×100 box): circle of radius 47.5 at m = 0, star 45–50 at m = 1
  function badgeShape(m, rot) { return wave(10, 50, 47.5 + 2.5 * m, (2.5 / 50) * m, rot, 180); }
  // home star (200×200 box, as drawn in the page): never a circle, amplitude 0.022 (soft) ... 0.05 (full)
  var HERO_SOFT = 0.022, HERO_FULL = 0.05;
  function heroShape(m, rot) { return wave(12, 100, 100, HERO_SOFT + (HERO_FULL - HERO_SOFT) * m, rot, 240); }

  var t0 = null;
  function frame(now) {
    if (t0 === null) t0 = now;
    var t = (now - t0) % CYCLE, m = 0, f = 0;               // m: 0 rest shape, 1 full star; f: turn 0..1
    if (t < MORPH) m = ease(t / MORPH);
    else if (t < MORPH + TURN) { m = 1; f = ease((t - MORPH) / TURN); }
    else if (t < 2 * MORPH + TURN) { m = 1 - ease((t - MORPH - TURN) / MORPH); f = 1; }
    if (badge) badge.setAttribute("d", badgeShape(m, -f * Math.PI / 5));          // 36°, counter-clockwise
    if (heroStar) heroStar.setAttribute("d", heroShape(m, -f * Math.PI / 6));     // 30°, counter-clockwise
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// Videos marked data-inview-play play while at least half of them is on screen and pause when
// scrolled away. A video the reader paused by hand stays paused until it leaves the screen again.
// No autoplay for readers who prefer reduced motion.
(function () {
  var vids = document.querySelectorAll("video[data-inview-play]");
  if (!vids.length || !("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting && e.intersectionRatio >= 0.5) {
        if (!v.dataset.userPaused) { v.dataset.autoPlaying = "1"; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      } else {
        delete v.dataset.userPaused;            // leaving the screen resets a manual pause
        if (!v.paused) { v.dataset.autoPausing = "1"; v.pause(); }
      }
    });
  }, { threshold: [0, 0.5] });
  vids.forEach(function (v) {
    v.addEventListener("pause", function () {
      if (v.dataset.autoPausing) delete v.dataset.autoPausing; else v.dataset.userPaused = "1";
    });
    v.addEventListener("play", function () { delete v.dataset.userPaused; });
    io.observe(v);
  });
})();
