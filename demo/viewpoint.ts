/**
 * Viewpoint mode demo: compare viewpointMode "constant" and "grid" on one map.
 *
 * - recommendViewpointMode() result and its statistics
 * - per-location viewpoint coefficients (s, theta) from getViewpointCoefficients()
 * - round trip viewpoint2Mercs() -> mercs2Viewpoint() at points on the paper
 */

import { MapTransform, recommendViewpointMode, VIEWPOINT_ROTATION_THRESHOLD_DEG, VIEWPOINT_SCALE_RATIO_THRESHOLD } from "../src/index.ts";
import type { Compiled, TinSurfaceData, ViewpointMode, ViewpointCoefficients } from "../src/index.ts";

type Pos = [number, number];

const MAPS = [
  { label: "延岡 1932（本図・場所による歪みが大きい）", key: "1932_nobeoka_v3" },
  { label: "館林城下町", key: "tatebayashi_kaei_jokamachi_v3" },
  { label: "館林城", key: "tatebayashi_castle_akimoto_v3" },
  { label: "銀座", key: "miesan_ginza_map_v3" },
  { label: "伏見城", key: "fushimijo_maplat_v3" },
  { label: "奈良町（鳥瞰図）", key: "naramachi_yasui_revised_v3" },
];
const MODES: ViewpointMode[] = ["constant", "grid"];
const SIZE: [number, number] = [800, 600];
const SAMPLES = 14;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const mapSelect = $<HTMLSelectElement>("map-select");
const exagSelect = $<HTMLSelectElement>("exag");
const statusEl = $<HTMLSpanElement>("status");
const rangeSelect = $<HTMLSelectElement>("range");
let loadGeneration = 0;

interface Loaded {
  compiled: Compiled;
  wh: Pos;
  transforms: Record<ViewpointMode, MapTransform>;
  base: ViewpointCoefficients;
  probes: Pos[];
  hull: Pos[];
}
let state: Loaded | null = null;

for (const m of MAPS) {
  const o = document.createElement("option");
  o.value = m.key; o.textContent = m.label;
  mapSelect.appendChild(o);
}
const initial = new URLSearchParams(location.search).get("map");
if (initial && MAPS.some(m => m.key === initial)) mapSelect.value = initial;

function deg(rad: number): number { return (rad * 180) / Math.PI; }
function wrapDeg(d: number): number { return ((d + 540) % 360) - 180; }

function scaleColor(ratio: number): string {
  const t = Math.max(-1, Math.min(1, (ratio - 1) / Number(rangeSelect.value)));
  const lerp = (a: number, b: number, u: number) => Math.round(a + (b - a) * u);
  const [r, g, b] = t < 0
    ? [lerp(244, 43, -t), lerp(244, 108, -t), lerp(244, 214, -t)]
    : [lerp(244, 214, t), lerp(244, 64, t), lerp(244, 43, t)];
  return `rgb(${r},${g},${b})`;
}

