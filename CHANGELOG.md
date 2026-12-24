# Changelog

このプロジェクトの主な変更を記録します。版数は [Semantic Versioning](https://semver.org/) に従います。
Notable changes to this project are recorded here. Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- `SupplementPairRecord` の `kind` に `"collapsedTriangle"` を足した（MaplatTin が、片方の面でつぶれた三角形を消すために足す補完点の種類）。変換の動作は変わらない
  - Added `"collapsedTriangle"` to `SupplementPairRecord.kind` (the kind of supplementary point MaplatTin adds to remove a triangle that collapses on one side). Transformation behaviour is unchanged

### Added
- compiled に省略可能な `supplementPairs?: SupplementPairRecord[]`（MaplatTin が書く補完点の記録 `{ node, kind: "hullEdge", edge, anchor? }`）を足し、型 `SupplementPairRecord` を export した。Transform は値を読み戻すだけで、変換には使わない（補完点の座標は `edgeNodes` にある）。
  - Added the optional `supplementPairs?: SupplementPairRecord[]` to `Compiled` (the supplement pair records written by MaplatTin: `{ node, kind: "hullEdge", edge, anchor? }`) and exported the `SupplementPairRecord` type. Transform only carries the list; conversion does not use it (the coordinates of the supplement points are in `edgeNodes`).
- ラウンドトリップ対応の視点変換を足した（層ごとの `ViewpointField` を遅延して作る・`viewpointMode`〔`"grid"` が既定のモード 2、`"constant"` がモード 1〕・`viewpoint2Mercs`／`mercs2Viewpoint` の省略可能な `layerIndex`・`MapTransform.getViewpointCoefficients()`・`recommendViewpointMode()`〔統計量は p95。p95 回転偏差 1.0° 以内かつ p95 縮尺比偏差 3% 以内で `"constant"` を推奨〕）。
  - Added round-trip viewpoint conversion: per-layer lazily built `ViewpointField` (`viewpointMode`: `"grid"` is mode 2 and the default, `"constant"` is mode 1), an optional `layerIndex` on `viewpoint2Mercs` / `mercs2Viewpoint`, `MapTransform.getViewpointCoefficients()`, and `recommendViewpointMode()` (judged on the p95 statistic: p95 rotation deviation ≤ 1.0° and p95 scale ratio deviation ≤ 3% recommend `"constant"`).
- 推奨の判定の基準 `VIEWPOINT_ROTATION_THRESHOLD_DEG`（1.0）と `VIEWPOINT_SCALE_RATIO_THRESHOLD`（0.03）を export した（呼び出し側が推奨の根拠を表示するため）。
  - Exported the recommendation thresholds `VIEWPOINT_ROTATION_THRESHOLD_DEG` (1.0) and `VIEWPOINT_SCALE_RATIO_THRESHOLD` (0.03) so that callers can show the basis of the recommendation.
- Core の既定ズーム（`mercZoom` が無い地図）のための口 `MapTransform.probeViewpointCoefficients(layerIndex, xy, radiusPx)` を足した（モード 2 では格子を作らずに紙の中心で測る）。範囲の外で変換に失敗したプローブは無効として扱い、例外にせずフォールバックする。
  - Added `MapTransform.probeViewpointCoefficients(layerIndex, xy, radiusPx)`, the entry point for Core's default zoom (maps without `mercZoom`): in mode 2 it measures at the paper center without building a grid. A probe that fails to convert outside the map is treated as invalid and falls back instead of throwing.
- world file・三角網の層（外周に world file を使う三角網を含む）に `createProj4ProjectionEngine(proj4)` を足した。proj4js は任意の peer 依存。`CrsObject.epsg` を任意にし、EPSG:3857・4326 以外の層の変換には proj4 定義を必須にした。
  - Added `createProj4ProjectionEngine(proj4)` for world-file and TIN layers, including TINs with world-file outer transforms. Proj4js is an optional peer dependency. `CrsObject.epsg` is optional; layers outside EPSG:3857 and EPSG:4326 require a proj4 definition.
- `WorldFileSurface`・`ProjectionEngine`・`SurfaceLike` と、`MapTransform.setLayeredMapData()`／`getSurfaceTransform()` による層データの読み込みを足した。内蔵投影エンジン `builtinProjectionEngine` は EPSG:3857・4326 に対応する。
  - Added `WorldFileSurface`, `ProjectionEngine`, `SurfaceLike`, and layered map loading through `MapTransform.setLayeredMapData()` / `getSurfaceTransform()`. The built-in projection engine `builtinProjectionEngine` supports EPSG:3857 and EPSG:4326.
- 半画素規約による公開関数 `worldFileToCrs()`・`crsToWorldFilePixel()`・`validateWorldFile()` を足した。非正則行列と鏡像を拒否する。
  - Added the public world-file helpers `worldFileToCrs()`, `crsToWorldFilePixel()`, and `validateWorldFile()`, using the half-pixel convention and rejecting singular or mirrored transforms.
- compiled の鍵 `outerTransform: "extrapolate" | "worldFile"` と `worldFile` を足し、world file 外周を使う三角網の型 `CompiledWorldFileOuter` を足した。既定は `"extrapolate"`。world file モードでは `worldFile` が必須で、`vertices_params`・`centroid_point` は省略できる。`vertices_points` の頂点は 4 個以上 `MAX_OUTER_VERTICES`（1024・export）個以下で、超えると輪の検査の前に拒否する。`Compiled` の必須の項目は 1.1.1 と同じ。
  - Added the compiled keys `outerTransform: "extrapolate" | "worldFile"` and `worldFile`, and the `CompiledWorldFileOuter` type for world-file-backed TIN boundaries. The default remains `"extrapolate"`; the world-file mode requires `worldFile` and allows omission of `vertices_params` and `centroid_point`. The `vertices_points` ring must have at least 4 and at most `MAX_OUTER_VERTICES` (1024, exported) vertices; oversized data is rejected before the ring check. The required fields of `Compiled` are the same as in 1.1.1.
- export を足した: 値 `builtinProjectionEngine`、型 `CompiledExtrapolate`・`CompiledTransformData`（`Compiled`・`CompiledWorldFileOuter`・`CompiledExtrapolate` の和）・`Proj4Factory`・`WorldFileSurfaceOptions`・`WorldFile`・`TinSurfaceData`・`WorldFileSurfaceData`・`LayerSurfaceData`・`LayeredMapData`・`ViewpointMode`・`ViewpointCoefficients`・`RecommendViewpointModeResult`・`RecommendViewpointModeOptions`。
  - New exports: the value `builtinProjectionEngine`, and the types `CompiledExtrapolate`, `CompiledTransformData` (the union of `Compiled`, `CompiledWorldFileOuter` and `CompiledExtrapolate`), `Proj4Factory`, `WorldFileSurfaceOptions`, `WorldFile`, `TinSurfaceData`, `WorldFileSurfaceData`, `LayerSurfaceData`, `LayeredMapData`, `ViewpointMode`, `ViewpointCoefficients`, `RecommendViewpointModeResult` and `RecommendViewpointModeOptions`.

### Changed
- `viewpoint2Mercs`／`mercs2Viewpoint` の戻り値が変わる（三角網の地図で zoom・rotation が変わる。延岡で最大 zoom 0.40・回転 5.6°。5 点は理想の相似になる）。既定は `viewpointMode: "grid"`。1.1.1 の 5 点方式に戻すスイッチは無い。strict の地図ではどちらのモードでも往復が厳密に戻る。
  - Changed what `viewpoint2Mercs` / `mercs2Viewpoint` return: on TIN maps the zoom and rotation change (up to 0.40 zoom and 5.6° rotation on the 1932 Nobeoka map), and the five points are now an ideal similarity. The default is `viewpointMode: "grid"`. There is no switch back to the five-point method of 1.1.1. On strict maps the round trip is exact in either mode.
- 周りの 4 点が範囲の外に出ても例外にならない。
  - The surrounding four points no longer throw when they fall outside the map.
- `mercs2MercViewpoint` の acos を atan2 にした。
  - Replaced the `acos` in `mercs2MercViewpoint` with `atan2`.
- `setMapData`・`setLayeredMapData` が途中で例外を出したとき、前の地図の状態（変換面・副層・層の情報・最大ズーム）をそろって残すようにした（1.1.1 は主の変換面や最大ズームが新しい地図に替わったまま残った）。
  - When `setMapData` / `setLayeredMapData` throws partway, the previous map (surfaces, sub-maps, layer metadata and maximum zoom) is now kept as a whole (1.1.1 left the main surface and the maximum zoom of the new map in place).

### Demo
- デモに、視点のモード（constant / grid）を見比べるページ `demo/viewpoint.html` を足した（配布物には入らない）。
  - Added a demo page `demo/viewpoint.html` that compares the viewpoint modes (constant / grid). It is not part of the package.

## [1.1.1] - 2026-12-07

1.1.1-rc.1 と同じ内容の正式版です（版番号のみ変更）。変更点は 1.1.1-rc.1 までの各項を参照してください。

## [1.1.1-rc.1] - 2026-11-26

### Fixed
- 細工された変換データで索引づくりが 2 乗になるのを上限で止めた (#25)
- 索引が無いときに変換が例外になる不具合を直した (#25)
- 変換データの読み込みで `vertices_params` の形（配列であること・長さ・要素が有限の数であること）を確かめ、合わないデータは `setCompiled` が例外にするようにした
- dist の型定義が参照する `geojson` の型が `hoist: false` の利用者で解決できない不具合を直した（`@types/geojson` を dependencies へ移動）(#35)

## [1.1.0] - 2026-10-05

1.1.0-rc.1 と同じ内容の正式版です（版番号のみ変更）。変更点は 1.1.0-rc.1 までの各項を参照してください。

## [1.1.0-rc.1] - 2026-09-28

### Added
- `merc2XyVisibleLayers` を追加（MaplatTransform#9）

### Changed
- 三角形内の変換で `weight_buffer` を使わず、純アフィンで変換するようにした（重み付き補間が変換品質を下げていたため）
- 依存関係を更新
