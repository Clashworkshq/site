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

    // ---- typing (2026-12-15). The words never leave the page: each text node is cut into a typed half and
    // a still-to-come half that is only transparent, and the cut moves. No letter shifts, screen readers and
    // search engines read the whole line, and when a line is done its original text node goes back.
    const typer = el => {
      const parts = []; let total = 0, caret = null;
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found = [];
      for (let n; (n = tw.nextNode());) if (n.nodeValue.trim()) found.push(n);
      found.forEach(node => {
        const text = node.nodeValue, wrap = document.createElement("span"), on = document.createElement("span"), off = document.createElement("span");
        wrap.className = "fx-ty"; on.className = "fx-ty-on"; off.className = "fx-ty-off";
        const onT = document.createTextNode(""), offT = document.createTextNode(text);
        on.append(onT); off.append(offT); wrap.append(on, off); node.replaceWith(wrap);
        parts.push({ node, wrap, on, onT, offT, text, at: total, n: 0 }); total += text.length;
      });
      return {
        total, text: parts.map(p => p.text).join(""),
        // where every character sits, measured once before anything is typed; o is the box the cursors live in
        measure(o) {
          const r = document.createRange(), pos = []; let last = null;
          parts.forEach(p => { for (let i = 0; i < p.text.length; i++) {
            r.setStart(p.offT, i); r.setEnd(p.offT, i + 1);
            const b = r.getBoundingClientRect();
            if (b.height) last = { x: b.left - o.left, y: b.top - o.top, h: b.height, w: b.width };
            pos.push(last && { x: last.x, y: last.y, h: last.h });
          } });
          pos.push(last && { x: last.x + last.w, y: last.y, h: last.h });
          const first = pos.find(Boolean);
          return first ? pos.map(p => p || first) : [];
        },
        // k characters typed; the caret, when asked for, sits at the cut
        show(k, withCaret, blink) {
          let active = parts[parts.length - 1];
          parts.forEach(p => {
            const n = Math.max(0, Math.min(p.text.length, k - p.at));
            if (n !== p.n) { p.n = n; p.onT.nodeValue = p.text.slice(0, n); p.offT.nodeValue = p.text.slice(n); }
          });
          for (const p of parts) if (k <= p.at + p.text.length) { active = p; break; }
          const c = withCaret && active ? active.on : null;
          if (caret !== c) { if (caret) caret.classList.remove("fx-caret", "fx-blink"); caret = c; if (c) c.classList.add("fx-caret"); }
          if (caret) caret.classList.toggle("fx-blink", !!blink);
        },
        end() { parts.forEach(p => { if (p.wrap.isConnected) p.wrap.replaceWith(p.node); }); }
      };
    };

    // ---- one line that types itself behind a caret, at a person's uneven pace
    const typewriter = sel => {
      const els = $$(sel).filter(el => !onScreen(el));
      els.forEach(el => el.classList.add("fx-ty-wait"));
      when(els, 1, el => {
        el.classList.remove("fx-ty-wait");
        if (reduce()) return;
        const t = typer(el); let k = 0;
        t.show(0, true, true);
        const step = () => {
          if (reduce()) { t.end(); return; }
          t.show(++k, true, false);
          if (k >= t.total) { t.show(k, true, true); setTimeout(t.end, 1700); return; }
          setTimeout(step, 34 + Math.random() * 46 + (t.text[k - 1] === " " ? 60 : 0));
        };
        setTimeout(step, 700);
      });
    };

    // ---- ClashBot's console answer decodes into place when a pick changes it. console.js keeps writing
    // the real line (screen readers hear it change once); the flickering copy is hidden from them.
    const decode = () => {
      const real = document.getElementById("readout");
      if (!real || !window.MutationObserver) return;
      const show = document.createElement("p");
      show.className = "fx-readout"; show.setAttribute("aria-hidden", "true"); show.textContent = real.textContent;
      real.after(show); real.classList.add("fx-live");
      const LOW = "abcdefghijklmnopqrstuvwxyz", UP = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", NUM = "0123456789", AHEAD = 7;
      const rnd = ch => { const set = /[a-z]/.test(ch) ? LOW : /[A-Z]/.test(ch) ? UP : /[0-9]/.test(ch) ? NUM : ""; return set ? set[Math.random() * set.length | 0] : ch; };
      let timer = 0, last = real.textContent;
      const play = text => {
        clearInterval(timer);
        if (reduce() || document.hidden) { show.textContent = text; return; }
        show.textContent = "";
        const cells = []; let at = 0;
        text.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (!part.trim()) { show.append(" "); at += part.length; return; }
          // each word holds its final width, so the line never reflows while it flickers
          const w = document.createElement("span"), f = document.createElement("span"), s = document.createElement("span"), ok = document.createElement("span"), x = document.createElement("span");
          w.className = "fx-dw"; f.className = "fx-dw-f"; s.className = "fx-dw-s"; x.className = "fx-dw-x";
          f.textContent = part; s.append(ok, x); w.append(f, s); show.append(w);
          cells.push({ w, ok, x, part, at }); at += part.length;
        });
        const total = at, t0 = performance.now(), dur = Math.min(950, 420 + total * 9);
        const tick = () => {
          const p = Math.min(1, (performance.now() - t0) / dur), front = Math.floor(p * (total + AHEAD));
          cells.forEach(c => {
            if (c.done) return;
            const n = Math.max(0, Math.min(c.part.length, front - AHEAD - c.at)); // letters settled
            const m = Math.max(0, Math.min(c.part.length, front - c.at));         // letters on stage
            if (n >= c.part.length) { c.done = true; c.w.replaceWith(c.part); return; }
            c.ok.textContent = c.part.slice(0, n);
            c.x.textContent = [...c.part.slice(n, m)].map(rnd).join("");
          });
          if (p >= 1) { clearInterval(timer); show.textContent = text; }
        };
        tick(); timer = setInterval(tick, 40);
      };
      new MutationObserver(() => { const t = real.textContent; if (t !== last) { last = t; play(t); } })
        .observe(real, { childList: true, characterData: true, subtree: true });
    };

    // ---- the three big lists: two named cursors per card glide in, click a line and type it, like people
    // working in one document. A line is typed only once it is on screen, so on a phone the typing keeps
    // pace with the scroll. A click on the card, a new width, a hidden tab or Reduce motion finishes it at once.
    const multi = () => {
      const grid = document.querySelector(".areas-grid");
      if (!grid) return;
      const jobs = $$(".win", grid).map(card => ({ card, ul: card.querySelector("ul"), h3: card.querySelector("h3"), cursors: [] }))
        .filter(j => j.ul && j.h3 && j.ul.children.length && !onScreen(j.ul));
      if (!jobs.length) return;
      const layer = document.createElement("div");
      layer.className = "fx-mc"; layer.setAttribute("aria-hidden", "true");
      grid.classList.add("fx-mc-host"); grid.append(layer);
      jobs.forEach(j => [...j.ul.children].forEach(li => li.classList.add("fx-ty-wait")));

      const ARROW = '<i class="r"></i><svg viewBox="0 0 22 24"><path d="M3 2.5v17.2l4.7-4.3 3.3 7 3-1.4-3.2-6.9h6.4z"/></svg><b class="n"></b>';
      const still = el => { const s = getComputedStyle(el); return (s.transform === "none" || s.transform === "matrix(1, 0, 0, 1, 0, 0)") && +s.opacity > .9; };
      const live = new Set(); let raf = 0, prev = 0, W = 0;

      const finish = j => {
        if (j.over) return;
        j.over = true; clearTimeout(j.dog);
        j.cursors.forEach(c => { if (c.row) c.row.t.end(); c.el.remove(); live.delete(c); });
        [...j.ul.children].forEach(li => li.classList.remove("fx-ty-wait"));
      };
      const click = c => {
        if (!c.el.animate) return;
        c.arrow.animate([{ transform: "scale(1)" }, { transform: "scale(.78)", offset: .3 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
        c.ring.animate([{ transform: "scale(.25)", opacity: .65 }, { transform: "scale(2.6)", opacity: 0 }], { duration: 520, easing: "ease-out" });
      };
      const place = c => {
        c.el.style.transform = `translate3d(${(c.x - 3).toFixed(1)}px, ${(c.y - 2.5).toFixed(1)}px, 0)`;
        c.el.classList.toggle("flip", c.x > W - 128);
      };
      const glide = (c, dt, speed) => { const a = 1 - Math.exp(-dt * speed); c.x += (c.tx - c.x) * a; c.y += (c.ty - c.y) * a; };
      const aim = (c, p) => { c.tx = p.x + 2; c.ty = p.y + p.h * .64; };

      const step = (c, dt, now) => {
        if (c.state === "seek") {
          for (;;) {
            const li = c.rows[c.i];
            if (!li) { c.state = "leave"; c.since = now; c.tx = c.x + 30; c.ty = c.y + 26; c.el.classList.remove("on"); return; }
            if (!c.row) {
              const r = li.getBoundingClientRect();
              if (r.bottom < 0) { li.classList.remove("fx-ty-wait"); c.i++; continue; }           // scrolled past: just show it
              if (now < c.t0 || r.top > vh() - 28 || !still(li) || !still(c.job.card)) return;        // not its turn, or not on screen yet
              li.classList.remove("fx-ty-wait");
              const t = typer(li), o = layer.getBoundingClientRect(); W = o.width;
              const pos = t.measure(o);
              if (!pos.length) { t.end(); c.i++; continue; }
              t.show(0, true);
              c.row = { t, pos, k: 0 }; aim(c, pos[0]); c.since = now;
              if (!c.seen) { c.seen = true; c.x = c.tx + (c.side ? 140 : -56); c.y = c.ty + 84; c.el.classList.add("on"); }
            }
            glide(c, dt, c.i ? 20 : 9);
            if (Math.hypot(c.tx - c.x, c.ty - c.y) < 16 || now - c.since > 700) { click(c); c.state = "type"; }
            return;
          }
        }
        if (c.state === "type") {
          const row = c.row;
          row.k = Math.min(row.t.total, row.k + c.rate * dt);
          const k = Math.floor(row.k);
          row.t.show(k, true); aim(c, row.pos[k]); glide(c, dt, 24);
          if (row.k >= row.t.total) { row.t.end(); c.row = null; c.i++; c.state = "seek"; }
          return;
        }
        // leave: drift off and fade
        glide(c, dt, 6);
        if (now - c.since > 380) { c.el.remove(); live.delete(c); if (!c.job.cursors.some(o => live.has(o))) finish(c.job); }
      };
      const frame = now => {
        raf = 0;
        const dt = Math.min(.05, Math.max(.001, (now - prev) / 1000)); prev = now;
        try { live.forEach(c => { step(c, dt, now); if (c.seen && live.has(c)) place(c); }); }
        catch (e) { jobs.forEach(finish); return; }
        if (live.size) raf = requestAnimationFrame(frame);
      };

      const begin = j => {
        if (j.on || j.over) return;
        j.on = true;
        if (reduce() || document.hidden) { finish(j); return; }
        // the two cursors take turns down the list: one has the odd lines, one the even. On wide screens
        // that is a column each; on a phone they type neighbouring lines, so both stay in view
        const lis = [...j.ul.children];
        let groups = [lis.filter((li, i) => i % 2 === 0), lis.filter((li, i) => i % 2 === 1)];
        // the cursors carry the card's own heading: "Marketing and sales" gives Marketing and Sales
        const names = j.h3.textContent.trim().split(/\s+and\s+/i).map(s => s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 2);
        if (names.length < 2 || !groups[1].length) groups = [lis];
        const dark = j.card.classList.contains("money"), t0 = performance.now();
        groups.forEach((rows, g) => {
          const el = document.createElement("div");
          el.className = "fx-mc-c"; el.innerHTML = ARROW;
          el.style.setProperty("--c", g ? (dark ? "#FFFFFF" : "#0B1220") : (dark ? "#34D399" : "#047857"));
          el.style.setProperty("--k", dark ? "#0B1220" : "#FFFFFF");
          el.querySelector(".n").textContent = names[g];
          layer.append(el);
          const chars = rows.reduce((n, li) => n + li.textContent.length, 0);
          const c = { job: j, el, arrow: el.querySelector("svg"), ring: el.querySelector(".r"), rows, i: 0, side: g, state: "seek",
            t0: t0 + 160 + g * 260, rate: Math.max(200, chars / 1.9) * (g ? .93 : 1) };
          j.cursors.push(c); live.add(c);
        });
        j.dog = setTimeout(() => finish(j), 30000);
        if (!raf) { prev = performance.now(); raf = requestAnimationFrame(frame); }
      };

      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const j = jobs.find(j => j.ul === e.target); if (j) begin(j);
      }), { rootMargin: "0px 0px -14% 0px" });
      const cut = () => jobs.forEach(j => { if (j.on) finish(j); });
      jobs.forEach(j => { io.observe(j.ul); j.card.addEventListener("click", () => { if (j.on) finish(j); }); });
      let w0 = innerWidth;
      addEventListener("resize", () => { if (innerWidth !== w0) { w0 = innerWidth; cut(); } });
      document.addEventListener("visibilitychange", () => { if (document.hidden) cut(); });
      document.addEventListener("cw-motion", e => { if (e.detail.reduce) cut(); });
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
    multi();
    decode();
    // the build whose title says it: "Bookings that type themselves" (homepage list, and its card on What I've built)
    typewriter('.build-list a[href$="#rental-sync"] b, .fx-sub #rental-sync h2');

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