/** Convex hull (monotone chain) of the GCP paper coordinates */
function convexHull(points: Pos[]): Pos[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: Pos, a: Pos, b: Pos) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pos[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pos[] = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

async function load(key: string): Promise<void> {
  const generation = ++loadGeneration;
  statusEl.textContent = "読み込み中…";
  const compiled: Compiled = await fetch(`../tests/compiled/${key}.json`).then(r => {
    if (!r.ok) throw new Error(`${r.status} ${key}`);
    return r.json();
  });
  if (generation !== loadGeneration) return;
  const wh = compiled.wh as Pos;
  const surface: TinSurfaceData = { kind: "tin", compiled };

  const rec = recommendViewpointMode(surface, { gcps: compiled.points });
  const transforms = {} as Record<ViewpointMode, MapTransform>;
  for (const mode of MODES) {
    const mt = new MapTransform();
    mt.setLayeredMapData({ main: surface, viewpointMode: mode });
    transforms[mode] = mt;
  }
  const center: Pos = [wh[0] / 2, wh[1] / 2];
  const base = transforms.constant.getViewpointCoefficients(0, center);
  const probes: Pos[] = [center, [wh[0] * 0.2, wh[1] * 0.2], [wh[0] * 0.8, wh[1] * 0.2], [wh[0] * 0.2, wh[1] * 0.8], [wh[0] * 0.8, wh[1] * 0.8]];
  const hull = convexHull(compiled.points.map(p => p[0] as Pos));
  if (generation !== loadGeneration) return;
  state = { compiled, wh, transforms, base, probes, hull };

  const cls = rec.recommended === "constant" ? "const" : "grid";
  $("recommend").innerHTML = `推奨: <span class="${cls}">"${rec.recommended}"</span>`;
  const okRot = rec.p95RotationDiffDeg <= VIEWPOINT_ROTATION_THRESHOLD_DEG;
  const okScale = rec.p95ScaleRatioDiff <= VIEWPOINT_SCALE_RATIO_THRESHOLD;
  $("recommend-detail").innerHTML =
    `理由: GCP の凸包の内側 ${rec.sampleCount} 点で、全体平均 (s0, θ0) からのずれを測った。` +
    `回転のずれ p95 = <b>${rec.p95RotationDiffDeg.toFixed(2)}°</b>（基準 ≤ ${VIEWPOINT_ROTATION_THRESHOLD_DEG}° ${okRot ? "内" : "超"}・最大 ${rec.maxRotationDiffDeg.toFixed(2)}°）、` +
    `縮尺のずれ p95 = <b>${(rec.p95ScaleRatioDiff * 100).toFixed(2)}%</b>（基準 ≤ ${(VIEWPOINT_SCALE_RATIO_THRESHOLD * 100).toFixed(0)}% ${okScale ? "内" : "超"}・最大 ${(rec.maxScaleRatioDiff * 100).toFixed(2)}%）。` +
    `両方が基準内なら "constant"、どちらかが超えれば "grid" を推奨。層の strict の別: ${(transforms.grid.getSurfaceTransform(0) as { strict_status?: string }).strict_status ?? "strict"}`;
  statusEl.textContent = `wh = ${wh[0]} × ${wh[1]}・GCP ${compiled.points.length} 点`;
  render();
}

function render(): void {
  if (!state) return;
  for (const mode of MODES) drawPaper(mode);
  drawTable();
}

function fit(cv: HTMLCanvasElement, wh: Pos) {
  const pad = 20;
  const k = Math.min((cv.width - pad * 2) / wh[0], (cv.height - pad * 2) / wh[1]);
  const ox = (cv.width - wh[0] * k) / 2;
  const oy = (cv.height - wh[1] * k) / 2;
  return {
    k,
    toCanvas: (xy: Pos): Pos => [ox + xy[0] * k, oy + xy[1] * k],
    toPaper: (cx: number, cy: number): Pos => [(cx - ox) / k, (cy - oy) / k],
  };
}

function drawPaper(mode: ViewpointMode): void {
  const s = state!;
  const cv = $<HTMLCanvasElement>(`cv-${mode}`);
  const ctx = cv.getContext("2d")!;
  const f = fit(cv, s.wh);
  const exag = Number(exagSelect.value);
  ctx.clearRect(0, 0, cv.width, cv.height);
  const [x0, y0] = f.toCanvas([0, 0]);
  ctx.fillStyle = "#fff"; ctx.strokeStyle = "#99a"; ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, s.wh[0] * f.k, s.wh[1] * f.k);
  ctx.strokeRect(x0, y0, s.wh[0] * f.k, s.wh[1] * f.k);


  const cell = Math.max(s.wh[0], s.wh[1]) / SAMPLES;
  const r = cell * f.k * 0.42;
  const mt = s.transforms[mode];
  for (let y = cell / 2; y < s.wh[1]; y += cell) {
    for (let x = cell / 2; x < s.wh[0]; x += cell) {
      let c: ViewpointCoefficients;
      try { c = mt.getViewpointCoefficients(0, [x, y]); } catch { continue; }
      const [cx, cy] = f.toCanvas([x, y]);
      ctx.fillStyle = scaleColor(c.s / s.base.s);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      const a = s.base.theta + (c.theta - s.base.theta) * exag;
      const dx = Math.sin(a) * r * 0.9, dy = -Math.cos(a) * r * 0.9;
      ctx.strokeStyle = "#1a2744"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      const ha = Math.atan2(dy, dx);
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy);
      ctx.lineTo(cx + dx - 5 * Math.cos(ha - 0.5), cy + dy - 5 * Math.sin(ha - 0.5));
      ctx.lineTo(cx + dx - 5 * Math.cos(ha + 0.5), cy + dy - 5 * Math.sin(ha + 0.5));
      ctx.closePath(); ctx.fillStyle = "#1a2744"; ctx.fill();
    }
  }

  ctx.fillStyle = "rgba(40,40,40,0.8)";
  for (const p of s.compiled.points) {
    const [cx, cy] = f.toCanvas(p[0] as Pos);
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
  }
  if (s.hull.length >= 3) {
    ctx.strokeStyle = "#1d9a4a"; ctx.lineWidth = 2;
    ctx.beginPath();
    s.hull.forEach((p, i) => { const [cx, cy] = f.toCanvas(p); if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy); });
    ctx.closePath(); ctx.stroke();
  }

  s.probes.forEach((p, i) => {
    const [cx, cy] = f.toCanvas(p);
    ctx.strokeStyle = "#e0a000"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#7a5600"; ctx.font = "bold 12px sans-serif";
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    ctx.strokeText(String(i + 1), cx + 12, cy - 12);
    ctx.fillText(String(i + 1), cx + 12, cy - 12);
  });
}

