// 補完点（supplementPairs）が入った実データの compiled が読めることを固定する試験（形だけの試験は supplement-pairs.test.ts）。
//
// MaplatTin は、strict のために制約から外した凸包の辺に足した補完点を edgeNodes の末尾に書き、
// どの辺に・どの対応点のために足したかを compiled.supplementPairs に書く（MaplatTin#89）。
// 座標は edgeNodes にだけあり、supplementPairs は理由の記録。Transform の変換は edgeNodes の
// 座標だけを読むので実装は変えず、この鍵を含む compiled が壊さずに読めることだけを固定する。
//
// フィクスチャ: MaplatTin の試験用 compiled（補完点 4 件・edgeNodes 4 件の延岡）を
// tests/compiled/1932_nobeoka_supplement_v3.json として複製したもの。補完点入りの実データ。
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Transform } from "../src";
import type { Compiled } from "../src";

const FIXTURE = path.join(__dirname, "compiled", "1932_nobeoka_supplement_v3.json");

function loadFixture(): Compiled {
  const raw = JSON.parse(fs.readFileSync(FIXTURE, "utf-8")) as Record<string, unknown>;
  return (raw.compiled ?? raw) as Compiled;
}

/** 三角形の頂点の座標（紙の面）を、添字の書き方（数・"c"・"b{n}"・"e{n}"）から引く */
function vertexPaper(compiled: Compiled, ref: number | string): number[] {
  if (typeof ref === "number") return compiled.points[ref][0];
  if (ref === "c") return compiled.centroid_point[0];
  const edge = /^e(\d+)$/.exec(String(ref));
  if (edge) return compiled.edgeNodes![Number(edge[1])][0];
  const vertex = /^b(\d+)$/.exec(String(ref));
  if (vertex) return compiled.vertices_points![Number(vertex[1])][0];
  throw new Error(`unknown vertex ref: ${ref}`);
}

/** 補完点を頂点に持つ三角形の、添字の組の一覧 */
function supplementTriangles(compiled: Compiled): (number | string)[][] {
  const nodes = new Set(compiled.supplementPairs!.map(record => `e${record.node}`));
  return compiled.tins_points
    .flat()
    .filter(tri => tri.some(ref => nodes.has(String(ref))));
}

/** 三角形の内側の点（3 頂点の重心） */
function interiorPoint(compiled: Compiled, tri: (number | string)[]): number[] {
  const [a, b, c] = tri.map(ref => vertexPaper(compiled, ref));
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
}

describe("supplementPairs が入った compiled の読み込み", () => {
  const compiled = loadFixture();

  it("フィクスチャは補完点入りで、node が edgeNodes の末尾側を指す", () => {
    expect(compiled.supplementPairs!.length).toBeGreaterThan(0);
    expect(compiled.edgeNodes!.length).toBeGreaterThanOrEqual(compiled.supplementPairs!.length);
    for (const record of compiled.supplementPairs!) {
      expect(record.kind).toBe("hullEdge");
      expect(record.edge).toHaveLength(2);
      expect(record.node).toBeGreaterThanOrEqual(0);
      expect(record.node).toBeLessThan(compiled.edgeNodes!.length);
    }
  });

  it("supplementPairs[].node が三角形の頂点から \"e{node}\" で指されている", () => {
    const refs = new Set(compiled.tins_points.flat(2).map(ref => String(ref)));
    for (const record of compiled.supplementPairs!) {
      expect(refs.has(`e${record.node}`)).toBe(true);
    }
  });

  it("setCompiled が例外にせず読み、補完点の座標（edgeNodes）が残る", () => {
    const tin = new Transform();
    expect(() => tin.setCompiled(compiled)).not.toThrow();
    expect(tin.edgeNodes).toHaveLength(compiled.edgeNodes!.length);
  });

  it("補完点を頂点に持つ三角形の中で、往復の差が 1e-6 画素以下", () => {
    const tin = new Transform();
    tin.setCompiled(compiled);
    const triangles = supplementTriangles(compiled);
    expect(triangles.length).toBeGreaterThan(0);
    for (const tri of triangles) {
      const paper = interiorPoint(compiled, tri);
      const geo = tin.transform(paper, false, true) as number[];
      const back = tin.transform(geo, true, true) as number[];
      expect(Math.hypot(back[0] - paper[0], back[1] - paper[1])).toBeLessThanOrEqual(1e-6);
    }
  });

  it("対応点が正確に写る", () => {
    const tin = new Transform();
    tin.setCompiled(compiled);
    for (const [src, dst] of compiled.points) {
      expect(tin.transform(src, false, true) as number[]).toEqual(dst);
    }
  });

  it("supplementPairs の有無で変換結果が変わらない（変換は edgeNodes だけを読む）", () => {
    const without = loadFixture();
    delete without.supplementPairs;
    const withKey = new Transform();
    withKey.setCompiled(compiled);
    const withoutKey = new Transform();
    withoutKey.setCompiled(without);
    for (const tri of supplementTriangles(compiled)) {
      const paper = interiorPoint(compiled, tri);
      expect(withoutKey.transform(paper, false, true)).toEqual(
        withKey.transform(paper, false, true)
      );
      const geo = withKey.transform(paper, false, true) as number[];
      expect(withoutKey.transform(geo, true, true)).toEqual(withKey.transform(geo, true, true));
    }
  });

  it("anchor の無い記録でも読める", () => {
    const mutated = loadFixture();
    delete mutated.supplementPairs![0].anchor;
    const tin = new Transform();
    expect(() => tin.setCompiled(mutated)).not.toThrow();
    const tri = supplementTriangles(mutated)[0];
    const paper = interiorPoint(mutated, tri);
    const geo = tin.transform(paper, false, true) as number[];
    const back = tin.transform(geo, true, true) as number[];
    expect(Math.hypot(back[0] - paper[0], back[1] - paper[1])).toBeLessThanOrEqual(1e-6);
  });

  it("anchor と edge の添字も、対応点・補完点の書き方（数・\"e{n}\"）で読める", () => {
    const refs = new Set<string>([
      ...compiled.points.map((_, index) => String(index)),
      ...compiled.edgeNodes!.map((_, index) => `e${index}`)
    ]);
    for (const record of compiled.supplementPairs!) {
      for (const ref of [record.edge[0], record.edge[1], record.anchor]) {
        if (ref === undefined) continue;
        expect(refs.has(String(ref))).toBe(true);
      }
    }
  });
});
