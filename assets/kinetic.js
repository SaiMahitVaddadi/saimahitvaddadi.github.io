/* Kinetic layer: words, figures and story clips. No dependencies, no wording: it only moves what the page already
   says, and puts every heading back exactly as it was once it has landed. See DESIGN.md §6. */
((boot) => {
  // Project pages rebuild their content once when the document is ready (dc.js), so start after that, not before.
  const base = new URL(".", document.currentScript?.src || location.href), dc = document.getElementById("dc-root");
  let tries = 0;
  const go = () => {
    if (dc && !dc.hasAttribute("data-dc-ready") && tries++ < 40) return setTimeout(go, 50);
    const b = boot; boot = null; if (b) b(base);
  };
  if (document.readyState === "complete") go(); else for (const e of ["DOMContentLoaded", "load"]) window.addEventListener(e, go, { once: true });
})((base) => {
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const saved = (() => { try { return localStorage.getItem("still") === "1"; } catch { return false; } })();
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const OUT = "cubic-bezier(.16,1,.3,1)", IO = "cubic-bezier(.7,0,.18,1)", POP = "cubic-bezier(.3,1.7,.45,1)";

  // One switch for everything that loops, kept for the next page.
  const loops = new Set();
  let still = saved;
  const foot = document.querySelector("footer > div:last-child");
  if (foot && !calm.matches) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "k-still";
    const say = () => { b.textContent = still ? "Play motion" : "Pause motion"; b.setAttribute("aria-pressed", still); };
    b.onclick = () => {
      still = !still; say();
      try { localStorage.setItem("still", still ? "1" : "0"); } catch {}
      if (still) root.classList.remove("kin", "kin-go");
      for (const l of loops) l();
      const hero = document.querySelector("[data-fo-pause]");
      if (hero && !hero.hidden && (hero.getAttribute("aria-pressed") === "true") !== still) hero.click();
    };
    say(); foot.append(b);
  }
  if (calm.matches || saved || !("IntersectionObserver" in window) || !Element.prototype.animate) { root.classList.remove("kin-wait"); return; }

  /* ------------------------------------------------------------ words */
  // Wrap the text of `el` in words (and letters), keeping links, marks and line breaks. Returns a way back.
  function split(el, letters) {
    const kids = [...el.childNodes], boxes = [], tops = [], ws = el.style.whiteSpace;
    for (let w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange(), n; (n = w.nextNode());) for (let i = 0; i < n.length; i++) {
      if (/\s/.test(n.data[i])) continue;
      const first = !i || /\s/.test(n.data[i - 1]);
      if (!first && !letters) continue;
      r.setStart(n, i); r.setEnd(n, i + 1);
      const b = r.getBoundingClientRect(); boxes.push([b.left, b.width, b.top]);
      if (first) tops.push([b.top, b.height]);
    }
    const copy = kids.map((k) => k.cloneNode(true));
    el.replaceChildren(...copy);
    const words = [], chars = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [];
    while (w.nextNode()) texts.push(w.currentNode);
    for (const t of texts) {
      const f = document.createDocumentFragment();
      for (const part of t.data.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { f.append(part); continue; }
        const s = document.createElement("span"); s.className = "kw";
        if (letters) for (const c of part) { const k = document.createElement("span"); k.className = "kc"; k.textContent = c; s.append(k); chars.push(k); }
        else s.textContent = part;
        words.push(s); f.append(s);
      }
      t.replaceWith(f);
    }
    // Balanced headings would wrap differently in pieces, so keep every line break where it was.
    if (words.length === tops.length && getComputedStyle(el).display !== "inline") {
      el.style.whiteSpace = "nowrap";
      for (let i = 1; i < words.length; i++) if (tops[i][0] - tops[i - 1][0] > tops[i][1] * .5 && words[i].getBoundingClientRect().top - words[i - 1].getBoundingClientRect().top < tops[i][1] * .5) words[i].before(document.createElement("br"));
    }
    // Letters in their own boxes lose their kerning; put each one back where the plain text had it.
    if (letters && chars.length === boxes.length) {
      chars.forEach((c, i) => { c.style.width = boxes[i][1] + "px"; });
      const now = chars.map((c) => c.getBoundingClientRect());
      let row = null, shift = 0;
      chars.forEach((c, i) => {
        if (row === null || Math.abs(now[i].top - row) > 4 || c.parentNode !== chars[i - 1]?.parentNode) { row = now[i].top; shift = 0; }
        if (Math.abs(boxes[i][2] - now[i].top) > 8) return;
        const d = boxes[i][0] - now[i].left - shift;
        if (Math.abs(d) > .02 && Math.abs(d) < 12) { c.style.marginLeft = d + "px"; shift += d; }
      });
    }
    return { words, chars, undo: () => { el.replaceChildren(...kids); el.style.whiteSpace = ws; if (!el.getAttribute("style")) el.removeAttribute("style"); } };
  }

  const PLAY = {
    // Title: letters climb out of the line, blurred and thin, and gain weight as they land; the marker draws last.
    title(el) {
      const w = +getComputedStyle(el).fontWeight || 760, s = split(el, true), n = s.chars.length;
      const step = Math.min(30, 760 / n), marks = $$("mark", el);
      const a = s.chars.map((c, i) => c.animate([
        { transform: "translateY(.95em) rotate(9deg) scaleY(1.25)", opacity: 0, filter: "blur(9px)", fontWeight: 220 },
        { opacity: 1, filter: "blur(0)", offset: .55 },
        { transform: "none", opacity: 1, filter: "blur(0)", fontWeight: w }], { duration: 1050, delay: 120 + i * step, easing: OUT, fill: "backwards" }));
      for (const m of marks) {
        m.style.backgroundRepeat = "no-repeat";
        a.push(m.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], { duration: 750, delay: 120 + n * step + 260, easing: IO, fill: "backwards" }));
      }
      return finish(a, s.undo);
    },
    // Heading: words rise from behind the line while a short amber bar runs under them and leaves.
    words(el) {
      const s = split(el, false), d = Math.min(75, 520 / s.words.length);
      const a = s.words.map((x, i) => {
        x.classList.add("is-mask");
        const inner = document.createElement("span"); inner.className = "kw"; inner.append(...x.childNodes); x.append(inner);
        return inner.animate([{ transform: "translateY(118%) skewY(7deg)" }, { transform: "none" }], { duration: 850, delay: i * d, easing: OUT, fill: "backwards" });
      });
      const line = document.createElement("span"); line.className = "k-line"; line.setAttribute("aria-hidden", "true");
      const was = el.style.position; if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.append(line);
      a.push(line.animate([{ transform: "scaleX(0)", transformOrigin: "0 50%" }, { transform: "scaleX(1)", transformOrigin: "0 50%", offset: .45 },
        { transform: "scaleX(1)", transformOrigin: "100% 50%", offset: .46 }, { transform: "scaleX(0)", transformOrigin: "100% 50%" }], { duration: 1100, delay: 60, easing: IO, fill: "both" }));
      return finish(a, () => { s.undo(); el.style.position = was; });
    },
    // Figure: digits drop in from alternate sides, the value itself never changes.
    roll(el) {
      const s = split(el, true);
      return finish(s.chars.map((c, i) => c.animate([{ transform: `translateY(${i % 2 ? -.8 : .8}em)`, opacity: 0, filter: "blur(6px)" }, { transform: "none", opacity: 1, filter: "blur(0)" }],
        { duration: 800, delay: i * 55, easing: OUT, fill: "backwards" })), s.undo);
    },
    rise(el, i) {
      return finish([el.animate([{ transform: "perspective(900px) translateY(46px) rotateX(-13deg) scale(.96)", opacity: 0 }, { opacity: 1, offset: .5 }, { transform: "perspective(900px)", opacity: 1 }],
        { duration: 900, delay: el.matches(".fo-door") ? 700 + 380 * el.matches(".is-night") : i * 85, easing: OUT, fill: "backwards" })]);
    },
    // Bars on a timeline run out from their first day.
    grow(el, i) { return finish([el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 1100, delay: 150 + i * 110, easing: IO, fill: "backwards" })]); },
    // Line drawings trace themselves once. On a phone a busy one is uncovered instead, which costs far less to paint.
    trace(svg) {
      const a = [], shapes = $$("path,line,polyline,polygon,circle,rect,ellipse", svg); let i = 0;
      if (shapes.length > 14 && matchMedia("(max-width:760px)").matches) return finish([svg.animate([{ clipPath: "polygon(0 0,0 0,-12% 100%,-12% 100%)" }, { clipPath: "polygon(0 0,112% 0,100% 100%,-12% 100%)" }], { duration: 1000, delay: 120, easing: IO, fill: "backwards" })]);
      for (const p of shapes) {
        const c = getComputedStyle(p);
        if (i > 70 || c.stroke === "none" || c.strokeDasharray !== "none" || p.closest("defs,[class*=m-]:not(svg)")) continue;
        let L; try { L = p.getTotalLength(); } catch { continue; }
        if (!L) continue;
        a.push(p.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L, fillOpacity: 0, strokeOpacity: 0 }, { strokeOpacity: c.strokeOpacity, offset: .03 }, { fillOpacity: 0, offset: .6 }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0, fillOpacity: c.fillOpacity }],
          { duration: 1100, delay: 150 + i++ * 38, easing: IO, fill: "backwards" }));
      }
      return finish(a);
    }
  };
  function finish(anims, undo) { return Promise.allSettled(anims.map((a) => a.finished)).then(() => undo && undo()); }

  // Key phrases. If the wording changes and a phrase is gone, nothing happens.
  const PHRASES = [
    [".fo-intro p", "accurate, generalizable, and robust", "hl"], [".fo-intro p", "a lot more", "grow"], [".fo-intro p", "a lot less", "shrink"],
    [".fo-door .fo-say", "trust.", "lock"], [".fo-door .fo-say", "fail.", "slip"], [".fo-end h2", "right?", "lock"],
    [".fo-lead", "86%", "hl"], [".fo-lead", "56% of the checks", "hl"], [".fo-lead", "cuts that to 2.7", "hl"], [".fo-lead", "all 18 test molecules", "hl"], [".fo-lead", "won 73% of games", "hl"],
    ["main p", "176,992 organic reactions", "hl"], ["main p", "exactly where that stops working", "hl"], ["main p", "one model trained on everything", "hl"], ["main p", "most molecular datasets leave out", "hl"],
    ["main p", "one shared encoder, one head per assay", "hl"], ["main p", "a calibrated uncertainty beside every number", "hl"], ["main p", "how far you can trust", "hl"]
  ];
  function phrase([sel, text, how]) {
    for (const el of $$(sel)) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) {
        const at = n.data.indexOf(text);
        if (at < 0) continue;
        const mid = n.splitText(at); mid.splitText(text.length);
        const s = document.createElement("span"); s.className = how === "hl" ? "k-hl" : "k-" + how;
        mid.replaceWith(s); s.append(mid);
        return [s, how];
      }
    }
  }
  const ACT = {
    hl: (s) => s.classList.add("on"),
    grow(s) { s.style.display = "inline-block"; s.animate([{ transform: "scale(1)" }, { transform: "scale(1.32) translateY(-.06em)", offset: .4, color: "#007273" }, { transform: "scale(1.32) translateY(-.06em)", offset: .6, color: "#007273" }, { transform: "scale(1)" }], { duration: 1900, delay: 300, easing: IO }).finished.then(() => { s.style.display = ""; s.className = "k-hl"; requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add("on"))); }); },
    shrink(s) { s.style.display = "inline-block"; s.animate([{ transform: "scale(1)" }, { transform: "scale(.68)", offset: .4 }, { transform: "scale(.68)", offset: .6 }, { transform: "scale(1)" }], { duration: 1900, delay: 700, easing: IO }).finished.then(() => { s.style.display = ""; }); },
    lock(s) {
      const t = split(s, true), far = [[-1.1, -.7, -38], [.5, .9, 30], [-.3, -1.1, 22], [.9, .6, -26], [1.3, -.5, 34], [1.1, .8, -30]];
      finish(t.chars.map((c, i) => { const [x, y, r] = far[i % 6]; return c.animate([{ transform: `translate(${x}em,${y}em) rotate(${r}deg)`, opacity: .25 }, { transform: `translate(${x * .16}em,${y * .16}em) rotate(${r * .3}deg)`, opacity: 1, offset: .6, easing: POP }, { transform: "none", opacity: 1 }], { duration: 1150, delay: 60 * i, easing: IO, fill: "backwards" }); }), t.undo);
    },
    slip(s) {
      const t = split(s, true);
      finish(t.chars.map((c, i) => c.animate([{ transform: "none" }, { transform: `translateY(${.1 + i * .07}em) rotate(${i % 2 ? 7 + i * 5 : -9 - i * 2}deg)`, offset: .28, easing: "cubic-bezier(.4,0,1,.6)" }, { transform: `translateY(${.14 + i * .08}em) rotate(${i % 2 ? 9 + i * 5 : -11 - i * 2}deg)`, offset: .66, easing: POP }, { transform: "none" }], { duration: 2300, delay: 70 * i })), t.undo);
    }
  };

  /* ------------------------------------------------------------ figures */
  // Coordinates are on the figure at 640 px wide. p: panels [x,y,w,h,way] uncovered in reading order (r: left to right,
  // u: from the axis up). f: arrows already in the figure, followed in order. b: a ball on a drawn curve. o: [x,y] pings.
  const FIG = {
    mg_arch: { h: 631, p: [[0, 0, 640, 170, "r"], [0, 170, 640, 370, "r"], [0, 530, 640, 101, "r"]], f: ["M300 27H431V88", "M468 164V196", "M470 252V265H498V305H484", "M311 450V379H370", "M370 306H330V266H378V253", "M378 196V164", "M54 306H98V231H142", "M98 306V585H133", "M584 472H504", "M288 252V277", "M288 335V413H227", "M226 478H252V402H261V333", "M273 196V164", "M272 548V524", "M398 524V548"] },
    mg_async: { h: 610, p: [[0, 0, 640, 212, "r"], [0, 212, 640, 172, "r"], [0, 366, 640, 244, "r"]], f: ["M276 135H296V20H370V46", "M426 88H573V212", "M279 492V437H313V382", "M435 490V435H574V382", "M148 400H212V370H274", "M370 129V170H488V212"] },
    mg_training: { h: 335, p: [[0, 0, 200, 335, "r"], [200, 0, 440, 155, "r"], [200, 155, 440, 180, "r"]], f: ["M100 188V154", "M100 85V38H190", "M318 128H352", "M467 128H500", "M459 152L366 195", "M282 252V290", "M366 260H634V38H360", "M213 188L180 150"] },
    mg_locust: { h: 421, p: [[28, 76, 602, 78, "r"], [28, 205, 602, 78, "r"], [28, 334, 602, 78, "r"]] },
    mg_result: { h: 385, p: [[60, 57, 516, 206, "u"]] }, mg_submit: { h: 385, p: [[60, 57, 516, 206, "u"]] },
    rgd1_dedh: { h: 428, p: [[37, 0, 233, 240, "u"], [317, 14, 320, 230, "u"], [0, 280, 640, 148, "r"]] },
    rgd1_stats: { h: 385, p: [[30, 3, 186, 105, "u"], [240, 3, 186, 105, "u"], [27, 131, 122, 104, "u"], [165, 131, 122, 104, "u"], [303, 131, 122, 104, "u"], [28, 259, 398, 105, "u"], [430, 3, 208, 378, "r"]] },
    rgd1_workflow: { h: 310, p: [[0, 0, 222, 122, "r"], [28, 134, 162, 156, "r"], [222, 14, 120, 296, "r"], [342, 14, 92, 296, "r"], [434, 14, 206, 296, "r"]], f: ["M30 49V80", "M82 101H140", "M111 78V45", "M94 29H130", "M302 156H318V36H340", "M302 156H318V84H340", "M302 156H318V133H340", "M302 156H318V179H340", "M302 156H318V228H340", "M302 156H318V275H340"] },
    egatrxn_fig1: { h: 784, p: [[0, 0, 640, 165, "r"], [0, 172, 640, 170, "r"], [0, 362, 640, 422, "r"]], b: ["M368 75C390 75 393 17 412 17C432 17 440 147 472 147", "M260 249C281 249 283 190 302 190C326 190 334 321 365 321", "M524 249C545 249 546 190 564 190C588 190 594 321 624 321", "M246 574C300 574 308 415 364 415C434 415 440 765 528 765"] },
    egatrxn_fig2: { h: 338, p: [[0, 0, 640, 176, "r"], [0, 180, 640, 158, "r"]], f: ["M85 28H104", "M85 104H104", "M318 28H333V68H344", "M318 104H333V68H344", "M476 68H492", "M585 68H602", "M103 245V288", "M68 313L103 290", "M139 313L103 290", "M150 288H214", "M308 288H372", "M464 288H528"] },
    egatrxn_fig3: { h: 240, p: [[23, 6, 179, 172, "u"], [238, 9, 182, 171, "r"], [455, 5, 176, 174, "r"]] },
    egatrxn_fig4: { h: 218, p: [[24, 13, 166, 154, "u"], [218, 13, 44, 156, "u"], [274, 0, 148, 200, "r"], [450, 11, 42, 158, "u"], [504, 0, 136, 200, "r"]] },
    egatrxn_fig5: { h: 635, p: [[42, 18, 264, 262, "u"], [342, 18, 264, 258, "r"], [42, 313, 264, 258, "r"], [342, 313, 264, 258, "r"]] },
    egatlpm_esol: { h: 298, p: [[20, 0, 620, 142, "r"], [128, 151, 118, 116, "u"], [310, 151, 212, 116, "r"]], f: ["M88 88H236", "M284 10V80", "M262 88H392", "M405 92H586"] },
    egatos_openshell: { h: 427, p: [[49, 8, 475, 258, "u"]] }, egatos_tcit: { h: 412, p: [[268, 83, 354, 322, "r"]] },
    egatos_trends: { h: 191, p: [[28, 31, 198, 112, "r"], [292, 17, 152, 146, "r"], [483, 13, 152, 148, "r"]] },
    egatmol_fig1: { h: 338, p: [[4, 8, 632, 172, "r"], [4, 188, 632, 145, "r"]], f: ["M135 101H148", "M252 45V35H172V45", "M272 101H286", "M300 101H314", "M354 101C366 101 362 52 378 52", "M354 101H378", "M354 101C366 101 362 150 378 150", "M60 271H82", "M150 271H168", "M302 271H314", "M368 271H384", "M508 271H520", "M574 271H586"] },
    egatmol_fig2: { h: 358, p: [[4, 8, 632, 127, "r"], [4, 142, 632, 213, "r"]], f: ["M100 62H197", "M100 95H197", "M266 62H294", "M358 40V27H308V40", "M371 78H392", "M473 78H484", "M496 78H520", "M592 75H610", "M100 195H116", "M184 195H197", "M266 195H294", "M371 207H392", "M473 207H484", "M496 207H520", "M554 242V262", "M46 313H62", "M116 313H130", "M350 313L384 293", "M350 313L384 334", "M536 293H556", "M536 334H556"] },
    egatmol_fig3: { h: 145, p: [[34, 7, 190, 112, "r"], [272, 7, 190, 112, "r"], [481, 7, 156, 112, "r"]] },
    egatmol_fig4: { h: 648, p: [[105, 13, 76, 275, "u"], [298, 15, 268, 276, "r"], [94, 335, 264, 274, "r"], [448, 332, 190, 138, "r"], [448, 474, 190, 140, "r"]] },
    egatmol_fig5: { h: 651, p: [[33, 2, 470, 136, "u"], [37, 262, 200, 66, "u"], [288, 261, 214, 68, "u"], [43, 438, 78, 158, "u"], [198, 438, 328, 122, "u"]] },
    egatmol_fig6: { h: 441, p: [[49, 20, 575, 129, "u"], [62, 211, 252, 194, "r"], [372, 214, 252, 191, "r"]] },
    egatrxn_s1: { h: 229, p: [[46, 25, 160, 160, "r"], [248, 25, 159, 160, "r"], [456, 25, 161, 160, "r"]] }, egatrxn_s2: { h: 353, p: [[58, 38, 246, 236, "u"], [367, 38, 239, 236, "u"]] },
    egatrxn_s3: { h: 561, p: [[48, 10, 251, 252, "r"], [360, 10, 250, 252, "r"], [51, 300, 248, 223, "r"], [364, 300, 249, 223, "r"]] }, egatrxn_s4: { h: 561, p: [[52, 10, 252, 248, "r"], [363, 10, 251, 248, "r"], [52, 306, 250, 225, "r"], [365, 306, 249, 225, "r"]] },
    egatrxn_s5: { h: 367, p: [[53, 17, 262, 146, "r"], [348, 17, 260, 146, "r"], [53, 184, 262, 147, "r"], [348, 184, 260, 147, "r"]] }, egatrxn_s6: { h: 354, p: [[42, 20, 256, 143, "r"], [355, 20, 255, 143, "r"], [198, 189, 255, 142, "r"]] },
    egatrxn_s7: { h: 1440, p: [[178, 44, 436, 1314, "u"]] }, egatrxn_s8: { h: 431, p: [[40, 16, 383, 374, "u"]] }, egatrxn_s9: { h: 203, p: [[33, 14, 177, 170, "r"], [244, 14, 174, 170, "r"], [449, 14, 175, 170, "r"]] }, egatrxn_s10: { h: 333, p: [[43, 40, 255, 248, "r"], [345, 40, 264, 248, "r"]] },
    ablab_gdpa1: { h: 550, p: [[145, 66, 410, 337, "r"]] }, ablab_leakage: { h: 267, p: [[63, 33, 246, 184, "u"], [375, 33, 252, 184, "r"]] }, ablab_mtl: { h: 287, p: [[57, 22, 163, 191, "u"], [263, 22, 163, 191, "u"], [469, 22, 163, 191, "u"]] }, ablab_v1v2: { h: 380, p: [[54, 57, 578, 193, "u"]] },
    irxn_benchmark: { h: 301, p: [[72, 14, 226, 222, "r"], [427, 14, 206, 222, "r"]] },
    irx_explore: { h: 400, t: 1, f: ["M66 130L145 234L185 205L197 161"] }, irx_viewer: { h: 400, t: 1, f: ["M308 198H366"] }, irx_mechanism: { h: 400, t: 1, f: ["M390 234H446"] },
    irx_degradation: { h: 400, t: 1, f: ["M307 178V197C305 215 268 215 268 236", "M307 178V197C309 215 345 215 345 236", "M268 297C280 300 295 302 295 316C290 335 270 335 268 355", "M268 297C280 300 295 302 295 316C300 335 343 335 344 355"] },
    irx_reactions: { h: 400, t: 1, o: [[273, 198]] }, irx_reactor: { h: 400, t: 1, o: [[195, 213], [359, 174], [285, 283], [174, 307], [453, 343], [415, 254], [458, 234], [503, 237]] },
    irx_benchmark: { h: 400, t: 1, p: [[176, 40, 410, 222, "r"]] }, irx_data: { h: 400, t: 1 },
    // Phone crops and the extra figures: panels found from the blank gutters. A figure that is not listed gets one wipe.
    egatlpm_esol_phone: { h: 1042, p: [[6, 1, 613, 129, "r"], [33, 164, 124, 309, "r"], [160, 188, 399, 391, "r"], [14, 663, 574, 375, "r"]] },
    egatmol_fig1_phone: { h: 2216, p: [[6, 6, 636, 284, "r"], [0, 303, 640, 413, "r"], [0, 729, 644, 542, "r"], [0, 1317, 644, 394, "r"], [0, 1738, 630, 467, "r"]] },
    egatmol_fig2_phone: { h: 1459, p: [[8, 8, 634, 282, "r"], [0, 304, 635, 223, "r"], [8, 540, 634, 286, "r"], [0, 839, 635, 217, "r"], [0, 1069, 644, 181, "r"], [0, 1270, 644, 185, "r"]] },
    egatmol_fig3_phone: { h: 1361, p: [[11, 11, 84, 289, "r"], [94, 20, 548, 376, "r"], [3, 446, 639, 356, "r"], [0, 853, 644, 482, "r"]] },
    egatmol_fig4_phone: { h: 3046, p: [[95, 39, 292, 911, "r"], [0, 981, 615, 522, "r"], [94, 1521, 548, 522, "r"], [10, 2072, 624, 439, "r"], [22, 2524, 615, 489, "r"]] },
    egatmol_fig6_phone: { h: 1196, p: [[12, 6, 616, 196, "r"], [27, 221, 603, 477, "r"], [13, 725, 595, 472, "r"]] }, egatos_openshell_phone: { h: 841, p: [[2, 3, 640, 411, "r"], [187, 413, 363, 112, "r"], [59, 551, 221, 259, "r"]] },
    egatos_trends_phone: { h: 1780, p: [[6, 23, 625, 433, "r"], [9, 572, 633, 547, "r"], [0, 1177, 638, 574, "r"]] },
    egatrxn_fig3_phone: { h: 2194, p: [[4, 8, 630, 565, "r"], [102, 572, 192, 173, "r"], [338, 572, 114, 173, "r"], [497, 572, 113, 165, "r"], [2, 783, 627, 572, "r"], [4, 1490, 628, 592, "r"]] },
    egatrxn_fig5_phone: { h: 2494, p: [[10, 11, 624, 593, "r"], [3, 650, 585, 570, "r"], [14, 1247, 628, 600, "r"], [0, 1901, 590, 564, "r"]] },
    egatrxn_s1_phone: { h: 2095, p: [[20, 29, 105, 540, "r"], [124, 73, 503, 490, "r"], [156, 563, 94, 123, "r"], [294, 563, 96, 123, "r"], [436, 564, 166, 124, "r"], [7, 734, 618, 681, "r"], [4, 1461, 95, 328, "r"], [98, 1503, 486, 473, "r"], [128, 1976, 225, 119, "r"], [397, 1977, 161, 120, "r"]] },
    egatrxn_s2_phone: { h: 1467, p: [[0, 12, 629, 685, "r"], [88, 820, 504, 491, "r"], [118, 1312, 94, 123, "r"], [256, 1311, 95, 124, "r"], [398, 1312, 167, 125, "r"]] },
    egatrxn_s3_phone: { h: 2383, p: [[6, 0, 630, 604, "r"], [6, 620, 601, 576, "r"], [6, 1219, 604, 569, "r"], [6, 1825, 576, 544, "r"]] },
    egatrxn_s4_phone: { h: 2325, p: [[0, 0, 644, 597, "r"], [4, 610, 606, 568, "r"], [0, 1198, 108, 220, "r"], [10, 1426, 96, 96, "r"], [11, 1529, 95, 162, "r"], [105, 1243, 507, 523, "r"], [4, 1786, 96, 208, "r"], [12, 2002, 88, 91, "r"], [12, 2100, 88, 155, "r"], [99, 1828, 483, 499, "r"]] },
    egatrxn_s5_phone: { h: 1528, p: [[32, 12, 610, 352, "r"], [1, 395, 637, 363, "r"], [32, 775, 609, 346, "r"], [1, 1149, 639, 364, "r"]] },
    egatrxn_s6_phone: { h: 1096, p: [[11, 11, 629, 350, "r"], [0, 393, 628, 348, "r"], [4, 761, 624, 327, "r"]] }, egatrxn_s9_phone: { h: 1869, p: [[34, 18, 606, 579, "r"], [7, 641, 633, 604, "r"], [4, 1293, 604, 571, "r"]] },
    egatrxn_s10_phone: { h: 1392, p: [[1, 44, 621, 619, "r"], [3, 752, 612, 617, "r"]] }, irxn_benchmark_tall: { h: 932, p: [[118, 50, 99, 364, "r"], [217, 18, 404, 511, "r"], [53, 603, 164, 133, "r"], [217, 558, 395, 355, "r"]] },
    egatmol_b2: { h: 139, p: [[5, 6, 245, 128, "r"], [253, 5, 194, 129, "r"], [447, 7, 188, 127, "r"]] }, egatmol_b3: { h: 341, p: [[6, 6, 221, 329, "r"], [228, 13, 96, 190, "r"], [323, 6, 223, 318, "r"], [546, 13, 88, 188, "r"]] },
    egatmol_b4: { h: 1132, p: [[7, 6, 313, 371, "r"], [321, 6, 313, 367, "r"], [174, 383, 125, 191, "r"], [484, 380, 126, 104, "r"], [6, 613, 314, 380, "r"], [320, 614, 314, 376, "r"], [174, 999, 125, 127, "r"], [378, 997, 233, 126, "r"]] },
    egatmol_b5: { h: 382, p: [[8, 5, 323, 180, "r"], [5, 184, 326, 192, "r"], [332, 11, 303, 363, "r"]] }, egatmol_b6: { h: 649, p: [[6, 5, 313, 639, "r"], [321, 5, 314, 639, "r"]] },
    egatmol_b7: { h: 654, p: [[6, 6, 317, 642, "r"], [322, 6, 312, 640, "r"]] }, egatmol_b8: { h: 634, p: [[6, 8, 307, 286, "r"], [314, 6, 320, 289, "r"], [7, 296, 306, 332, "r"], [315, 299, 319, 329, "r"]] },
    egatmol_b10: { h: 474, p: [[6, 6, 322, 462, "r"], [327, 6, 307, 462, "r"]] }, egatmol_b11: { h: 487, p: [[6, 7, 324, 473, "r"], [331, 6, 303, 475, "r"]] },
    egatmol_b12: { h: 487, p: [[5, 6, 321, 475, "r"], [331, 6, 303, 234, "r"], [328, 239, 306, 242, "r"]] }, egatmol_b15: { h: 612, p: [[48, 6, 455, 285, "r"], [6, 294, 495, 312, "r"]] },
    egatmol_b18: { h: 258, p: [[5, 5, 315, 247, "r"], [322, 5, 313, 245, "r"]] }, egatmol_b21: { h: 636, p: [[18, 6, 308, 308, "r"], [327, 5, 308, 308, "r"], [5, 321, 309, 308, "r"], [323, 323, 308, 308, "r"]] },
    egatmol_b22: { h: 629, p: [[16, 5, 308, 307, "r"], [5, 317, 308, 307, "r"], [324, 6, 311, 612, "r"]] },
    egatmol_b23: { h: 823, p: [[5, 5, 202, 202, "r"], [5, 208, 203, 201, "r"], [5, 412, 203, 203, "r"], [5, 616, 203, 201, "r"], [218, 5, 204, 202, "r"], [218, 208, 204, 203, "r"], [218, 412, 203, 202, "r"], [218, 616, 204, 202, "r"], [432, 5, 203, 203, "r"], [432, 208, 203, 203, "r"], [432, 412, 202, 203, "r"], [432, 616, 203, 202, "r"]] },
    egatmol_b24: { h: 863, p: [[5, 5, 209, 207, "r"], [215, 5, 210, 208, "r"], [425, 5, 210, 208, "r"], [5, 213, 209, 209, "r"], [215, 213, 211, 209, "r"], [425, 213, 210, 209, "r"], [5, 424, 209, 208, "r"], [215, 424, 210, 208, "r"], [425, 424, 209, 208, "r"], [5, 650, 209, 208, "r"], [215, 650, 210, 207, "r"], [425, 650, 209, 208, "r"]] },
    egatmol_b28: { h: 642, p: [[5, 5, 630, 210, "r"], [5, 216, 630, 211, "r"], [5, 427, 630, 210, "r"]] },
    egatmol_b29: { h: 850, p: [[5, 5, 210, 209, "r"], [215, 5, 211, 209, "r"], [425, 5, 210, 209, "r"], [5, 214, 210, 210, "r"], [216, 214, 210, 208, "r"], [425, 214, 209, 210, "r"], [5, 425, 210, 209, "r"], [215, 425, 210, 209, "r"], [425, 425, 210, 209, "r"], [5, 636, 210, 209, "r"], [215, 636, 210, 209, "r"], [425, 636, 209, 207, "r"]] },
    egatmol_b30: { h: 814, p: [[5, 5, 202, 201, "r"], [206, 5, 212, 201, "r"], [420, 5, 215, 201, "r"], [5, 207, 202, 200, "r"], [206, 207, 215, 201, "r"], [420, 207, 203, 201, "r"], [5, 407, 202, 201, "r"], [206, 407, 202, 201, "r"], [420, 407, 209, 201, "r"], [5, 608, 202, 201, "r"], [206, 608, 202, 201, "r"], [420, 608, 203, 201, "r"]] },
    egatmol_b34: { h: 637, p: [[6, 5, 312, 311, "r"], [321, 5, 313, 311, "r"], [5, 319, 312, 311, "r"], [321, 321, 314, 311, "r"]] },
    egatmol_b35: { h: 635, p: [[5, 5, 311, 310, "r"], [7, 318, 311, 310, "r"], [323, 7, 312, 310, "r"], [323, 320, 311, 310, "r"]] }, egatmol_b36: { h: 755, p: [[7, 5, 628, 368, "r"], [5, 383, 627, 367, "r"]] },
    egatmol_b37: { h: 382, p: [[5, 5, 313, 372, "r"], [322, 5, 313, 372, "r"]] }, egatmol_b39: { h: 344, p: [[5, 5, 315, 167, "r"], [319, 5, 315, 167, "r"], [5, 171, 630, 168, "r"]] },
    egatmol_b40: { h: 271, p: [[5, 5, 630, 129, "r"], [105, 136, 208, 127, "r"], [316, 136, 208, 130, "r"]] },
    egatmol_b41: { h: 532, p: [[8, 5, 626, 128, "r"], [9, 140, 206, 128, "r"], [215, 140, 208, 128, "r"], [424, 140, 208, 128, "r"], [5, 271, 208, 127, "r"], [217, 271, 209, 127, "r"], [427, 271, 208, 128, "r"], [98, 399, 208, 128, "r"], [312, 399, 208, 128, "r"]] },
    egatmol_b43: { h: 431, p: [[5, 5, 207, 209, "r"], [215, 8, 207, 206, "r"], [427, 8, 208, 205, "r"], [112, 220, 208, 206, "r"], [325, 217, 212, 208, "r"]] },
    egatmol_b44: { h: 482, p: [[5, 5, 627, 156, "r"], [5, 163, 156, 155, "r"], [166, 164, 156, 155, "r"], [322, 162, 157, 153, "r"], [479, 160, 156, 155, "r"], [62, 322, 156, 155, "r"], [222, 321, 156, 155, "r"], [388, 318, 156, 155, "r"]] },
    egatmol_b45: { h: 480, p: [[9, 5, 156, 154, "r"], [167, 5, 156, 154, "r"], [323, 5, 156, 154, "r"], [479, 5, 156, 154, "r"], [5, 164, 156, 154, "r"], [167, 164, 156, 154, "r"], [323, 164, 156, 154, "r"], [479, 164, 156, 154, "r"], [6, 321, 156, 154, "r"], [168, 321, 155, 154, "r"], [323, 321, 156, 154, "r"], [479, 321, 156, 154, "r"]] }
  };
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function figure(img) {
    // A <picture> may show another crop on a phone; that one has its own layout and its own entry.
    const pic = img.closest("picture"), other = pic && [...pic.querySelectorAll("source[media]")].find((s) => matchMedia(s.media).matches);
    const name = ((other ? other.srcset : img.src).match(/([a-z0-9]+_[a-z0-9]+(?:_phone|_tall)?)(_\d{3})?\.webp/) || [])[1] || "";
    const g = FIG[name] || { h: 400 };
    const out = document.createElement("span"), box = document.createElement("span"), host = pic || img;
    out.className = "kf" + (g.t ? " is-tilt" : ""); box.className = "kf-in";
    host.before(out); out.append(box); box.append(host);
    const pct = (v, of) => (100 * v / of) + "%";
    const panels = (g.p || (g.t ? [] : [[0, 0, 640, g.h, "r"]])).map(([x, y, w, h, way]) => {
      const p = document.createElement("span"), i = document.createElement("i");
      p.className = "kf-p" + (way === "u" ? " is-up" : ""); p.setAttribute("aria-hidden", "true");
      p.style.cssText = `left:${pct(x, 640)};top:${pct(y, g.h)};width:${pct(w, 640)};height:${pct(h, g.h)}`;
      p.append(i); box.append(p); return [p, i, way];
    });
    let play = [], seen = false, live = false;
    const run = () => { for (const a of play) live && !still ? a.play() : a.pause(); if (still) box.querySelector(".kf-s")?.setAttribute("visibility", "hidden"); else box.querySelector(".kf-s")?.removeAttribute("visibility"); };
    loops.add(run);
    const flows = () => {
      if (!(g.f || g.b || g.o)) return;
      const s = svgEl("svg", { class: "kf-s", viewBox: `0 0 640 ${g.h}`, "aria-hidden": "true", preserveAspectRatio: "none" });
      box.append(s);
      const list = [...(g.f || []).map((d) => [d, 0]), ...(g.b || []).map((d) => [d, 1])];
      let t = 0; const plan = [];
      for (const [d, ball] of list) {
        const lines = ball ? [["#122323", 15, 0], ["#F6B84D", 10.5, 0]] : [["#F6B84D", 4, 26], ["#122323", 10.5, 0], ["#F6B84D", 7, 0]];
        const els = lines.map(([c, w]) => s.appendChild(svgEl("path", { d, stroke: c, "stroke-width": w })));
        const L = els[0].getTotalLength(), dur = ball ? 2.4 : Math.min(1.7, Math.max(.75, L / 150));
        plan.push([els, lines, L, t, dur, ball]); t += ball ? dur * .8 : dur * .55;
      }
      const all = Math.max(...plan.map((p) => p[3] + p[4]), 0) + 1.1;
      for (const [els, lines, L, at, dur, ball] of plan) els.forEach((e, k) => {
        const tail = lines[k][2], a = at / all, z = (at + dur) / all, e1 = .0001;
        e.style.strokeDasharray = `${tail || .01} ${L + 300}`;
        const from = tail, to = tail - L;
        play.push(e.animate([{ opacity: 0, strokeDashoffset: from, offset: 0 }, { opacity: 0, strokeDashoffset: from, offset: a }, { opacity: 1, strokeDashoffset: from, offset: a + e1, easing: ball ? "cubic-bezier(.35,0,.6,1)" : "cubic-bezier(.5,0,.3,1)" },
          { opacity: 1, strokeDashoffset: to, offset: z - e1 }, { opacity: 0, strokeDashoffset: to, offset: Math.min(1, z + .12 / all) }, { opacity: 0, strokeDashoffset: to, offset: 1 }], { duration: all * 1000, iterations: Infinity }));
      });
      (g.o || []).forEach(([x, y], i, o) => { const c = s.appendChild(svgEl("circle", { cx: x, cy: y, r: 6, stroke: "#F6B84D", "stroke-width": 3 })); c.style.cssText = "transform-box:fill-box;transform-origin:center";
        play.push(c.animate([{ transform: "scale(.6)", opacity: 0 }, { opacity: 1, offset: .08 }, { transform: "scale(3.4)", opacity: 0, offset: .4 }, { transform: "scale(3.4)", opacity: 0 }], { duration: 3600, delay: i * 3600 / o.length, iterations: Infinity, easing: "ease-out", fill: "backwards" })); });
      run();
    };
    const reveal = () => {
      // Taller than the screen: each panel waits until it is reached.
      const a = [], tall = box.offsetHeight > innerHeight * 1.1 && panels.length > 1;
      if (g.t) {
        const gl = document.createElement("span"); gl.className = "kf-glare"; box.append(gl);
        a.push(out.animate([{ transform: "perspective(1000px) rotateX(30deg) rotateY(-14deg) translateY(60px) scale(.86)", opacity: 0 }, { opacity: 1, offset: .25 }, { transform: "perspective(1000px)", opacity: 1 }], { duration: 1500, easing: "cubic-bezier(.3,.7,.15,1)", fill: "backwards" }));
        a.push(gl.animate([{ transform: "translateX(-60%)", opacity: 1 }, { transform: "translateX(60%)", opacity: 1 }], { duration: 1100, delay: 450, easing: IO }));
      } else a.push(box.animate([{ transform: "scale(1.045)" }, { transform: "none" }], { duration: 1700, easing: OUT }));
      panels.forEach(([p, i, way], k) => {
        const up = way === "u", m = i.animate([{ transform: up ? "skewY(-5deg)" : "skewX(-9deg)" }, { transform: up ? "translateY(-172%) skewY(-5deg)" : "translateX(132%) skewX(-9deg)" }],
          { duration: up ? 1150 : 1350, delay: tall ? 60 : 180 + k * Math.min(240, 1200 / panels.length), easing: IO, fill: "both" });
        m.finished.then(() => p.remove(), () => {});
        if (!tall) return a.push(m);
        m.pause();
        const w = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { w.disconnect(); m.play(); } }, { threshold: .12 }); w.observe(p);
      });
      finish(a).then(flows);
    };
    new IntersectionObserver((es) => {
      live = es[es.length - 1].isIntersecting; run();
      if (live && !seen) { seen = true; reveal(); }
    }, { threshold: .18 }).observe(out);
    if (g.t && matchMedia("(hover:hover) and (pointer:fine)").matches) {
      out.style.transition = "transform .35s cubic-bezier(.16,1,.3,1)";
      out.addEventListener("pointermove", (e) => { const b = out.getBoundingClientRect(); out.style.transform = `perspective(1000px) rotateY(${((e.clientX - b.left) / b.width - .5) * 9}deg) rotateX(${(.5 - (e.clientY - b.top) / b.height) * 7}deg)`; });
      out.addEventListener("pointerleave", () => { out.style.transform = ""; });
    }
  }

  /* ------------------------------------------------------------ story clips (made in EffectCraft, src/motion/) */
  function clip(pic) {
    if (navigator.connection?.saveData) return;
    let v, on = false;
    const go = () => { if (v) on && !still ? v.play().catch(() => {}) : v.pause(); };
    loops.add(go);
    new IntersectionObserver((es) => {
      on = es[es.length - 1].isIntersecting;
      if (on && !v) {
        v = document.createElement("video");
        Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", src: new URL(`motion/${pic.dataset.clip}.mp4`, base).href });
        v.className = "k-clip"; v.setAttribute("aria-hidden", "true"); v.setAttribute("muted", ""); v.tabIndex = -1;
        v.addEventListener("playing", () => pic.classList.add("is-clip"), { once: true });
        pic.append(v);
      }
      go();
    }, { rootMargin: "80px" }).observe(pic);
  }

  /* ------------------------------------------------------------ wire it up */
  const jobs = new Map();
  const see = new IntersectionObserver((es) => {
    let i = 0;
    for (const e of es) {
      if (!e.isIntersecting) continue;
      see.unobserve(e.target);
      const [how, after] = jobs.get(e.target);
      e.target.removeAttribute("data-kin");
      const done = PLAY[how] ? PLAY[how](e.target, how === "rise" || how === "grow" ? Math.min(i++, 6) : 0) : Promise.resolve();
      for (const [s, act] of after) done.then(() => ACT[act](s));
    }
  }, { rootMargin: "0px 0px -9% 0px", threshold: .01 });
  const add = (el, how) => { if (!jobs.has(el)) { jobs.set(el, [how, []]); if (PLAY[how] && how !== "trace") el.setAttribute("data-kin", "wait"); } };

  function start() {
    root.classList.add("kin", "kin-go");
    const night = document.querySelector(".fo-half.is-night .fo-h1");
    $$("main h1, .fo-half .fo-h1").forEach((e) => { if (e.textContent.trim()) add(e, "title"); });
    $$("main h2, .fo-card h3, .fo-slot h3, .life-card h3").forEach((e) => { if (!e.closest("details,.fo-demo")) add(e, "words"); });
    $$("main p").forEach((e) => { if (/\d/.test(e.textContent) && e.textContent.trim().length < 17 && parseFloat(getComputedStyle(e).fontSize) >= 30) add(e, "roll"); });
    $$(".fo-row b, .fo-crow b, .cv-nums b").forEach((e) => add(e, "roll"));
    $$(".cv-lane i").forEach((e) => add(e, "grow"));
    $$(".fo-card, .fo-door, .fo-papers li, .fo-tiles li, .fo-panel, .cv-card, .cv-repos li, .mg-steps li, .life-stops li").forEach((e) => add(e, "rise"));
    $$("main svg").forEach((e) => { if (!e.closest(".fo-pic,.fo-demo,button,nav,a,.fo-open,.wb,[data-up]") && e.getBoundingClientRect().width > 22 && !e.parentElement.closest("svg")) add(e, "trace"); });
    for (const p of PHRASES) {
      const hit = phrase(p); if (!hit) continue;
      const host = hit[0].closest("[data-kin]") || hit[0];
      if (!jobs.has(host)) jobs.set(host, ["", []]);
      jobs.get(host)[1].push(hit);
    }
    for (const el of jobs.keys()) if (el !== night) see.observe(el);
    // Both halves of the opening carry the same title, so they move as one.
    if (night) { const day = document.querySelector(".fo-half.is-day .fo-h1"); const d = jobs.get(day); jobs.delete(night); night.removeAttribute("data-kin"); PLAY.title(night); see.unobserve(day); day.removeAttribute("data-kin"); PLAY.title(day); if (d) jobs.delete(day); }
    $$("main img").forEach((i) => { if (/\.webp/.test(i.currentSrc || i.src) && !i.closest(".fo-open,.fld-band,.fld-ambient")) figure(i); });
    $$("[data-clip]").forEach(clip);
    fillWords();
    // Point at a card and its picture plays again.
    if (matchMedia("(hover:hover)").matches) for (const c of $$(".fo-card")) c.addEventListener("pointerenter", () => {
      const p = c.querySelector(".fo-bars.fo-in-view,.fo-count.fo-in-view,.fo-pic.fo-in-view:not(.fo-sketch)"); if (!p || still) return;
      p.classList.remove("fo-in-view"); void p.offsetWidth; p.classList.add("fo-in-view");
    });
    root.classList.remove("kin-wait");
  }

  // The opening statement inks in as it is read: each word is fully dark well before the middle of the screen.
  function fillWords() {
    const ps = $$(".fo-intro p, .fld-cap b"); if (!ps.length) return;
    const all = ps.map((p) => {
      const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) t.push(w.currentNode);
      const spans = [];
      for (const n of t) { const f = document.createDocumentFragment(); for (const part of n.data.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) f.append(part); else { const s = document.createElement("span"); s.textContent = part; spans.push(s); f.append(s); } } n.replaceWith(f); }
      return [p, spans];
    });
    let q = 0;
    const draw = () => {
      q = 0;
      for (const [p, spans] of all) {
        const b = p.getBoundingClientRect(); if (b.top > innerHeight || b.bottom < 0) { if (b.bottom < 0) for (const s of spans) s.style.opacity = ""; continue; }
        const k = still ? 1 : Math.min(1, Math.max(0, (innerHeight * .97 - b.top) / (innerHeight * .27 + b.height * .75))) * (spans.length + 8);
        spans.forEach((s, i) => { const o = Math.min(1, Math.max(.24, (k - i) / 8)); s.style.opacity = o >= 1 ? "" : o.toFixed(2); });
      }
    };
    const ask = () => { if (!q) q = requestAnimationFrame(draw); };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); loops.add(ask); draw();
  }

  calm.addEventListener("change", () => { if (calm.matches) location.reload(); });
  // Titles are measured letter by letter, so wait for the real font, but never for long.
  Promise.race([document.fonts ? document.fonts.ready : 0, new Promise((r) => setTimeout(r, 900))]).then(() => {
    try { start(); } catch (e) { root.classList.remove("kin-wait", "kin", "kin-go"); for (const x of $$("[data-kin]")) x.removeAttribute("data-kin"); for (const x of $$(".kf-p")) x.remove(); console.error(e); }
  });
});
