/* =========================================================================
   JOURNEY mechanism: builds a 3D architecture journey from a spec (JSON).
   ?m=journey&spec=hybrid-watsonx-bdc   (spec file: kit/specs/<name>.json,
   made from the YAML spec by tools/spec_to_json.py)

   One driver angle = journey progress. The cycle is split into one phase per
   stage. Components sit on zone platforms; each flow is a pipe with packets
   that travel while its stage is active; the inside of a component is a stack
   of plates that light up in turn (an illustrative sequence, not a timing).
   Items whose status is not "confirmed" are drawn dashed and tagged.
   ========================================================================= */
import { HUES, D2R, mod, smooth, clamp01 } from '../kit.js';

const q = new URLSearchParams(location.search);
let specName = q.get('spec') || 'hybrid-watsonx-bdc';
if (!/^[a-z0-9_-]+$/i.test(specName)) specName = 'hybrid-watsonx-bdc';
const spec = await (await fetch(new URL(`../../specs/${specName}.json`, import.meta.url))).json();

// ---------- layout (pure data, no three.js) ----------
const TYPE_HUE = { request: HUES.blue, identity: HUES.ochre, semantic: HUES.ochre, data: HUES.grey, action: HUES.red };
const TYPE_NAME = { request: 'Request', identity: 'Identity', semantic: 'Meaning (ontology)', data: 'Data', action: 'Action' };
const HEIGHT = { agent: 1.7, core: 2.1, connectivity: 0.9, integration: 1.5, knowledge: 1.5, data: 1.1 };
const CELL = 1.9, GAP = 0.5;

const stages = [...spec.stages].sort((a, b) => a.n - b.n);
const stageIdx = new Map(stages.map((s, i) => [s.n, i]));
const zones = [...spec.zones].sort((a, b) => a.order - b.order);
const compById = new Map(spec.components.map((c) => [c.id, c]));

let cursor = 0, maxDepth = 0;
for (const z of zones) {
  const cs = spec.components.filter((c) => c.zone === z.id);
  z.cols = cs.length > 2 ? 2 : 1;
  z.rows = Math.max(1, Math.ceil(cs.length / z.cols));
  z.w = Math.max(2.4, z.cols * CELL + 0.6);
  z.d = z.rows * CELL + 0.6;
  z.x0 = cursor;
  z.cx = cursor + z.w / 2;
  cursor += z.w + GAP;
  maxDepth = Math.max(maxDepth, z.d);
  cs.forEach((c, i) => {
    const col = i % z.cols, row = Math.floor(i / z.cols);
    c.pos = [z.x0 + 0.3 + (col + 0.5) * CELL - (z.cols === 1 ? (z.w - CELL - 0.6) / 2 * 0 : 0), (row + 0.5) * CELL - (z.rows * CELL) / 2];
    if (z.cols === 1) c.pos[0] = z.cx;
    c.h = c.h ?? HEIGHT[c.layer] ?? 1.3;
    c.size = c.layer === 'connectivity' ? [1.1, 1.1] : [1.4, 1.4];
  });
}
const totalW = cursor - GAP;
for (const z of zones) { z.x0 -= totalW / 2; z.cx -= totalW / 2; }
for (const c of spec.components) c.pos[0] -= totalW / 2;

const flowsByStage = stages.map((s) => spec.flows.filter((f) => f.stage === s.n));
const touches = (f) => new Set([f.from, f.to, ...(f.via || [])]);
const isLive = (st) => (st || 'confirmed') !== 'confirmed';
const phaseColour = (i) => {
  const fs = flowsByStage[i];
  const f = fs.find((x) => x.from !== x.to) || fs[0];
  return TYPE_HUE[f?.type] || HUES.grey;
};
const stageLive = (i) => flowsByStage[i].some((f) => isLive(f.status)) || [...new Set(flowsByStage[i].flatMap((f) => [...touches(f)]))].some((id) => isLive(compById.get(id).status));

const SPAN = Math.max(totalW, maxDepth * 1.5);
const m = spec.meta;

