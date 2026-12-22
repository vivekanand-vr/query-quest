// The quest map: islands (one per skill level), a trail between worlds, and a details card on hover.
// QuestMap.draw(el, items, { onOpen }) draws into el and redraws itself when el changes width.
// item: { id, title, icon, tagline, keywords, solved, total, xp, unlocked, done, here, after, lockNote, music }
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Worlds that belong to no region here (new ones) get an island of their own at the bottom.
  const REGIONS = [
    { key: "shore", name: "Query Shores", level: "Beginner", ids: [0, 1, 2, 3, 4], decor: "tree", label: [130, 32] },
    { key: "valley", name: "Join Valley", level: "Intermediate", ids: [5, 6, 7, 8], decor: "hill", label: [410, 301] },
    { key: "peaks", name: "Window Peaks", level: "Advanced", ids: [9, 10, 11, 13], decor: "peak", label: [330, 571] },
    { key: "boss", name: "Boss Volcano", level: "Expert", ids: [12], decor: "volcano", label: [810, 571] },
    { key: "music", name: "StreamBeat Isle", level: "Second dataset", ids: [14, 15, 16], decor: "note", label: [1050, 571] },
  ];
  // Wide layout, on a 1200-unit-wide canvas. x scales with the real width, y is in pixels.
  const WIDE = 1200;
  const POS = {
    0: [120, 138], 1: [335, 122], 2: [550, 142], 3: [765, 122], 4: [975, 136],
    5: [1060, 404], 6: [840, 390], 7: [620, 408], 8: [400, 392],
    9: [130, 662], 10: [335, 676], 11: [540, 660], 12: [810, 668], 13: [540, 934],
    14: [1075, 664], 15: [1060, 934], 16: [835, 940],
  };
  // Bends that keep the trail clear of the labels under each world.
  const BENDS = {
    "4-5": [1150, 120, 1190, 330], "5-14": [1200, 430, 1200, 610], "8-9": [250, 390, 130, 500],
    "11-13": [690, 672, 680, 890], "14-15": [1185, 700, 1185, 890],
  };

  const GLYPH = {
    tree: `<path class="g-dark" d="M-1.5 0h3v-5h-3z"/><path class="g-fill" d="M0-26 8-13H4l6 9h-20l6-9h-4z"/>`,
    hill: `<path class="g-fill" d="M-20 0Q-9-22 2 0z"/><path class="g-fill" d="M-6 0Q7-28 20 0z"/><path class="g-line" d="M7-14q4 3 6 8"/>`,
    peak: `<path class="g-fill" d="M-24 0-5-34 5-19 10-25 26 0z"/><path class="g-snow" d="M-5-34-11.500-22.500-7-25-4-20-1-24 1.500-24z"/>`,
    volcano: `<path class="g-smoke" d="M0-46q-8-7 0-13t1-13"/><path class="g-fill" d="M-36 0-9-42H9L36 0z"/><path class="g-lava" d="M-9-42H9L5-32 2-36-1-22-5-33z"/>`,
    note: `<path class="g-line" d="M-6-3v-18l13-4v18"/><circle class="g-fill" cx="-9" cy="-3" r="4"/><circle class="g-fill" cx="4" cy="-7" r="4"/>`,
  };

  // Repeatable "random" numbers, so the scenery stays put between redraws.
  function rng(seed) {
    return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  }

  function layout(items, width) {
    const wide = width >= 860;
    const has = new Set(items.map((w) => w.id));
    const known = new Set(REGIONS.flatMap((r) => r.ids));
    const extra = items.filter((w) => !known.has(w.id)).map((w) => w.id);
    const regions = REGIONS.map((r) => ({ ...r, ids: r.ids.filter((id) => has.has(id)) })).filter((r) => r.ids.length);
    if (extra.length) regions.push({ key: "shore", name: "New Lands", level: "Extra", ids: extra, decor: "tree" });

    const at = {}, k = width / WIDE;
    let height;
    if (wide) {
      for (const w of items) if (POS[w.id]) at[w.id] = [POS[w.id][0] * k, POS[w.id][1]];
      height = 1068;
      extra.forEach((id, i) => { at[id] = [(130 + (i % 5) * 225) * k, 1200 + Math.floor(i / 5) * 230]; });
      if (extra.length) height = 1330 + Math.floor((extra.length - 1) / 5) * 230;
      for (const r of regions) r.at = r.label ? [r.label[0] * k, r.label[1]] : [130 * k, 1106];
    } else {
      // Narrow: one zigzag trail from top to bottom.
      const dx = Math.min(width * 0.24, 170);
      let y = 0, side = -1;
      for (const r of regions) {
        y += 34;
        r.at = [width / 2, y];
        y += 88;
        for (const id of r.ids) { at[id] = [width / 2 + side * dx, y]; side = -side; y += 128; }
        y += 12;
      }
      height = y + 4;
    }
    return { wide, regions, at, height, k };
  }

  function edgesOf(items) {
    const ids = new Set(items.map((w) => w.id));
    return items.map((w, i) => {
      const from = w.after !== undefined ? w.after : i ? items[i - 1].id : null;
      return from !== null && ids.has(from) ? { from, to: w.id, open: w.unlocked } : null;
    }).filter(Boolean);
  }

  function svgHTML(items, L, width) {
    const { at, regions, wide, height, k } = L;
    const f = (n) => n.toFixed(1);
    const rand = rng(77);
    const R = wide ? 186 : 172;

    let waves = "";
    for (let i = 0; i < (width * height) / 16000; i++) {
      waves += `<path d="M${f(rand() * width)} ${f(rand() * height)}q4-5 8 0t8 0"/>`;
    }
    let grid = "";
    for (let x = 120; x < width; x += 120) grid += `M${x} 0V${height}`;
    for (let y = 120; y < height; y += 120) grid += `M0 ${y}H${width}`;

    // An island is a fat line through its worlds; the "coast" filter roughens the edges.
    const shape = (r) => {
      let d = "";
      r.ids.forEach((id, i) => {
        const from = i && id === 13 && at[11] ? 11 : i ? r.ids[i - 1] : null;
        const [x, y] = at[id];
        d += from === null ? `M${f(x)} ${f(y + 20)}h.1` : `M${f(at[from][0])} ${f(at[from][1] + 20)}L${f(x)} ${f(y + 20)}`;
      });
      return d;
    };
    const shapes = regions.map((r) => [r.key, shape(r)]);
    const ring = (cls, extra) => shapes.map(([key, d]) => `<path class="${cls} r-${key}" d="${d}" stroke-width="${R + extra}"/>`).join("");
    const land = ring("shallow", 44) + ring("shallow", 22) + ring("beach", 6) + ring("land", 0) + ring("land-hi", -56) + ring("land-hi", -108);

    let decor = "";
    const put = (key, g, x, y, s) => { decor += `<g class="glyph r-${key}" transform="translate(${f(x)} ${f(y)}) scale(${s.toFixed(2)})">${GLYPH[g]}</g>`; };
    for (const r of regions) {
      if (r.decor === "volcano") {
        const [x, y] = at[r.ids[0]];
        put(r.key, "volcano", x - 56, y - 14, 0.95);
        put(r.key, "peak", x + 60, y + 2, 0.7);
        continue;
      }
      r.ids.forEach((id, i) => {
        const [x, y] = at[id];
        put(r.key, r.decor, x - 54 - rand() * 8, y - 26 - rand() * 12, 0.75 + rand() * 0.25);
        put(r.key, r.decor, x + 50 + rand() * 8, y - 24 - rand() * 14, 0.65 + rand() * 0.3);
        const prev = i && id !== 13 ? at[r.ids[i - 1]] : null;
        if (wide && width > 1080 && prev && Math.abs(prev[1] - y) < 60) {
          const mx = (x + prev[0]) / 2, my = (y + prev[1]) / 2;
          put(r.key, r.decor, mx - 8 + rand() * 16, my + 66 + rand() * 14, 0.7 + rand() * 0.25);
        }
      });
    }

    let trail = "";
    for (const e of edgesOf(items)) {
      const [x1, y1] = at[e.from], [x2, y2] = at[e.to];
      const b = BENDS[`${e.from}-${e.to}`];
      let d;
      if (wide) {
        d = b ? `C${f(b[0] * k)} ${b[1]} ${f(b[2] * k)} ${b[3]} ${f(x2)} ${f(y2)}`
          : `C${f(x1 + (x2 - x1) * 0.35)} ${f(y1 + 26)} ${f(x1 + (x2 - x1) * 0.65)} ${f(y2 - 26)} ${f(x2)} ${f(y2)}`;
      } else {
        if (y2 - y1 > 320 || y2 < y1) continue; // a side trip to a far-away island: its lock note says when it opens
        d = Math.abs(x1 - x2) < 1 ? `C${f(width / 2)} ${f(y1)} ${f(width / 2)} ${f(y2)} ${f(x2)} ${f(y2)}` : `Q${f(x2)} ${f(y1)} ${f(x2)} ${f(y2)}`;
      }
      trail += `<path class="trail-bed" d="M${f(x1)} ${f(y1)}${d}"/><path class="trail${e.open ? " open" : ""}" d="M${f(x1)} ${f(y1)}${d}"/>`;
    }

    const tight = (r) => wide && width < 1180 && (r.key === "boss" || r.key === "music"); // these two sit side by side
    const names = regions.map((r) => `<text class="region" x="${f(r.at[0])}" y="${f(r.at[1])}">${esc(r.name)}${tight(r) ? "" : `<tspan class="region-level" dx="10">${esc(r.level)}</tspan>`}</text>`).join("");
    const compass = wide ? `<g class="compass" transform="translate(${f(170 * k)} 930)"><circle r="46"/><circle r="38"/>
      <path class="c-minor" d="M0 0 22-22 7 0 22 22 0 7-22 22-7 0-22-22 0-7z"/><path class="c-major" d="M0-44 7-7 44 0 7 7 0 44-7 7-44 0-7-7z"/><path class="c-north" d="M0-44 7-7 0 0z"/>
      <text y="-54">N</text></g>` : "";

    return `<svg class="qmap-art" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <defs><filter id="coast" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="8"/><feDisplacementMap in="SourceGraphic" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
      <path class="grid" d="${grid}"/><g class="waves">${waves}</g><g class="isles" filter="url(#coast)">${land}</g>${decor}${trail}${compass}${names}</svg>`;
  }

  const shortTitle = (w) => { const p = w.title.split(": "); return w.music && p[1] ? p[1] : p[0]; };

  function nodeHTML(w, [x, y]) {
    const status = !w.unlocked ? `Locked. ${w.lockNote}` : `${w.solved} of ${w.total} solved`;
    return `<button class="qnode${w.unlocked ? "" : " locked"}${w.done ? " done" : ""}${w.here ? " here" : ""}${w.id === 12 ? " boss" : ""}" data-world="${w.id}"
      style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--p:${w.total ? (w.solved / w.total) * 100 : 0}%" ${w.unlocked ? "" : 'aria-disabled="true"'}
      aria-label="World ${w.id}: ${esc(w.title)}. ${esc(status)}${w.here ? ". You are here" : ""}">
      ${w.here ? `<span class="qhere">You are here</span>` : ""}
      <span class="qmedal"><span class="qface">${root.icon(w.unlocked ? w.icon : "lock", "xl")}</span>${w.done ? `<span class="qcheck">${root.icon("check")}</span>` : ""}</span>
      <span class="qlabel"><b>${esc(shortTitle(w))}</b><span>World ${w.id} · ${w.solved}/${w.total}</span></span></button>`;
  }

  function cardHTML(w, touch) {
    return `<div class="eyebrow">World ${w.id}</div><b class="qcard-title">${esc(w.title)}</b><p>${esc(w.tagline)}</p>
      <div class="chips">${w.keywords.slice(0, 8).map((c) => `<span>${esc(c)}</span>`).join("")}</div>
      <div class="progress${w.done ? " full" : ""}"><div style="width:${w.total ? (w.solved / w.total) * 100 : 0}%"></div></div>
      <div class="meta"><span>${w.solved} / ${w.total} solved</span><span>${w.xp} XP</span></div>
      ${!w.unlocked ? `<div class="qcard-note">${root.icon("lock")}${esc(w.lockNote)}</div>` : touch ? `<div class="qcard-note go">${root.icon("arrow-right")}Tap again to enter</div>` : ""}`;
  }

  function draw(el, items, { onOpen }) {
    let width = 0;
    function render() {
      width = el.clientWidth;
      const L = layout(items, width);
      el.style.height = L.height + "px";
      el.innerHTML = svgHTML(items, L, width) + items.map((w) => nodeHTML(w, L.at[w.id])).join("") + `<div class="qcard hidden"></div>`;
      const card = el.querySelector(".qcard");
      let shown = null, touch = false;
      const hide = () => { shown = null; card.classList.add("hidden"); };
      const show = (w) => {
        if (shown === w.id) return;
        shown = w.id;
        card.innerHTML = cardHTML(w, touch);
        card.classList.remove("hidden");
        const [x, y] = L.at[w.id], cw = card.offsetWidth, ch = card.offsetHeight;
        card.style.left = Math.max(8, Math.min(width - cw - 8, x - cw / 2)) + "px";
        card.style.top = (y - 48 - ch > 8 ? y - 48 - ch : y + 96) + "px";
      };
      el.querySelectorAll(".qnode").forEach((b) => {
        const w = items.find((i) => i.id == b.dataset.world);
        let armed = false; // touch has no hover: the first tap shows the card, the second one enters
        b.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; armed = touch && shown !== w.id; });
        b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { touch = false; show(w); } });
        b.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") hide(); });
        b.addEventListener("focus", () => { if (b.matches(":focus-visible") && !armed) { touch = false; show(w); } });
        b.addEventListener("blur", hide);
        b.addEventListener("click", () => {
          if (armed) { armed = false; show(w); } else onOpen(w.id);
        });
      });
      el.onclick = (e) => { if (!e.target.closest(".qnode")) hide(); };
    }
    render();
    const ro = new ResizeObserver(() => {
      if (!el.isConnected) return ro.disconnect();
      if (el.clientWidth && el.clientWidth !== width) render();
    });
    ro.observe(el);
  }

  root.QuestMap = { draw };
})(window);
