// Motion layer (2026-12-14), the script half of assets/fx.css.
// It finds what to animate by the classes the pages already use, so a page needs only the <link> and this
// <script>. Nothing here changes a word or a layout: with this file missing, or Reduce motion on (html.rm),
// every element simply sits in its finished state.
(() => {
  const root = document.documentElement;
  const reduce = () => root.classList.contains("rm"); // the site-wide Reduce motion switch (assets/motion.js)
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  if (!("IntersectionObserver" in window)) return;

  const start = () => {
    // fx.css may still be on its way (the homepage loads it without blocking the first paint); hiding
    // anything before its rules exist would show nothing, so wait for the marker it sets
    if (!getComputedStyle(root).getPropertyValue("--fx-ready").trim()) { setTimeout(start, 120); return; }
    if (start.done) return; start.done = true;

    const vh = () => innerHeight || root.clientHeight;
    const onScreen = el => { const r = el.getBoundingClientRect(); return r.top < vh() && r.bottom > 0 && r.width > 0; };

    // run cb(el) once, when `amount` of el is on screen
    const when = (els, amount, cb) => {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target); cb(e.target);
      }), { threshold: amount });
      els.forEach(el => io.observe(el));
    };

    // ---- generic reveals: a class goes on, the element animates in, then the classes come back off so the
    // element's own hover styles are untouched. Anything already on screen at load is left alone.
    const reveal = (sel, cls) => {
      const els = $$(sel).filter(el => !onScreen(el));
      els.forEach(el => el.classList.add(cls));
      let batch = [], t = 0;
      const flush = () => {
        t = 0;
        batch.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        batch.forEach((el, i) => {
          const d = Math.min(i, 7) * .07;
          el.style.setProperty("--fd", d + "s");
          el.classList.add("fx-in");
          setTimeout(() => { el.classList.remove(cls, "fx-in"); el.style.removeProperty("--fd"); }, (d + 1.6) * 1000);
        });
        batch = [];
      };
      // elements that arrive in the same moment (a row of cards) are staggered left to right
      when(els, .12, el => { batch.push(el); if (!t) t = requestAnimationFrame(flush); });
    };

    // ---- line icons draw themselves: each stroke gets its own length
    const draw = (sel, amount = .6) => {
      const svgs = $$(sel).filter(svg => {
        let i = 0;
        $$("path, rect, circle, line, polyline, polygon, ellipse", svg).forEach(p => {
          let len = 0; try { len = p.getTotalLength(); } catch {}
          if (!(len > 1)) return; // dots stay as they are
          p.classList.add("fx-stroke");
          p.style.setProperty("--len", Math.ceil(len) + "px");
          p.style.setProperty("--i", i++);
        });
        return i > 0;
      });
      svgs.forEach(svg => svg.classList.add("fx-draw"));
      when(svgs, amount, svg => svg.classList.add("fx-in"));
    };

    // ---- a soft light that follows the cursor across a group of cards
    const spot = (groupSel, cardSel, dark) => {
      if (!fine) return;
      $$(groupSel).forEach(group => {
        const cards = $$(cardSel, group);
        if (!cards.length) return;
        group.classList.add("fx-spot"); if (dark) group.classList.add("on-dark");
        cards.forEach(c => c.classList.add("fx-spot-card"));
        let raf = 0, mx = 0, my = 0;
        const paint = () => {
          raf = 0;
          cards.forEach(c => {
            const r = c.getBoundingClientRect();
            c.style.setProperty("--sx", Math.round(mx - r.left) + "px");
            c.style.setProperty("--sy", Math.round(my - r.top) + "px");
          });
        };
        group.addEventListener("pointermove", e => {
          if (reduce()) return;
          mx = e.clientX; my = e.clientY;
          if (!raf) raf = requestAnimationFrame(paint);
          group.classList.add("is-lit");
        }, { passive: true });
        group.addEventListener("pointerleave", () => group.classList.remove("is-lit"));
      });
    };

    // ---- number the children of a list, so CSS can stagger them
    const number = (sel, prop = "--i") => $$(sel).forEach(parent => [...parent.children].forEach((c, i) => c.style.setProperty(prop, i)));

    // ---- split one line into words. Screen readers get the sentence whole, from a visually hidden copy;
    // the word-by-word copy that sighted visitors watch is hidden from them.
    const words = sel => {
      const els = $$(sel).filter(el => !onScreen(el) && !el.children.length);
      els.forEach(el => {
        const text = el.textContent;
        const whole = document.createElement("span"); whole.className = "fx-sr"; whole.textContent = text;
        const show = document.createElement("span"); show.setAttribute("aria-hidden", "true");
        text.split(/(\s+)/).forEach((part, i) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { show.append(" "); return; }
          const s = document.createElement("span"); s.className = "fx-w";
          s.style.setProperty("--i", i / 2); s.textContent = part; show.append(s);
        });
        el.textContent = ""; el.append(whole, show);
        el.classList.add("fx-words");
      });
      when(els, .7, el => el.classList.add("fx-in"));
    };

    // ---- the system map: lines draw from the tools into the hub and out to the results, then small
    // pulses keep travelling along them
    const sysmap = () => {
      const fig = document.querySelector(".sysmap");
      if (!fig) return;
      const build = svg => {
        if (svg.dataset.fx) return;
        const lines = $$(".sm-line", svg);
        let probe = 0; try { probe = lines[0].getTotalLength(); } catch {}
        if (!probe) return; // this version of the drawing is not on screen at this width; try again on resize
        svg.dataset.fx = "1";
        let nin = 0, nout = 0;
        const comets = [];
        lines.forEach(l => {
          const len = l.getTotalLength(), out = l.classList.contains("out"), i = out ? nout++ : nin++;
          l.classList.add("fx-line");
          l.style.setProperty("--len", Math.ceil(len) + "px");
          l.style.setProperty("--i", i);
          if (len < 70) return;
          const c = l.cloneNode(false);
          c.removeAttribute("style");
          c.setAttribute("class", "sm-comet" + (out ? " out" : ""));
          c.style.setProperty("--len", Math.ceil(len) + "px");
          c.style.setProperty("--dur", (out ? 4.6 : 4.2) + "s");
          // inputs fire in a loose shuffle, results answer a beat later
          c.style.setProperty("--delay", (out ? 3.4 + ((i * 3) % 5) * .55 : 2.2 + ((i * 5) % 6) * .5).toFixed(2) + "s");
          comets.push(c);
        });
        lines[lines.length - 1].after(...comets);
        const tag = (nodes, cls, i) => nodes.forEach(n => { if (!n) return; n.classList.add("fx-sm", cls); if (i != null) n.style.setProperty("--i", i); });
        $$("rect.sm-in", svg).forEach((r, i) => tag([r, r.nextElementSibling], "fx-sm-in", i));
        $$("rect.sm-out", svg).forEach((r, i) => tag([r, r.nextElementSibling], "fx-sm-out", i));
        const hub = svg.querySelector("rect.sm-hub");
        if (hub) {
          const ring = hub.cloneNode(false); ring.setAttribute("class", "sm-ring"); hub.before(ring);
          tag([hub, svg.querySelector("image"), svg.querySelector(".sm-hubt"), svg.querySelector(".sm-hubs")], "fx-sm-hub");
        }
        tag($$(".sm-lab", svg), "fx-sm-lab");
      };
      const all = () => $$("svg", fig).forEach(build);
      all(); addEventListener("resize", all);
      if (onScreen(fig) && fig.getBoundingClientRect().top < vh() * .5) fig.classList.add("fx-in");
      else when([fig], .3, el => el.classList.add("fx-in"));
    };

    // ================= what gets which effect =================

    // homepage
    sysmap();
    const stats = document.querySelector(".proof .row");
    if (stats && !onScreen(stats)) {
      number(".proof .row");
      stats.classList.add("fx-stats");
      when([stats], .35, el => el.classList.add("fx-in"));
      draw(".proof .stat-ic svg", .8);
    }
    draw(".kind-ic svg, .wins.flow svg.win-ic, .custom-note > svg");
    number(".kinds ul"); number(".packs"); number(".build-list");
    // each icon in the nine-kinds grid waits for its own card to arrive
    $$(".kinds li").forEach((li, i) => { const s = li.querySelector(".kind-ic svg"); if (s) s.style.setProperty("--fd", (.3 + i * .06).toFixed(2) + "s"); });
    $$(".areas-grid .win ul, .packs .inc").forEach(ul => [...ul.children].forEach((li, i) => li.style.setProperty(ul.classList.contains("inc") ? "--j" : "--i", i)));
    $$(".packs .pack").forEach((p, i) => $$(".inc li", p).forEach(li => li.style.setProperty("--i", i)));
    words(".quote-home .q-lead, .says .quote .q-lead");
    const ck = $$(".ck-frame").filter(el => !onScreen(el));
    ck.forEach(el => el.classList.add("fx-ck"));
    when(ck, .35, el => el.classList.add("fx-in"));
    spot(".kinds ul", "li");
    spot(".packs", ".pack");
    spot(".promise-grid", ".win");
    spot(".who-grid", ".who-card");
    spot(".build-list", "a", true);

    // Who I am
    reveal(".fx-sub .story h2, .fx-sub .story .prose > p, .fx-sub .coach-q, .fx-sub .says h2, .fx-sub .says .quote, .fx-sub .recs-h, .fx-sub .rec, .fx-sub .recs-note, .fx-sub .honors h2, .fx-sub .honor-grid li, .fx-sub .built-link, .fx-sub .rules h2, .fx-sub .rules li, .fx-sub .rules .not, .fx-sub .closing .wrap > *", "fx-rise");
    reveal(".fx-sub .grad-photo, .fx-sub .photo-pair figure, .fx-sub .bb-photo", "fx-photo");
    draw(".fx-sub .rules li > svg", .9);
    spot(".fx-sub .honor-grid", "li");
    spot(".fx-sub .recs-grid", ".rec");

    // What I've built, Services
    reveal(".fx-sub .case, .fx-sub .group-head, .fx-sub .svc, .fx-sub .fine .wrap > *", "fx-rise");
    spot(".fx-sub .cases .wrap", ".case");
    spot(".fx-sub .svc-grid", ".svc");

    root.classList.add("fx-on");
  };

  const go = () => { if (!reduce()) start(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  // the Reduce motion switch: off means everything lands at rest; back on, the effects return
  document.addEventListener("cw-motion", e => {
    if (e.detail.reduce) root.classList.remove("fx-on");
    else if (start.done) root.classList.add("fx-on"); else start();
    // films the switch paused pick up again if they are still on screen (the page's own script only restarts them on scroll)
    if (!e.detail.reduce) document.querySelectorAll("video.cw-film").forEach(v => {
      const r = v.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && v.paused) { if (v.preload === "none") v.preload = "auto"; v.play().catch(() => {}); }
    });
  });
})();
