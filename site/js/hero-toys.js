/* Hero play-therapy toys: Matter.js physics + DOM/SVG rendering.
   Toys rest along the bottom of the hero and can be dragged and tossed. */
(() => {
  const hero = document.querySelector('.hero');
  const layer = hero && hero.querySelector('.toys');
  if (!layer || !window.Matter) return;

  const { Engine, Bodies, Body, Composite, Constraint, Vertices, Sleeping, Events } = Matter;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const C = {
    terracotta: '#C2654A', ochre: '#D6A24A', sage: '#8EA58C', blue: '#6E8EA5',
    blush: '#E2B4A2', ink: '#2C3B38', wood: '#D9BB91', woodDark: '#B88C5F', cream: '#EFE3CC'
  };
  const shade = (hex, amt) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('');
  };

  /* ---------- Toy library ----------
     Each factory returns { w, h, shape, svg, opts }. shape: rect | circle | verts */
  const grain = (w, h, col) => {
    let p = '';
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i + (i % 2 ? 2 : -2);
      p += `<path d="M${w * 0.08} ${y} C ${w * 0.35} ${y - 4}, ${w * 0.6} ${y + 4}, ${w * 0.92} ${y - 1}" stroke="${col}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".45"/>`;
    }
    return p;
  };

  const toys = {
    cube: (s, c) => ({
      w: s, h: s, shape: 'rect', chamfer: s * 0.12,
      svg: `<rect x="0" y="0" width="${s}" height="${s}" rx="${s * 0.12}" fill="${c}"/>
            <rect x="${s * 0.17}" y="${s * 0.17}" width="${s * 0.66}" height="${s * 0.66}" rx="${s * 0.07}" fill="none" stroke="${shade(c, -0.1)}" stroke-width="2"/>
            <path d="M${s * 0.16} ${s * 0.07} H${s * 0.7}" stroke="#fff" stroke-opacity=".3" stroke-width="2.5" stroke-linecap="round"/>`
    }),
    plank: (w, h, c) => ({
      w, h, shape: 'rect', chamfer: h * 0.18,
      svg: `<rect width="${w}" height="${h}" rx="${h * 0.18}" fill="${c}"/>${grain(w, h, shade(c, -0.14))}`
    }),
    cylinder: (w, h, c) => ({
      w, h, shape: 'rect', chamfer: w * 0.18,
      svg: `<rect width="${w}" height="${h}" rx="${w * 0.18}" fill="${c}"/>
            <ellipse cx="${w / 2}" cy="${w * 0.2}" rx="${w / 2 - 1}" ry="${w * 0.17}" fill="${shade(c, 0.08)}"/>
            <path d="M${w * 0.2} ${h * 0.35} V${h * 0.85}" stroke="#fff" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/>`
    }),
    triangle: (w, h, c) => ({
      w, h, shape: 'verts', verts: [{ x: w / 2, y: 0 }, { x: w, y: h }, { x: 0, y: h }],
      svg: `<path d="M${w / 2} 2 L${w - 1} ${h - 1} H1 Z" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
            <path d="M${w / 2} ${h * 0.34} L${w * 0.74} ${h * 0.82} H${w * 0.26} Z" fill="none" stroke="${shade(c, -0.1)}" stroke-width="2" stroke-linejoin="round"/>`
    }),
    arch: (w, h, c) => {
      const r = Math.min(w * 0.27, h * 0.62);
      return {
        w, h, shape: 'rect', chamfer: 6,
        svg: `<path d="M0 ${h} V8 Q0 0 8 0 H${w - 8} Q${w} 0 ${w} 8 V${h} H${w / 2 + r} A${r} ${r} 0 0 0 ${w / 2 - r} ${h} Z" fill="${c}"/>
              <path d="M10 6 H${w * 0.55}" stroke="#fff" stroke-opacity=".28" stroke-width="2.5" stroke-linecap="round"/>`
      };
    },
    ball: (r, c) => ({
      w: r * 2, h: r * 2, shape: 'circle', r,
      svg: `<circle cx="${r}" cy="${r}" r="${r}" fill="${c}"/>
            <path d="M${r * 0.45} ${r * 0.75} A ${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.95} ${r * 0.38}" stroke="#fff" stroke-opacity=".4" stroke-width="${Math.max(2, r * 0.13)}" fill="none" stroke-linecap="round"/>`,
      opts: { restitution: 0.45 }
    }),
    ring: (r, c) => {
      const t = r * 0.42;
      return {
        w: r * 2, h: r * 2, shape: 'circle', r,
        svg: `<circle cx="${r}" cy="${r}" r="${r - t / 2}" fill="none" stroke="${c}" stroke-width="${t}"/>
              <circle cx="${r}" cy="${r}" r="${r - t / 2}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2" stroke-dasharray="${r * 0.9} ${r * 9}" transform="rotate(200 ${r} ${r})"/>`,
        opts: { restitution: 0.3 }
      };
    },
    rainbow: (r, c1, c2, c3) => {
      const w = r * 2, h = r, n = 18, verts = [];
      for (let i = 0; i <= n; i++) {
        const a = Math.PI + (Math.PI * i) / n;
        verts.push({ x: r + Math.cos(a) * r, y: h + Math.sin(a) * r });
      }
      const band = (rr, col) => `<path d="M${r - rr} ${h} A${rr} ${rr} 0 0 1 ${r + rr} ${h} Z" fill="${col}"/>`;
      return {
        w, h, shape: 'verts', verts,
        svg: band(r, c1) + band(r * 0.68, c2) + band(r * 0.36, c3)
      };
    },
    // Peg doll: the "family figures" used in play therapy
    peg: (w, h, body, head = C.wood) => {
      const hr = w * 0.44;
      return {
        w, h, shape: 'rect', chamfer: w * 0.45,
        svg: `<rect x="0" y="${hr * 1.5}" width="${w}" height="${h - hr * 1.5}" rx="${w * 0.45}" fill="${body}"/>
              <rect x="${w * 0.18}" y="${hr * 1.55}" width="${w * 0.64}" height="${hr * 0.9}" rx="${hr * 0.3}" fill="${head}"/>
              <circle cx="${w / 2}" cy="${hr + 1}" r="${hr}" fill="${head}"/>
              <path d="M${w * 0.22} ${h * 0.55} V${h * 0.82}" stroke="#fff" stroke-opacity=".22" stroke-width="2.5" stroke-linecap="round"/>`
      };
    }
  };

  /* ---------- Scene composition ----------
     Most toys live in the toy chest (and spill over its rim); a few big ones lie around. */
  function buildScene(W) {
    const k = W < 600 ? 1.3 : W < 1000 ? 1.45 : W < 1300 ? 1.75 : 2;
    const s = (v) => Math.round(v * k);
    const T = {
      arch: () => toys.arch(s(124), s(66), C.sage),
      cubeT: () => toys.cube(s(60), C.terracotta),
      cubeO: () => toys.cube(s(52), C.ochre),
      pegInk: () => toys.peg(s(34), s(92), C.ink),
      pegTer: () => toys.peg(s(31), s(84), C.terracotta),
      pegOch: () => toys.peg(s(26), s(60), C.ochre),
      ballB: () => toys.ball(s(27), C.blue),
      ballO: () => toys.ball(s(20), C.ochre),
      tri: () => toys.triangle(s(70), s(60), C.blush),
      rainbow: () => toys.rainbow(s(64), C.blue, C.cream, C.terracotta),
      plank: () => toys.plank(s(140), s(30), C.wood),
      cyl: () => toys.cylinder(s(42), s(80), C.blue),
      ring: () => toys.ring(s(30), C.terracotta)
    };
    const pick = (names) => names.map((n) => T[n]());
    // Most toys rest in the chest; a few lie on the floor beside it (out: [name, distance left of the chest, angle]).
    const lay = (list) => list.map(([n, d, a]) => ({ spec: T[n](), d: s(d), a }));
    if (W < 600) return { inBox: pick(['cubeT', 'ring', 'pegInk', 'pegOch']), out: lay([['ballB', 34, 0]]) };
    if (W < 1000) return { inBox: pick(['rainbow', 'cyl', 'arch', 'ring', 'cubeT', 'pegInk']), out: lay([['ballB', 40, 0], ['pegTer', 125, Math.PI / 2]]) };
    return {
      inBox: pick(['rainbow', 'plank', 'arch', 'cyl', 'ring', 'cubeT', 'pegTer', 'pegInk']),
      out: lay([['ballB', 40, 0], ['cubeO', 115, 0.12], ['tri', 195, 0], ['pegOch', 265, Math.PI / 2]])
    };
  }

  // Deterministic randomness so the first view always looks composed.
  let seed = 11;
  const rand = () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- Physics world ---------- */
  const engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = 1.1;
  const world = engine.world;

  let W = layer.clientWidth, H = layer.clientHeight;
  const T = 400, L = 20000;
  const wallOpts = { isStatic: true, friction: 0.8, restitution: 0.1 };
  const floor = Bodies.rectangle(W / 2, H + T / 2, L, T, wallOpts);
  const ceiling = Bodies.rectangle(W / 2, -T / 2, L, T, wallOpts);
  const left = Bodies.rectangle(-T / 2, H / 2, T, L, wallOpts);
  const right = Bodies.rectangle(W + T / 2, H / 2, T, L, wallOpts);
  Composite.add(world, [floor, ceiling, left, right]);

  /* ---------- Logo: a solid object the toys bump into ----------
     A static body sits exactly over the logo in the menu; a hit knocks it and makes it wobble. */
  const brandEl = hero.querySelector('.brand-name');
  let logoBody = null, logoAnim = null;
  function placeLogo() {
    if (!brandEl || !brandEl.offsetWidth) return;
    const r = brandEl.getBoundingClientRect(), l = layer.getBoundingClientRect();
    // centre from the box (unchanged by the wobble), size from the unrotated element
    const x = r.left - l.left + r.width / 2, y = r.top - l.top + r.height / 2;
    if (logoBody) Composite.remove(world, logoBody);
    logoBody = Bodies.rectangle(x, y, brandEl.offsetWidth, brandEl.offsetHeight, { isStatic: true, friction: 0.5, restitution: 0.35 });
    Composite.add(world, logoBody);
  }
  function wobbleLogo(force, dir) {
    if (!brandEl || reduceMotion || !brandEl.animate) return;
    const a = (1.5 + force * 5) * dir, n = dir * (1 + force * 3);
    if (logoAnim) logoAnim.cancel();
    logoAnim = brandEl.animate([
      { transform: 'none' },
      { transform: `translateX(${n}px) rotate(${a}deg)` },
      { transform: `rotate(${-a * 0.55}deg)` },
      { transform: `rotate(${a * 0.25}deg)` },
      { transform: `rotate(${-a * 0.1}deg)` },
      { transform: 'none' }
    ], { duration: 700, easing: 'ease-out' });
  }
  if (brandEl) new ResizeObserver(() => placeLogo()).observe(brandEl);

  const items = [];

  /* ---------- Toy chest ----------
     back: open lid + visible interior, drawn BEHIND the toys
     front: the chest's front face, drawn IN FRONT of the toys (clicks pass through)
     physics: two static side walls; the hero floor is the chest floor */
  const chestBack = document.createElement('div');
  const chestFront = document.createElement('div');
  chestBack.className = 'chest chest-back';
  chestFront.className = 'chest chest-front';
  chestBack.setAttribute('aria-hidden', 'true');
  chestFront.setAttribute('aria-hidden', 'true');
  hero.insertBefore(chestBack, layer);
  hero.appendChild(chestFront);
  let box = null, boxWalls = [];

  const WOOD = '#CFA676', WOOD_D = '#B48455', INSIDE = '#7C5A3B';

  function boxGeom() {
    const w = W < 600 ? 250 : W < 1000 ? 400 : W < 1300 ? 500 : 600;
    const h = Math.round(w * (W < 600 ? 0.24 : 0.28));
    const post = Math.round(w * 0.045);
    const x = W - (W < 600 ? 10 : Math.max(16, Math.min(W * 0.05, 80))) - w / 2;
    const depth = Math.round(h * 0.14), lid = Math.round(h * 0.42);
    return { w, h, post, x, depth, lid, left: x - w / 2, right: x + w / 2, top: H - h };
  }

  function planks(w, y0, y1, n, base) {
    let out = '';
    const ph = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const y = y0 + ph * i;
      out += `<rect x="0" y="${y}" width="${w}" height="${ph}" fill="${shade(base, i % 2 ? -0.025 : 0.015)}"/>`;
      out += `<path d="M${w * 0.06} ${y + ph * 0.45} C ${w * 0.3} ${y + ph * 0.3}, ${w * 0.55} ${y + ph * 0.62}, ${w * 0.94} ${y + ph * 0.42}" stroke="${shade(base, -0.12)}" stroke-width="1.2" fill="none" opacity=".45"/>`;
      if (i) out += `<path d="M0 ${y} H${w}" stroke="${shade(base, -0.2)}" stroke-width="1.6" opacity=".55"/>`;
    }
    return out;
  }

  function frontSVG({ w, h, post }) {
    const lip = Math.round(h * 0.1);
    const hw = w * 0.17, hh = h * 0.1, hy = h * 0.27;
    return `<svg viewBox="-6 -4 ${w + 12} ${h + 4}" width="${w + 12}" height="${h + 4}" xmlns="http://www.w3.org/2000/svg">
      <clipPath id="cf"><rect x="0" y="0" width="${w}" height="${h}" rx="5"/></clipPath>
      <g clip-path="url(#cf)">
        ${planks(w, 0, h, 3, WOOD)}
        <rect x="0" y="${h - h * 0.07}" width="${w}" height="${h * 0.07}" fill="${shade(WOOD, -0.14)}"/>
        <rect x="0" y="0" width="${post}" height="${h}" fill="${WOOD_D}"/>
        <rect x="${w - post}" y="0" width="${post}" height="${h}" fill="${WOOD_D}"/>
        <rect x="${post}" y="0" width="2" height="${h}" fill="#000" opacity=".08"/>
        <rect x="${w - post - 2}" y="0" width="2" height="${h}" fill="#000" opacity=".08"/>
      </g>
      <rect x="${w / 2 - hw / 2}" y="${hy}" width="${hw}" height="${hh}" rx="${hh / 2}" fill="${INSIDE}"/>
      <rect x="${w / 2 - hw / 2}" y="${hy}" width="${hw}" height="${hh * 0.45}" rx="${hh * 0.22}" fill="#000" opacity=".22"/>
      <rect x="-6" y="-4" width="${w + 12}" height="${lip}" rx="4" fill="${shade(WOOD, 0.05)}"/>
      <rect x="-6" y="${lip - 6}" width="${w + 12}" height="2" fill="#000" opacity=".1"/>
    </svg>`;
  }

  function backSVG({ w, depth, lid, post }) {
    const H2 = lid + depth + 10, lidW = w * 0.94, lx = (w - lidW) / 2;
    const hinge = (x) => `<rect x="${x}" y="${lid - 10}" width="${w * 0.07}" height="14" rx="3" fill="#6E5236"/>`;
    return `<svg viewBox="0 0 ${w} ${H2}" width="${w}" height="${H2}" xmlns="http://www.w3.org/2000/svg">
      <g>
        <rect x="${lx}" y="0" width="${lidW}" height="${lid}" rx="6" fill="${shade(WOOD, -0.06)}"/>
        <path d="M${lx + 8} ${lid * 0.5} H${lx + lidW - 8}" stroke="${shade(WOOD, -0.22)}" stroke-width="1.6" opacity=".5"/>
        <rect x="${lx + 10}" y="${lid * 0.18}" width="${lidW - 20}" height="${lid * 0.64}" rx="4" fill="none" stroke="${shade(WOOD, -0.18)}" stroke-width="2" opacity=".55"/>
        ${hinge(w * 0.2)}${hinge(w * 0.73)}
      </g>
      <rect x="0" y="${lid}" width="${w}" height="${depth + 10}" fill="${shade(WOOD, -0.02)}"/>
      <rect x="${post * 0.7}" y="${lid + 5}" width="${w - post * 1.4}" height="${depth + 5}" fill="${INSIDE}"/>
      <rect x="${post * 0.7}" y="${lid + 5}" width="${w - post * 1.4}" height="5" fill="#000" opacity=".18"/>
    </svg>`;
  }

  function placeBox() {
    const g = boxGeom();
    if (boxWalls.length) Composite.remove(world, boxWalls);
    const o = { isStatic: true, friction: 0.7, restitution: 0.05, chamfer: { radius: g.post / 2 } };
    boxWalls = [
      Bodies.rectangle(g.left + g.post / 2, H - g.h / 2, g.post, g.h, o),
      Bodies.rectangle(g.right - g.post / 2, H - g.h / 2, g.post, g.h, o)
    ];
    Composite.add(world, boxWalls);
    if (!box || box.w !== g.w) {
      chestFront.innerHTML = frontSVG(g);
      chestBack.innerHTML = backSVG(g);
    }
    chestFront.style.transform = `translate(${g.left - 6}px, ${g.top - 4}px)`;
    chestBack.style.transform = `translate(${g.left}px, ${g.top - g.depth - g.lid}px)`;
    box = g;
  }

  function makeToy(spec, x, y, angle) {
    const base = {
      friction: 0.6, frictionAir: 0.012, frictionStatic: 0.9,
      restitution: 0.18, density: 0.0016, sleepThreshold: 40, ...(spec.opts || {})
    };
    let body, off = { x: 0, y: 0 };
    if (spec.shape === 'circle') body = Bodies.circle(x, y, spec.r, base);
    else if (spec.shape === 'verts') {
      const c = Vertices.centre(spec.verts);
      off = { x: c.x - spec.w / 2, y: c.y - spec.h / 2 };
      body = Bodies.fromVertices(x, y, [spec.verts], base);
    } else body = Bodies.rectangle(x, y, spec.w, spec.h, { ...base, chamfer: { radius: spec.chamfer || 0 } });
    Body.setAngle(body, angle);

    const el = document.createElement('div');
    el.className = 'toy';
    el.style.width = spec.w + 'px';
    el.style.height = spec.h + 'px';
    const ox = spec.w / 2 + off.x, oy = spec.h / 2 + off.y;
    el.style.transformOrigin = `${ox}px ${oy}px`;
    el.innerHTML = `<svg viewBox="0 0 ${spec.w} ${spec.h}" xmlns="http://www.w3.org/2000/svg">${spec.svg}</svg>`;
    layer.appendChild(el);

    const item = { body, el, ox, oy, live: false };
    el.addEventListener('pointerdown', (e) => item.live && startDrag(e, item));
    items.push(item);
    return item;
  }

  // Add a toy to the world, nudging it upward until it doesn't overlap anything.
  function release(item, tries = 0) {
    const others = Composite.allBodies(world);
    const hit = Matter.Query.collides(item.body, others).length > 0;
    const topY = item.body.bounds.min.y;
    if (hit && tries < 12 && topY > 40) {
      Body.translate(item.body, { x: 0, y: -45 });
      return release(item, tries + 1);
    }
    if (hit && tries < 40) {
      // Stuck against something static (a chest wall)? Shift sideways toward the chest centre and retry.
      if (box) Body.translate(item.body, { x: Math.sign(box.x - item.body.position.x) * 12, y: 0 });
      setTimeout(() => release(item, tries + 1), 120);
      return;
    }
    Composite.add(world, item.body);
    item.live = true;
    item.el.classList.add('is-in');
    wake();
  }

  function render() {
    for (const it of items) {
      const p = it.body.position;
      it.el.style.transform = `translate(${(p.x - it.ox).toFixed(2)}px, ${(p.y - it.oy).toFixed(2)}px) rotate(${it.body.angle.toFixed(4)}rad)`;
    }
  }

  /* ---------- Spawn ----------
     The scene is settled before it is shown: toys are dropped into the chest one by one and the
     physics runs silently, so the first frame already shows a full chest with a few toys outside. */
  let muted = false;
  function spawn() {
    const { inBox, out } = buildScene(W);
    const all = [];
    const inLeft = box.left + box.post, inRight = box.right - box.post;
    inBox.forEach((spec, i) => {
      const hw = Math.max(spec.w, spec.h) / 2; // rotated toys can reach their full length sideways
      const lo = inLeft + hw + 4, hi = inRight - hw - 4;
      const x = lo < hi ? lo + (hi - lo) * ((i * 0.61 + rand() * 0.2) % 1) : box.x;
      all.push({ spec, x, y: box.top - Math.max(spec.w, spec.h) / 2 - 30, a: (rand() - 0.5) * 1.2 });
    });
    out.forEach(({ spec, d, a }) => {
      const half = (Math.abs(Math.cos(a)) * spec.w + Math.abs(Math.sin(a)) * spec.h) / 2;
      all.push({ spec, x: Math.max(half + 6, box.left - d), y: H - spec.h - 10, a });
    });

    // Each toy gets its own note of a pentatonic scale (any mix sounds pleasant): biggest = lowest.
    const order = all.map((q, i) => i).sort((p, q) => all[q].spec.w * all[q].spec.h - all[p].spec.w * all[p].spec.h);
    order.forEach((qi, rank) => { all[qi].tone = NOTES[Math.min(rank, NOTES.length - 1)]; });

    muted = true;
    for (const q of all) {
      const it = makeToy(q.spec, q.x, q.y, q.a);
      it.body.plugin.tone = { f: q.tone, kind: q.spec.shape };
      release(it);
      for (let i = 0; i < 45; i++) Engine.update(engine, STEP);
    }
    for (let i = 0; i < 400; i++) Engine.update(engine, STEP);
    muted = false;
    render();
    if (!reduceMotion) setTimeout(wiggle, 700);
  }

  // A small hop through the toys, left to right, so visitors notice they can be picked up.
  function wiggle() {
    const live = items.filter((it) => it.live).sort((p, q) => p.body.position.x - q.body.position.x);
    live.forEach((it, i) => setTimeout(() => {
      if (drag) return;
      const b = it.body;
      Sleeping.set(b, false);
      Body.setVelocity(b, { x: (rand() - 0.5) * 0.8, y: -(3.2 + rand() * 1.6) });
      Body.setAngularVelocity(b, (rand() - 0.5) * 0.06);
      wake();
    }, i * 90));
  }

  /* ---------- Drag & toss ---------- */
  let drag = null;
  const toLocal = (e) => {
    const r = layer.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function startDrag(e, item) {
    if (drag || (e.button !== undefined && e.button !== 0)) return;
    e.preventDefault();
    const p = toLocal(e);
    const b = item.body;
    Sleeping.set(b, false);
    const constraint = Constraint.create({
      pointA: p, bodyB: b,
      pointB: { x: p.x - b.position.x, y: p.y - b.position.y },
      stiffness: 0.2, damping: 0.08, length: 0
    });
    Composite.add(world, constraint);
    drag = { item, constraint, id: e.pointerId };
    pristine = false;
    item.el.setPointerCapture(e.pointerId);
    layer.classList.add('is-dragging');
    document.documentElement.classList.add('is-grabbing');
    wake();
  }

  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.constraint.pointA = toLocal(e);
    Sleeping.set(drag.item.body, false);
  }

  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    Composite.remove(world, drag.constraint);
    layer.classList.remove('is-dragging');
    document.documentElement.classList.remove('is-grabbing');
    drag = null;
  }

  window.addEventListener('pointermove', moveDrag, { passive: true });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', () => endDrag());

  // Keep things sane: cap speeds (no tunnelling through walls) and rescue escapees.
  const MAX_V = 40, MAX_W = 0.4;
  Events.on(engine, 'beforeUpdate', () => {
    for (const { body: b, live } of items) {
      if (!live) continue;
      const v = b.velocity, sp = Math.hypot(v.x, v.y);
      if (sp > MAX_V) Body.setVelocity(b, { x: (v.x / sp) * MAX_V, y: (v.y / sp) * MAX_V });
      if (Math.abs(b.angularVelocity) > MAX_W) Body.setAngularVelocity(b, Math.sign(b.angularVelocity) * MAX_W);
      const p = b.position;
      if (p.x < -50 || p.x > W + 50 || p.y > H + 50 || p.y < -50) {
        Body.setPosition(b, { x: Math.min(Math.max(p.x, 80), W - 80), y: Math.min(H - 150, Math.max(80, p.y)) });
        Body.setVelocity(b, { x: 0, y: 0 });
      }
    }
  });

  /* ---------- Sound: wooden knocks, one note per toy ----------
     Synthesised with Web Audio (no files). Each toy has its own note of a pentatonic scale,
     so any run of knocks sounds like a little wooden xylophone. Landing in the chest or on the
     floor adds that surface's low thud. Browsers only allow audio once the visitor has interacted
     with the site: if they already have, the opening drop is heard; if not, sound starts on the first touch. */
  // E4 G4 A4 C5 D5 E5 G5 A5 C6 D6 E6 G6
  const NOTES = [330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  // Partial ratio + decay per shape: blocks are hollow and woody, balls and rings rounder.
  const TIMBRE = { rect: [2.76, 0.4, 0.1], verts: [3.1, 0.35, 0.09], circle: [2.0, 0.18, 0.13] };
  let actx = null, noise = null;
  const lastKnock = new WeakMap();
  function unlockAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actx) {
      actx = new AC();
      noise = actx.createBuffer(1, Math.round(actx.sampleRate * 0.05), actx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
  }
  unlockAudio(); // works straight away if the browser already allows sound here
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio);

  function tone(o, freq, amp, dur, t, out) {
    const g = actx.createGain();
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + dur);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // Spring "boing": a triangle wave gliding down with a fast vibrato
  function boing(out, t) {
    const o = actx.createOscillator(), g = actx.createGain(), lfo = actx.createOscillator(), lg = actx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.4);
    lfo.frequency.value = 14; lg.gain.value = 60;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(out);
    o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5);
  }

  // note: { f, kind } of the toy; force: 0..1; surface: 'chest' | 'floor' | 'logo' | null
  function knock(note, force, surface) {
    if (!actx || actx.state !== 'running') return;
    const t = actx.currentTime;
    const f = note.f * (0.99 + Math.random() * 0.02);
    const [ratio, amp2, dur] = TIMBRE[note.kind] || TIMBRE.rect;
    const out = actx.createGain();
    out.gain.value = 0.05 + force * 0.2;
    out.connect(actx.destination);

    // The logo answers with its own "boing" (a wobbling spring) instead of the toy's note
    if (surface === 'logo') { boing(out, t); return; }

    tone(actx.createOscillator(), f, 1, dur, t, out);
    tone(actx.createOscillator(), f * ratio, amp2, dur * 0.4, t, out);
    // The surface it lands on: the chest booms like a hollow box, the floor is a short dull thud
    if (surface === 'chest') tone(actx.createOscillator(), 150, 0.9, 0.16, t, out);
    if (surface === 'floor') tone(actx.createOscillator(), 105, 0.6, 0.07, t, out);
    // Click of the contact: short filtered noise
    const n = actx.createBufferSource(), bp = actx.createBiquadFilter(), ng = actx.createGain();
    n.buffer = noise;
    bp.type = 'bandpass'; bp.frequency.value = Math.min(5000, f * 3); bp.Q.value = 1.2;
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    n.connect(bp).connect(ng).connect(out);
    n.start(t);
  }

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    if (muted) return;
    const audio = actx && actx.state === 'running';
    const now = performance.now();
    let played = 0;
    for (const p of pairs) {
      if (played >= 3) break;
      const a = p.bodyA.parent, b = p.bodyB.parent, nrm = p.collision.normal;
      const rv = Math.abs((a.velocity.x - b.velocity.x) * nrm.x + (a.velocity.y - b.velocity.y) * nrm.y);
      if (rv < 2.2) continue;
      // The faster toy sings its note
      const sa = a.isStatic ? -1 : a.speed, sb = b.isStatic ? -1 : b.speed;
      const toy = sa >= sb ? a : b, other = toy === a ? b : a;
      if (!toy.plugin.tone) continue;
      if (other === logoBody) wobbleLogo(Math.min(1, (rv - 2.2) / 14), toy.position.x < logoBody.position.x ? 1 : -1);
      if (!audio) continue;
      if (now - (lastKnock.get(toy) || 0) < 90) continue;
      lastKnock.set(toy, now);
      // Inside the chest the floor is the chest bottom
      const inChest = box && toy.position.x > box.left && toy.position.x < box.right;
      const surface = other === logoBody ? 'logo' : boxWalls.includes(other) ? 'chest' : other === floor ? (inChest ? 'chest' : 'floor') : null;
      knock(toy.plugin.tone, Math.min(1, (rv - 2.2) / 14), surface);
      played++;
    }
  });

  /* ---------- Resize ---------- */
  // Until a toy is touched the composition moves as one piece with the chest (e.g. the hero grows
  // once fonts load), so nothing visibly drops.
  let spawned = false, pristine = true;
  function layout() {
    const nW = layer.clientWidth, nH = layer.clientHeight;
    if (nW === W && nH === H) return;
    const oldH = H, oldX = box ? box.x : 0;
    W = nW; H = nH;
    Body.setPosition(floor, { x: W / 2, y: H + T / 2 });
    Body.setPosition(ceiling, { x: W / 2, y: -T / 2 });
    Body.setPosition(right, { x: W + T / 2, y: H / 2 });
    placeLogo();
    if (!spawned) return;
    placeBox();
    if (pristine) {
      muted = true;
      const d = { x: box.x - oldX, y: H - oldH };
      for (const { body: b, live } of items) if (live) Body.translate(b, d);
      for (let i = 0; i < 60; i++) Engine.update(engine, STEP);
      muted = false;
      render();
    }
    for (const { body: b, live } of items) {
      if (!live) continue;
      Sleeping.set(b, false);
      // A toy caught inside a moved chest wall gets lifted out.
      if (Matter.Query.collides(b, boxWalls).length) Body.setPosition(b, { x: b.position.x, y: box.top - 120 });
    }
    wake();
  }

  /* ---------- Loop (paused when hero is off-screen or everything rests) ---------- */
  const STEP = 1000 / 60;
  let running = false, visible = true, last = 0, acc = 0, rafId = 0;

  function frame(t) {
    if (!running) return;
    const dt = Math.min(64, t - (last || t));
    last = t; acc += dt;
    while (acc >= STEP) { Engine.update(engine, STEP); acc -= STEP; }
    render();
    const settled = !drag && items.every((it) => it.live && it.body.isSleeping);
    if (settled) { running = false; return; }
    rafId = requestAnimationFrame(frame);
  }
  function wake() {
    if (running || !visible || document.hidden) return;
    running = true; last = 0; acc = 0;
    rafId = requestAnimationFrame(frame);
  }
  function sleep() { running = false; cancelAnimationFrame(rafId); }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? wake() : sleep();
  }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));

  // Spawn once the hero has a real size (it may be laid out late or hidden at load).
  const trySpawn = () => {
    if (spawned) { layout(); return; }
    W = layer.clientWidth; H = layer.clientHeight;
    if (W < 200 || H < 300) return;
    spawned = true;
    Body.setPosition(floor, { x: W / 2, y: H + T / 2 });
    Body.setPosition(right, { x: W + T / 2, y: H / 2 });
    placeLogo();
    placeBox();
    spawn();
    wake();
  };
  new ResizeObserver(trySpawn).observe(layer);
  trySpawn();
})();

