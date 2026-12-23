export const MERC_MAX = 20037508.342789244;
export const MERC_CROSSMATRIX: number[][] = [
  [0.0, 0.0],
  [0.0, 1.0],
  [1.0, 0.0],
  [0.0, -1.0],
  [-1.0, 0.0]
];

/**
 * compiled.outerTransform が "worldFile" のときの vertices_points の頂点数の上限。
 * 実データの外周の補助頂点（4 隅＋辺の上の点）は数十程度なので、十分な余裕を取っている。
 * 読み込む側（Editor など）も同じ値で事前に確かめられるように公開する。
 */
export const MAX_OUTER_VERTICES = 1024;
