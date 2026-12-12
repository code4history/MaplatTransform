import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { MapTransform, xy2SysCoord } from "../src/index.ts";
import type { LayeredMapData, MapData, Viewpoint } from "../src/index.ts";

function loadCompiled(key: string, ver: "v2" | "v3"): MapData["compiled"] {
  return JSON.parse(fs.readFileSync(`${__dirname}/compiled/${key}_${ver}.json`, "utf-8"));
}

const SIZE: [number, number] = [800, 600];

/** bounds の無い副層（読み込みの途中で例外になる） */
function compiledWithoutBounds(): MapData["compiled"] {
  const compiled = structuredClone(loadCompiled("fushimijo_maplat", "v2"));
  delete (compiled as { bounds?: unknown }).bounds;
  return compiled;
}

function loadedTransform(): { mt: MapTransform; vp: Viewpoint } {
  const mt = new MapTransform();
  mt.setMapData({ compiled: loadCompiled("fushimijo_maplat", "v2") });
  const vp: Viewpoint = { center: xy2SysCoord([763, 1024], mt.maxxy), zoom: 12, rotation: 0 };
  return { mt, vp };
}

describe("読み込みの途中で例外が出たときは読み込み前の状態が残る", () => {
  it("setLayeredMapData が副層で失敗しても、以後の視点の変換は前の地図のまま通る", () => {
    const { mt, vp } = loadedTransform();
    const before = mt.viewpoint2Mercs(vp, SIZE);
    const maxxyBefore = mt.maxxy;
    const layerCountBefore = mt.layerCount;
    const broken = {
      // 主層は前と違う地図にして、主層だけが差し替わっていないことも見る
      main: { kind: "tin", compiled: loadCompiled("18th_mapcontest_gp", "v3") },
      sub_maps: [{ kind: "tin", compiled: compiledWithoutBounds() }],
      maxZoom: 9
    } as unknown as LayeredMapData;
    expect(() => mt.setLayeredMapData(broken)).toThrow(/bounds/);
    expect(mt.maxxy).toBe(maxxyBefore);
    expect(mt.layerCount).toBe(layerCountBefore);
    // 修正前は _layerMetas だけ空になり、ここで undefined 参照の TypeError になっていた
    expect(mt.viewpoint2Mercs(vp, SIZE)).toEqual(before);
    expect(mt.mercs2Viewpoint(before, SIZE).zoom).toBeCloseTo(vp.zoom, 6);
  });

  it("失敗の前に視点の格子を作っていなくても、以後の視点の変換が通る", () => {
    const { mt, vp } = loadedTransform();
    const broken = {
      main: { kind: "tin", compiled: loadCompiled("fushimijo_maplat", "v2") },
      sub_maps: [{ kind: "tin", compiled: compiledWithoutBounds() }]
    } as unknown as LayeredMapData;
    expect(() => mt.setLayeredMapData(broken)).toThrow(/bounds/);
    const mercs = mt.viewpoint2Mercs(vp, SIZE);
    expect(mercs.flat().every(Number.isFinite)).toBe(true);
  });

  it("setMapData が副層で失敗しても同じ", () => {
    const { mt, vp } = loadedTransform();
    const before = mt.viewpoint2Mercs(vp, SIZE);
    const maxxyBefore = mt.maxxy;
    const broken = {
      compiled: loadCompiled("18th_mapcontest_gp", "v3"),
      maxZoom: 9,
      sub_maps: [{ compiled: compiledWithoutBounds(), priority: 1, importance: 1 }]
    } as unknown as MapData;
    expect(() => mt.setMapData(broken)).toThrow(/bounds/);
    expect(mt.maxxy).toBe(maxxyBefore);
    expect(mt.layerCount).toBe(1);
    expect(mt.viewpoint2Mercs(vp, SIZE)).toEqual(before);
  });
});