interface RoundTrip { zoom: number; rotDeg: number; errPx: number; errZoom: number; errRotDeg: number }

function roundTrip(mt: MapTransform, xy: Pos): RoundTrip | string {
  const maxxy = mt.maxxy;
  const zoom = Math.log2(maxxy / 256) - 1;
  const center = MapTransform.xy2SysCoord(xy, maxxy);
  try {
    const mercs = mt.viewpoint2Mercs({ center, zoom, rotation: 0 }, SIZE, 0);
    const mercVp = MapTransform.mercs2MercViewpoint(mercs, SIZE);
    const back = mt.mercs2Viewpoint(mercs, SIZE, 0);
    const backXy = MapTransform.sysCoord2Xy(back.center, maxxy);
    return {
      zoom: mercVp.zoom,
      rotDeg: wrapDeg(deg(mercVp.rotation)),
      errPx: Math.hypot(backXy[0] - xy[0], backXy[1] - xy[1]),
      errZoom: back.zoom - zoom,
      errRotDeg: wrapDeg(deg(back.rotation)),
    };
  } catch (e) {
    return (e as Error).message;
  }
}

function drawTable(): void {
  const s = state!;
  const rows: string[] = [];
  rows.push(`<tr><th class="l" rowspan="2">点</th><th class="l" rowspan="2">紙の座標</th>` +
    MODES.map(m => `<th colspan="5">${m}</th>`).join("") + `<th colspan="2">grid − constant</th></tr>`);
  rows.push(`<tr>` + MODES.map(() => `<th>地理側ズーム</th><th>地理側回転</th><th>中心の差(px)</th><th>ズームの差</th><th>回転の差</th>`).join("") +
    `<th>ズーム</th><th>回転</th></tr>`);
  s.probes.forEach((p, i) => {
    const res = MODES.map(m => roundTrip(s.transforms[m], p));
    const cells = res.map(r => typeof r === "string"
      ? `<td class="l" colspan="5">${r}</td>`
      : `<td>${r.zoom.toFixed(3)}</td><td>${r.rotDeg.toFixed(2)}°</td><td>${r.errPx.toExponential(1)}</td><td>${r.errZoom.toExponential(1)}</td><td>${r.errRotDeg.toExponential(1)}°</td>`);
    const [a, b] = res;
    const diff = typeof a === "string" || typeof b === "string"
      ? `<td colspan="2">—</td>`
      : `<td>${(b.zoom - a.zoom).toFixed(3)}</td><td>${wrapDeg(b.rotDeg - a.rotDeg).toFixed(2)}°</td>`;
    rows.push(`<tr><td class="l">${i + 1}</td><td class="l">[${p[0].toFixed(0)}, ${p[1].toFixed(0)}]</td>${cells.join("")}${diff}</tr>`);
  });
  $("rt-table").innerHTML = rows.join("");
}

for (const mode of MODES) {
  const cv = $<HTMLCanvasElement>(`cv-${mode}`);
  cv.addEventListener("click", ev => {
    if (!state) return;
    const rect = cv.getBoundingClientRect();
    const f = fit(cv, state.wh);
    const p = f.toPaper((ev.clientX - rect.left) * cv.width / rect.width, (ev.clientY - rect.top) * cv.height / rect.height);
    if (p[0] < 0 || p[1] < 0 || p[0] > state.wh[0] || p[1] > state.wh[1]) return;
    state.probes.push(p);
    if (state.probes.length > 9) state.probes.splice(5, 1);
    render();
  });
}
mapSelect.addEventListener("change", () => { load(mapSelect.value).catch(e => { statusEl.textContent = String(e); }); });
exagSelect.addEventListener("change", render);
rangeSelect.addEventListener("change", () => {
  const pct = Math.round(Number(rangeSelect.value) * 100);
  $("range-lo").textContent = `−${pct}%`;
  $("range-hi").textContent = `+${pct}%`;
  render();
});
load(mapSelect.value).catch(e => { statusEl.textContent = String(e); });