export default {
  id: 'journey',
  meta: {
    pageTitle: m.title,
    fig: m.fig || 'Fig. 01',
    caption: m.caption || 'Architecture journey · 3D',
    title: m.headline || m.title,
    lede: m.lede || '',
    titleBlock: { title: m.shortTitle || m.title, dwg: m.dwg || 'ARCH-01-000' },
    alt: `Interactive 3D architecture journey: ${m.title}`,
    layout: 'sheet',
  },
  cycle: 360,
  start: 4,
  phases: stages.map((s, i) => ({
    name: s.name, nick: s.name.toLowerCase(), list: `${s.n}. ${s.name}`, short: String(s.n), key: s.name,
    color: phaseColour(i), text: s.caption,
  })),
  instances: { count: 1, label: 'Journey', short: 'Journey', offset: [0] },
  driver: {
    inputLabel: 'Journey speed',
    inputHint: 'How fast the journey moves from stage to stage.',
    input: 0.3,
    target: (x) => 6 + 60 * x,
    inputFormat: (x) => `${((6 + 60 * x) / (360 / stages.length)).toFixed(1)} stages/s`,
    inertia: 3,
    degPerSec: (r) => r,
  },
  speeds: [4, 2, 1],
  speed: 2,
  chart: { label: 'Journey chart', note: 'Drag to scrub through the stages.', markers: [] },
  layers: [{ key: 'zones', label: 'Zones', on: true }, { key: 'pipes', label: 'Pipes', on: true }],
  view: {
    target: [0, 0.9, 0], dir: [0.5, 5.2, 10], radius: SPAN * 0.44, radiusFigure: SPAN * 0.46, radiusCompact: SPAN * 0.56,
    minDist: 6, maxDist: SPAN * 4, box: [[-totalW / 2 - 0.6, 0, -maxDepth / 2 - 0.6], [totalW / 2 + 0.6, 2.4, maxDepth / 2 + 0.6]],
  },
  compactCallouts: spec.components.map((_, i) => i + 1),

  build(kit, api) {
    const { state } = api;
    const { THREE, part, ghost, M, toon, stream, ghostLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);
    const N = stages.length;
    const stageDeg = 360 / N;

    // ---- zone platforms + labels ----
    const zoneGroup = new THREE.Group();
    root.add(zoneGroup);
    for (const z of zones) {
      const g = ghost(new THREE.BoxGeometry(z.w, 0.1, z.d));
      g.position.set(z.cx, -0.06, 0);
      zoneGroup.add(g);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96;
      const cx = cv.getContext('2d');
      let px = 44;
      cx.font = `600 ${px}px Geist, system-ui, sans-serif`;
      while (cx.measureText(z.name.toUpperCase()).width > 980 && px > 16) { px -= 2; cx.font = `600 ${px}px Geist, system-ui, sans-serif`; }
      cx.fillStyle = '#4a5568'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(z.name.toUpperCase(), 512, 48);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      sp.scale.set(Math.min(z.w + 0.6, 4.2), (Math.min(z.w + 0.6, 4.2)) * 96 / 1024, 1);
      sp.position.set(z.cx, 0.06, z.d / 2 + 0.38);
      zoneGroup.add(sp);
    }

    // ---- components ----
    const comps = new Map();
    for (const c of spec.components) {
      const g = new THREE.Group();
      g.position.set(c.pos[0], 0, c.pos[1]);
      root.add(g);
      const [w, d] = c.size, h = c.h;
      const live = isLive(c.status);
      g.add(live ? ghost(new THREE.BoxGeometry(w + 0.2, 0.1, d + 0.2).translate(0, 0.05, 0)) : part(new THREE.BoxGeometry(w + 0.2, 0.1, d + 0.2).translate(0, 0.05, 0), M.steel));
      const shell = ghost(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0));
      g.add(shell);
      const aura = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.9, d + 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      aura.position.y = 0.012; g.add(aura);
      const n = Math.max(1, (c.internals || []).length);
      const slot = (h - 0.28) / n, t = Math.min(0.16, slot * 0.62);
      const plates = (c.internals?.length ? c.internals : ['']).map((label, k) => {
        const mat = toon('#eef1f5');
        const p = part(new THREE.BoxGeometry(w - 0.3, t, d - 0.3).translate(0, 0.22 + k * slot + t / 2, 0), mat, { edges: 30 });
        g.add(p);
        return { mat, label };
      });
      comps.set(c.id, { c, g, aura, plates, top: new THREE.Vector3(c.pos[0], h + 0.12, c.pos[1]) });
    }
    const base = new THREE.Color('#eef1f5');

    // ---- flows: pipe + packets ----
    const pipeGroup = new THREE.Group();
    root.add(pipeGroup);
    const flows = spec.flows.map((f) => {
      const a = comps.get(f.from).top, b = comps.get(f.to).top;
      const pts = [];
      if (f.from === f.to) {
        for (let k = 0; k <= 10; k++) { const t = (k / 10) * Math.PI * 2; pts.push(new THREE.Vector3(a.x + Math.cos(t) * 0.5, a.y + 0.45 + Math.sin(t) * 0.12, a.z + Math.sin(t) * 0.5)); }
      } else {
        const chain = [a, ...(f.via || []).map((id) => comps.get(id).top), b];
        pts.push(chain[0].clone());
        for (let k = 1; k < chain.length; k++) {
          const p = chain[k - 1], r = chain[k];
          const mid = p.clone().add(r).multiplyScalar(0.5); mid.y += 0.7 + 0.12 * p.distanceTo(r);
          pts.push(mid, r.clone());
        }
      }
      const colour = new THREE.Color(TYPE_HUE[f.type]);
      const s = stream(pts, colour, { count: f.from === f.to ? 8 : 16, size: 7, parent: root });
      const lineMat = ghostLine.clone(); lineMat.color = colour.clone(); lineMat.opacity = 0.35;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(s.curve.getPoints(80)), lineMat);
      line.computeLineDistances();
      pipeGroup.add(line);
      return { f, s, lineMat, si: stageIdx.get(f.stage), live: isLive(f.status), colour };
    });

    let last = state.theta;
    function pose(theta) {
      let d = theta - last; last = theta;
      d = mod(d + 180, 360) - 180;
      const b = api.bounds();
      const idx = api.phaseOf(state.phi[0]);
      const p = clamp01((mod(state.phi[0], 360) - b[idx]) / ((b[idx + 1] ?? 360) - b[idx]));
      const env = smooth(0, 0.1, p) * (1 - smooth(0.9, 1, p));
      for (const fl of flows) {
        const on = fl.si === idx;
        fl.s.mat.opacity = on ? env : 0;
        fl.lineMat.opacity = on ? 0.9 : 0.28;
        if (on) fl.s.advance((d / stageDeg) * 0.9);
      }
      const active = new Map();   // component id -> colour of the flow touching it
      for (const fl of flows) if (fl.si === idx) for (const id of touches(fl.f)) if (!active.has(id)) active.set(id, fl.colour);
      for (const [id, o] of comps) {
        const col = active.get(id);
        o.aura.material.opacity = col ? 0.32 * env : 0;
        if (col) o.aura.material.color.copy(col);
        const k = col ? Math.min(o.plates.length - 1, Math.floor(p * o.plates.length)) : -1;
        o.plates.forEach((pl, j) => {
          if (!col) pl.mat.color.copy(base);
          else if (j === k) pl.mat.color.copy(col);
          else if (j < k) pl.mat.color.copy(base).lerp(col, 0.4);
          else pl.mat.color.copy(base);
        });
      }
      model.activeIdx = idx; model.activeP = p;
    }

    const model = {
      root, pose, activeIdx: 0, activeP: 0,
      setLayer(key, on) { if (key === 'zones') zoneGroup.visible = on; if (key === 'pipes') pipeGroup.visible = on; },
      callouts: spec.components.map((c, i) => ({
        n: i + 1,
        name: isLive(c.status) ? `${c.name} (to be validated)` : c.name,
        at: (v) => v.set(c.pos[0], c.h + 0.1, c.pos[1]),
      })),
      readouts: [
        { label: 'Stage', value: ({ phase }) => `${stages[phase].n} · ${stages[phase].name}` },
        { label: 'Flow', value: ({ phase }) => flowsByStage[phase].map((f) => f.label).join(' / ') },
        { label: 'Carries', value: ({ phase }) => [...new Set(flowsByStage[phase].map((f) => TYPE_NAME[f.type]))].join(' + ') },
        { label: 'Protocol', value: ({ phase }) => [...new Set(flowsByStage[phase].map((f) => f.protocol).filter(Boolean))].join(' + ') || 'internal' },
        { label: 'Status', value: ({ phase }) => (stageLive(phase) ? { text: 'to be validated', cls: 'hot' } : { text: 'confirmed', cls: 'on' }) },
      ],
    };
    return model;
  },
};
