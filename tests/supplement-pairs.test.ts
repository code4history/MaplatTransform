import { describe, it, expect } from "vitest";
import { Transform } from "../src/transform.ts";
import { restoreModernState } from "../src/compiled-state.ts";
import type { Compiled, SupplementPairRecord } from "../src/types.ts";

function createMinimalCompiled(supplementPairs?: SupplementPairRecord[]): Compiled {
  const base: Compiled = {
    version: 2.00704,
    points: [
      [
        [0, 0],
        [100, 100]
      ],
      [
        [100, 0],
        [200, 100]
      ],
      [
        [0, 100],
        [100, 200]
      ]
    ],
    tins_points: [
      [
        [0, 1, 2],
        [0, 1, 2]
      ]
    ],
    weight_buffer: {},
    centroid_point: [
      [33.33, 33.33],
      [133.33, 133.33]
    ],
    vertices_params: [
      [0, 0, 0],
      [0, 0, 0]
    ],
    vertices_points: [
      [
        [0, 0],
        [100, 100]
      ],
      [
        [100, 0],
        [200, 100]
      ],
      [
        [0, 100],
        [100, 200]
      ]
    ]
  };
  if (supplementPairs !== undefined) {
    base.supplementPairs = supplementPairs;
  }
  return base;
}

describe("Compiled supplementPairs", () => {
  it("restores supplementPairs when present on compiled payload", () => {
    const supplementPairs: SupplementPairRecord[] = [
      { node: 0, kind: "hullEdge", edge: [0, "e3"], anchor: 1 }
    ];
    const compiled = createMinimalCompiled(supplementPairs);
    const state = restoreModernState(compiled);

    expect(state.supplementPairs).toEqual(supplementPairs);
  });

  it("leaves supplementPairs undefined when omitted (backward compatibility)", () => {
    const compiled = createMinimalCompiled();
    const state = restoreModernState(compiled);

    expect(state.supplementPairs).toBeUndefined();
  });

  it("loads compiled payload with supplementPairs into Transform and transforms points", () => {
    const supplementPairs: SupplementPairRecord[] = [
      { node: 0, kind: "hullEdge", edge: [0, "e3"], anchor: 1 }
    ];
    const compiled = createMinimalCompiled(supplementPairs);
    const t = new Transform();
    t.setCompiled(compiled);

    const forward = t.transform([10, 20]);
    expect(Array.isArray(forward)).toBe(true);
    if (Array.isArray(forward)) {
      expect(forward[0]).toBeCloseTo(110, 5);
      expect(forward[1]).toBeCloseTo(120, 5);
    }
  });
});
