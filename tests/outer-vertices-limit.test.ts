import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { MAX_OUTER_VERTICES, Transform, worldFileToCrs } from "../src/index.ts";
import type { Compiled, CompiledWorldFileOuter } from "../src/types.ts";

const fixture = JSON.parse(
  fs.readFileSync(`${__dirname}/compiled/fushimijo_maplat_v3.json`, "utf8")
) as Compiled;

const wf = { xScale: 1, xSkew: 0, xOrigin: 15000000.5, ySkew: 0, yScale: -1, yOrigin: 4000000.5 };

function circleCompiled(count: number): CompiledWorldFileOuter {
  const compiled = structuredClone(fixture) as CompiledWorldFileOuter;
  const toMerc = (xy: number[]) => worldFileToCrs(wf, xy);
  compiled.outerTransform = "worldFile";
  compiled.worldFile = wf;
  compiled.points = compiled.points.map(([xy]) => [xy, toMerc(xy)]);
  compiled.vertices_points = Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    const xy = [5000 + 4000 * Math.cos(angle), 5000 + 4000 * Math.sin(angle)];
    return [xy, toMerc(xy)];
  });
  return compiled;
}

describe("vertices_points の頂点数の上限", () => {
  it("上限は公開された正の整数", () => {
    expect(Number.isInteger(MAX_OUTER_VERTICES)).toBe(true);
    expect(MAX_OUTER_VERTICES).toBeGreaterThanOrEqual(256);
  });

  it("上限を超える輪は、輪の検査の前に拒否する", () => {
    const compiled = circleCompiled(8000);
    const started = performance.now();
    expect(() => new Transform().setCompiled(compiled)).toThrow(/頂点数は \d+ 以下/);
    expect(performance.now() - started).toBeLessThan(200);
    expect(() => new Transform().setCompiled(circleCompiled(MAX_OUTER_VERTICES + 1))).toThrow(/頂点数は \d+ 以下/);
  });

  it("上限ちょうどの輪は受け付ける", () => {
    const compiled = circleCompiled(MAX_OUTER_VERTICES);
    delete (compiled as { vertices_params?: unknown }).vertices_params;
    expect(() => new Transform().setCompiled(compiled)).not.toThrow();
  });
});
