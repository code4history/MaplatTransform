import { Feature } from 'geojson';
import { FeatureCollection } from 'geojson';
import { Point } from 'geojson';
import { Polygon } from 'geojson';
import { Position } from 'geojson';

/**
 * Directional selector shared across the codebase.
 */
export declare type BiDirectionKey = "forw" | "bakw";

/** 3857 と 4326 の間を変換する内蔵投影エンジン */
export declare const builtinProjectionEngine: ProjectionEngine;

declare type Centroid = Feature<Point>;

export declare type CentroidBD = {
    [key in BiDirectionKey]?: Centroid;
};

export declare interface Compiled {
    version?: number;
    points: PointSet[];
    tins_points: (number | string)[][][];
    /** 書き出し側（MaplatTin 2.00704 以降）は常に `{}` を書く。以前の MaplatTransform はこのキーが無いと `transform()` で TypeError になるため、省略してはならない。読み込み側は値を無視する */
    weight_buffer: WeightBufferBD;
    strict_status?: StrictStatus;
    centroid_point: Position[];
    edgeNodes?: PointSet[];
    supplementPairs?: SupplementPairRecord[];
    kinks_points?: Position[];
    yaxisMode?: YaxisMode;
    vertexMode?: VertexMode;
    strictMode?: StrictMode;
    vertices_params: number[][];
    vertices_points: PointSet[];
    edges?: EdgeSet[];
    bounds?: number[][];
    boundsPolygon?: Feature<Polygon>;
    wh?: number[];
    xy?: number[];
}

export declare type CompiledExtrapolate = Compiled & {
    outerTransform: "extrapolate";
    worldFile?: never;
};

/**
 * Historical serialization format prior to 2.00703.
 */
export declare interface CompiledLegacy extends Compiled {
    tins?: TinsBD;
    centroid?: CentroidBD;
    kinks?: KinksBD;
    vertices_params: number[][] & VerticesParamsBD;
    edges: EdgeSet[] & EdgeSetLegacy[];
}

export declare type CompiledTransformData = Compiled | CompiledWorldFileOuter | CompiledExtrapolate;

/** 外側を world file で補う三角網。既存の Compiled の公開型は変更しない */
export declare interface CompiledWorldFileOuter extends Omit<Compiled, "centroid_point" | "vertices_params"> {
    outerTransform: "worldFile";
    worldFile: WorldFile;
    vertices_points: PointSet[];
    centroid_point?: Position[];
    vertices_params?: number[][];
}

/**
 * 三角形の頂点の座標系を反転する
 * @param tri 元の三角形
 * @returns 座標系が反転された三角形
 */
export declare function counterTri(tri: Tri): Tri;

/** 呼び出し側から受け取った proj4js を使い、東・北の順で変換する */
export declare function createProj4ProjectionEngine(proj4: Proj4Factory): ProjectionEngine;

/** CRS の識別子と変換定義 */
export declare interface CrsObject {
    epsg?: number;
    proj4?: string;
    authority?: string;
    code?: string | number;
    wkt?: string;
}

/** CRS 座標を world file の角原点画素座標へ逆変換する */
export declare function crsToWorldFilePixel(worldFile: WorldFile, crs: number[]): number[];

/**
 * エッジの終点を表す型
 * [始点のインデックス, 終点のインデックス]
 */
export declare type Edge = [number, number];

/**
 * エッジセットの型
 * [始点と終点の間の中間点群（地図座標系）,
 *  始点と終点の間の中間点群（変換先座標系）,
 *  始点と終点のインデックスペア]
 */
export declare type EdgeSet = [Position[], Position[], Edge];

/**
 * 古いバージョンのエッジセット型
 * @deprecated 2.00703以降は EdgeSet を使用
 */
export declare type EdgeSetLegacy = {
    illstNodes: Position[];
    mercNodes: Position[];
    startEnd: Edge;
};

export declare const format_version = 2.00704;

declare interface IndexedTins {
    gridNum: number;
    xOrigin: number;
    yOrigin: number;
    xUnit: number;
    yUnit: number;
    gridCache: number[][][];
}

export declare type IndexedTinsBD = {
    [key in BiDirectionKey]?: IndexedTins;
};

declare type Kinks = FeatureCollection<Point>;

export declare type KinksBD = {
    [key in BiDirectionKey]?: Kinks;
};

export declare interface LayeredMapData {
    main: LayerSurfaceData;
    sub_maps?: LayerSurfaceData[];
    maxZoom?: number;
    viewpointMode?: ViewpointMode;
}

export declare type LayerSurfaceData = TinSurfaceData | WorldFileSurfaceData;

/**
 * Input data for MapTransform.setMapData().
 */
export declare interface MapData {
    /** Compiled TIN data for the main layer */
    compiled: Compiled;
    /** maxZoom value used to compute _maxxy = 2^maxZoom * 256 */
    maxZoom?: number;
    /** Sub-map layers */
    sub_maps?: SubMapData[];
    /** 視点変換モード（地図全体で共通。省略時は "grid"） */
    viewpointMode?: ViewpointMode;
}

/**
 * MapTransform — 処理2・3・4を担う座標変換クラス
 *
 * - 処理2: submaps 属性を持つ地図で、複数 TIN のうちどれを適用するか判定・選択し座標変換
 * - 処理3: ビューポート ↔ メルカトル5点 変換
 * - 処理4: ビューポート ↔ TIN 適用後メルカトル5点 変換
 *
 * OpenLayers への依存ゼロ。ブラウザ・Node.js 両対応。
 */
export declare class MapTransform {
    private mainTin;
    private subTins;
    private _maxxy;
    /** 視点変換モード（地図全体で共通。未指定は "grid"） */
    private _viewpointMode;
    /** 層ごとの ViewpointField 遅延構築スロット（読み込み時には作らない） */
    private _fields;
    private _layerMetas;
    /**
     * 地図データ（コンパイル済み TIN + sub_maps）をロードする
     *
     * @param mapData - メイン TIN と sub_maps の情報
     */
    setMapData(mapData: MapData): void;
    /** TIN と world file の変換面を混在させて読み込む */
    setLayeredMapData(mapData: LayeredMapData): void;
    /** 読み込み時の地図全体の視点変換モード（未指定は "grid"） */
    get viewpointMode(): ViewpointMode;
    /**
     * ピクセル座標 → メルカトル座標（最適レイヤー選択）
     *
     * @param xy - ピクセル座標 [x, y]
     * @returns メルカトル座標、または範囲外の場合は false
     */
    xy2Merc(xy: number[]): number[] | false;
    /**
     * メルカトル座標 → ピクセル座標（最適レイヤー選択）
     *
     * @param merc - メルカトル座標 [x, y]
     * @returns ピクセル座標、または範囲外の場合は false
     */
    merc2Xy(merc: number[]): number[] | false;
    /**
     * ピクセル座標 → メルカトル座標（レイヤーID付き）
     * histmap_tin.ts xy2MercAsync_returnLayer() の同期版
     *
     * @param xy - ピクセル座標 [x, y]
     * @returns [レイヤーインデックス, メルカトル座標] または false
     */
    xy2MercWithLayer(xy: number[]): [number, number[]] | false;
    /**
     * メルカトル座標 → ピクセル座標（複数レイヤー結果）
     * histmap_tin.ts merc2XyAsync_returnLayer() の同期版
     *
     * 現在は MaplatCore の仕様に合わせ、最大2レイヤーまで返す。
     * 3レイヤー以上返したい場合は、下記の .slice(0, 2) および .filter(i < 2) の
     * 上限値を増やすか、引数で上限を指定できるようにすること。
     *
     * @param merc - メルカトル座標 [x, y]
     * @returns 最大2要素の配列。各要素は [レイヤーインデックス, ピクセル座標] または undefined
     */
    merc2XyWithLayer(merc: number[]): ([number, number[]] | undefined)[];
    /**
     * メルカトル座標 → 覆われていない対応層の一覧（GPS / POI の表示候補用）
     *
     * `merc2XyWithLayer` は視点換算・一般座標変換用で、本図を常に候補に含める。
     * GPS マーカー・POI ピンをどの層に描くかの判定には本メソッドを使う（MaplatTransform#9）。
     *
     * 1. 各層の TIN で逆変換し、sub_map は自身の `xyBounds` 内に入るものだけを対応層とする。
     *    本図（層 0）は紙の内外を判定せず常に対応層の候補とする（紙外の除外は呼び出し側が行う）
     * 2. 対応層の座標が、より priority の高い sub_map の `xyBounds` 内なら覆われている。
     *    その高 priority 層自身が当該地点に対応するかは関係しない。
     *    本図と sub_map がともに priority 0 の場合も、本図はその sub_map の `xyBounds` 内で覆われている
     * 3. 同じ priority の sub_map どうしは互いを覆わない
     * 4. 覆われていない対応層を importance 降順 → priority 降順 → 層番号昇順で並べ、上限を切らずに全件返す
     * 5. 覆われていない対応層が無ければ空配列（表現範囲外）。`undefined`（旧 hide 表現）は返さない
     *
     * @param merc - メルカトル座標 [x, y]
     * @returns [レイヤーインデックス, ピクセル座標] の配列（0 件以上・上限なし）
     */
    merc2XyVisibleLayers(merc: number[]): [number, number[]][];
    /**
     * メルカトル5点 → システム座標（複数レイヤー）
     * histmap_tin.ts mercs2SysCoordsAsync_multiLayer() の同期版
     *
     * @param mercs - 5点のメルカトル座標配列（中心＋上下左右）
     * @returns 各レイヤーのシステム座標配列（または undefined）
     */
    mercs2SysCoords(mercs: number[][]): (number[][] | undefined)[];
    /**
     * ビューポート → TIN 適用後メルカトル5点
     * histmap_tin.ts viewpoint2MercsAsync() の同期版
     *
     * 中心と ViewpointField から理想相似 5 点をエンコードする。
     * 周囲 4 点の幾何は中心と同じ層の格子からだけ決める。
     *
     * @param viewpoint - ビューポート（center, zoom, rotation）
     * @param size - 画面サイズ [width, height]
     * @param layerIndex - 層番号（省略時は従来の層選択。指定時は範囲判定なしでその層を使い、範囲外は格子端へ clamp）
     * @returns TIN 変換後のメルカトル5点
     */
    viewpoint2Mercs(viewpoint: Viewpoint, size: [number, number], layerIndex?: number): number[][];
    /**
     * TIN 適用後メルカトル5点 → ビューポート
     * histmap_tin.ts mercs2ViewpointAsync() の同期版
     *
     * 5 点を理想相似としてデコードし、中心と ViewpointField から復元する。
     *
     * @param mercs - TIN 適用後メルカトル5点
     * @param size - 画面サイズ [width, height]
     * @param layerIndex - 層番号（省略時は従来の層選択。指定時は範囲判定なしでその層を使い、範囲外は格子端へ clamp）
     * @returns ビューポート（center, zoom, rotation）
     */
    mercs2Viewpoint(mercs: number[][], size: [number, number], layerIndex?: number): Viewpoint;
    /**
     * 層番号を指定して、その層の視点係数 (s, θ) を引く公開 API。
     * デバッグ・単体試験・`setupMapParameter` 等から、層を 1 つに固定して
     * 中心 1 点の縮尺・向きを問い合わせるために使う。
     *
     * @param layerIndex - 0 = 本図、1 以上 = sub_maps[layerIndex - 1]。範囲外番号・非整数は例外
     * @param coord - 問い合わせ座標（direction が "xy2Merc" なら紙座標、"merc2Xy" ならメルカトル座標）
     * @param direction - "xy2Merc"（既定）= 紙 → 地理の係数参照、"merc2Xy" = 地理 → 紙
     * @returns 視点係数（s: 縮尺比 [3857 単位 / 地図画素]、theta: 局所回転角 [rad]）
     */
    getViewpointCoefficients(layerIndex: number, coord: number[], direction?: "xy2Merc" | "merc2Xy"): ViewpointCoefficients;
    /**
     * Core の既定ズーム（mercZoom が無い地図）のための口。
     * モード 2 では格子を作らずに紙の中心で測る: その層の面で紙の xy の十字 4 点
     * （半径 radiusPx、ignoreBounds = true）を測り、 の式で (s, theta) を返すだけ。
     * 視点グリッド（ViewpointField）は作らない（既存の probeCoefficients を使う）。
     *
     * @param layerIndex - 0 = 本図、1 以上 = sub_maps[layerIndex - 1]。範囲外番号・非整数は例外
     * @param xy - 紙座標（十字 4 点の中心）
     * @param radiusPx - 十字 4 点の半径（紙の画素単位。Core の既定値は 150）
     * @returns 視点係数（s: 縮尺比 [3857 単位 / 地図画素]、theta: 局所回転角 [rad]）
     */
    probeViewpointCoefficients(layerIndex: number, xy: [number, number], radiusPx: number): {
        s: number;
        theta: number;
    };
    /** zoom2Radius の静的ラッパー */
    static zoom2Radius(size: [number, number], zoom: number): number;
    /** mercViewpoint2Mercs の静的ラッパー */
    static mercViewpoint2Mercs(center: number[], zoom: number, rotation: number, size: [number, number]): number[][];
    /** mercs2MercViewpoint の静的ラッパー */
    static mercs2MercViewpoint(mercs: number[][], size: [number, number]): Viewpoint;
    /** xy2SysCoord の静的ラッパー */
    static xy2SysCoord(xy: number[], maxxy: number): number[];
    /** sysCoord2Xy の静的ラッパー */
    static sysCoord2Xy(sysCoord: number[], maxxy: number): number[];
    private _assertMapData;
    private _assertMaxxy;
    /** 層番号の明示指定の検査（範囲外番号・負数・非整数は例外） */
    private _assertLayerIndex;
    /** 層の ViewpointField を遅延構築して返す（読み込み時には作らない） */
    private _fieldFor;
    /** 中心 1 点の視点係数を層の ViewpointField から引く */
    private _evalViewpointCoefficients;
    /**
     * レイヤーインデックスに対応する Transform インスタンスを返す（三角網描画などの用途）
     *
     * @param idx - 0 = メイン TIN、1以上 = sub_maps[idx-1]
     * @returns 対応する Transform、または範囲外の場合は null
     */
    getLayerTransform(idx: number): Transform | null;
    /**
     * レイヤーインデックスに対応する変換面を返す。
     * 返した面を外で差し替えたら、地図を読み込み直すこと（視点の格子は作り直されない）。
     */
    getSurfaceTransform(idx: number): SurfaceLike | null;
    /** レイヤー数を返す（メイン + sub 数） */
    get layerCount(): number;
    /**
     * viewpoint 変換に使用する最大ピクセル幅（2^maxZoom × 256）
     * stateToViewpoint / viewpointToState で zoom ↔ scale 変換に使用する
     * zoom = log2(scale × maxxy / 256) の関係
     */
    get maxxy(): number;
    /** priority 降順でソートした [index, tin, isMain] の配列を返す */
    private _getTinsSortedByPriority;
    /** メイン TIN + 全 sub TIN を index 付きで返す */
    private _getAllTinsWithIndex;
    /**
     * 指定レイヤーインデックスで TIN 変換を実行する
     * index 0 → mainTin, index 1..n → subTins[index-1]
     */
    private _transformByIndex;
    /** 内部用 xy2SysCoord（_maxxy を使用） */
    private xy2SysCoordInternal;
}

/**
 * compiled.outerTransform が "worldFile" のときの vertices_points の頂点数の上限。
 * 実データの外周の補助頂点（4 隅＋辺の上の点）は数十程度なので、十分な余裕を取っている。
 * 読み込む側（Editor など）も同じ値で事前に確かめられるように公開する。
 */
export declare const MAX_OUTER_VERTICES = 1024;

export declare const MERC_CROSSMATRIX: number[][];

export declare const MERC_MAX = 20037508.342789244;

/**
 * メルカトル5地点情報からメルカトル地図でのサイズ情報（中心座標、ズーム、回転）を得る
 *
 * @param mercs - 中心＋上下左右の5点のメルカトル座標配列
 * @param size - 画面サイズ [width, height]
 * @returns Viewpoint オブジェクト（center, zoom, rotation）
 */
export declare function mercs2MercViewpoint(mercs: number[][], size: [number, number]): Viewpoint;

/**
 * 画面サイズと地図ズームから、メルカトル座標上での5座標を取得する
 *
 * @param center - 中心のメルカトル座標 [x, y]
 * @param zoom - メルカトルズームレベル
 * @param rotation - 回転角（ラジアン）
 * @param size - 画面サイズ [width, height]
 * @returns 中心＋上下左右の5点のメルカトル座標配列
 */
export declare function mercViewpoint2Mercs(center: number[], zoom: number, rotation: number, size: [number, number]): number[][];

/**
 * エッジセットを正規化する
 * 古いバージョンのフォーマットを新しいフォーマットに変換する
 *
 * @param edges エッジセット配列
 * @param version バージョン番号（オプション）
 * @returns 正規化されたエッジセット配列
 */
export declare function normalizeEdges(edges: EdgeSet[] | EdgeSetLegacy[], version?: number): EdgeSet[];

/**
 * Two-way coordinate pair: [source, target].
 */
export declare type PointSet = [Position, Position];

/** proj4js と互換性のある投影コンバーターの生成関数 */
export declare type Proj4Factory = (from: string, to: string) => {
    forward(coordinate: number[], enforceAxis?: boolean): number[];
    inverse(coordinate: number[], enforceAxis?: boolean): number[];
};

/** CRS と経緯度の変換を行う拡張可能な投影エンジン */
export declare interface ProjectionEngine {
    toLonLat(coord: number[], crs: CrsObject): number[] | false;
    fromLonLat(lonLat: number[], crs: CrsObject): number[] | false;
    /** 定義を読み込み、内蔵 CRS との照合が必要なときは CRS 座標の標本点を検査する */
    validateDefinition?(crs: CrsObject, samplePoints?: number[][]): void;
}

declare type PropertiesTri = {
    [key in PropertyTriKey]: PropertyTri;
};

declare type PropertyTri = {
    geom: Position;
    index: number | string;
};

export declare type PropertyTriKey = "a" | "b" | "c";

/**
 * 1 層分の視点変換モード推奨。
 *
 * 紙面上の均等標本を GCP 凸包内側（`gcps` 優先、無ければ `compiled.points`。
 * どちらも無ければ層の範囲）へ絞り、(s0, θ0) からの最大・95% 分位の回転偏差と
 * 相対縮尺偏差を算出して、閾値（p95 回転 1.0°・p95 縮尺 3%）内なら "constant"、
 * 超過なら "grid" を返す。
 *
 * @param layerSurfaceData - A（WorldFileSurface）/ B / C のいずれの層データでもよい
 * @param options - `projectionEngine`（層の投影）、`gcps`（紙座標を含む GCP 列。Editor は Plan A でも必ず渡す）
 */
export declare function recommendViewpointMode(layerSurfaceData: LayerSurfaceData, options?: RecommendViewpointModeOptions): RecommendViewpointModeResult;

/** recommendViewpointMode の省略可能引数 */
export declare interface RecommendViewpointModeOptions {
    /** 層の投影エンジン（既定は内蔵エンジン） */
    projectionEngine?: ProjectionEngine;
    /** 紙座標を含む GCP 列（各要素の先頭 gcp[0] を紙座標として参照。TIN 層の compiled.points より優先） */
    gcps?: PointSet[];
}

/** recommendViewpointMode の結果 */
export declare interface RecommendViewpointModeResult {
    /** 推奨モード（判定統計が閾値内なら "constant"、超過なら "grid"） */
    recommended: ViewpointMode;
    /** G_in 内の最大回転偏差（度） */
    maxRotationDiffDeg: number;
    /** G_in 内の回転偏差 95% 分位値（度） */
    p95RotationDiffDeg: number;
    /** G_in 内の最大相対縮尺偏差（比率） */
    maxScaleRatioDiff: number;
    /** G_in 内の相対縮尺偏差 95% 分位値（比率） */
    p95ScaleRatioDiff: number;
    /** 判定に使った標本点数（|G_in|） */
    sampleCount: number;
}

/**
 * 与えられた差分行列を回転する
 *
 * @param xys - 回転する座標の配列
 * @param theta - 回転角（ラジアン）
 * @returns 回転後の座標の配列
 */
export declare function rotateMatrix(xys: number[][], theta: number): number[][];

/**
 * 三角形の頂点の順序を修正する
 * 地図外郭の頂点を含む三角形について、頂点の順序を統一する
 * @param tins 三角形群
 * @returns 頂点順序が修正された三角形群
 */
export declare function rotateVerticesTriangle(tins: Tins): Tins;

/**
 * Strictness flags supported during transformation.
 */
export declare type StrictMode = "strict" | "auto" | "loose";

/**
 * Result of strictness evaluation.
 */
export declare type StrictStatus = "strict" | "strict_error" | "loose";

/**
 * Sub-map TIN data for MapTransform.setMapData().
 */
export declare interface SubMapData {
    /** Compiled TIN data */
    compiled: Compiled;
    /** Layer priority (higher = checked first) */
    priority: number;
    /** Layer importance (used when multiple layers overlap) */
    importance: number;
    /** Bounds vertices in pixel (XY) space. Falls back to compiled.bounds if omitted. */
    bounds?: number[][];
}

/**
 * Serialized structure generated by MaplatTin and consumed by Transform.
 */
/** 三角網に足された補完点の記録（MaplatTin が compiled に書く）。`node` は `edgeNodes` の中の位置。 */
export declare interface SupplementPairRecord {
    node: number;
    /**
     * `"hullEdge"`: 凸包の辺に足した補完点。`"collapsedTriangle"`: 片方の面でつぶれた三角形を消すために、
     * その三角形と隣の三角形の共有の辺の上に足した補完点。
     */
    kind: "hullEdge" | "collapsedTriangle";
    /** 足した辺の両端（対応点は数、中継点・補完点は "e12" の形）。 */
    edge: [number | string, number | string];
    anchor?: number | string;
}

/** MapTransform が扱う変換面の共通口 */
export declare interface SurfaceLike {
    transform(coord: number[], backward?: boolean, ignoreBounds?: boolean): number[] | false;
    wh?: number[];
    xy?: number[];
    bounds?: number[][];
    priority?: number;
    importance?: number;
}

/**
 * システム座標（EPSG:3857相当）をピクセル座標に変換する
 *
 * @param sysCoord - システム座標 [x, y]
 * @param maxxy - 最大座標値（2^maxZoom * 256）
 * @returns ピクセル座標 [x, y]
 */
export declare function sysCoord2Xy(sysCoord: number[], maxxy: number): number[];

export declare type Tins = FeatureCollection<Polygon, PropertiesTri>;

export declare type TinsBD = {
    [key in BiDirectionKey]?: Tins;
};

export declare interface TinSurfaceData {
    kind: "tin";
    compiled: CompiledTransformData;
    crs?: CrsObject;
    projectionEngine?: ProjectionEngine;
    priority?: number;
    importance?: number;
    bounds?: number[][];
}

/**
 * 座標変換の基本機能を提供するクラス
 *
 * 2つの座標系間の変換を、TINネットワークを使用して実現します。
 * このクラスは基本的な変換機能のみを提供し、
 * 設定ファイルの生成などの追加機能はTinクラスで提供されます。
 */
export declare class Transform {
    /**
     * 各種モードの定数定義
     * すべてreadonlyで、型安全性を確保
     */
    static VERTEX_PLAIN: "plain";
    static VERTEX_BIRDEYE: "birdeye";
    static MODE_STRICT: "strict";
    static MODE_AUTO: "auto";
    static MODE_LOOSE: "loose";
    static STATUS_STRICT: "strict";
    static STATUS_ERROR: "strict_error";
    static STATUS_LOOSE: "loose";
    static YAXIS_FOLLOW: "follow";
    static YAXIS_INVERT: "invert";
    points: PointSet[];
    /** @deprecated 2.00704 以降、Transform はこのプロパティを設定も参照もしない。サブクラス（MaplatTin）は、旧 @maplat/transform と組まれたときの互換のため {} を入れる */
    pointsWeightBuffer?: WeightBufferBD;
    strict_status?: StrictStatus;
    vertices_params?: VerticesParamsBD;
    centroid?: CentroidBD;
    edgeNodes?: PointSet[];
    edges?: EdgeSet[];
    tins?: TinsBD;
    kinks?: KinksBD;
    yaxisMode: YaxisMode;
    strictMode: StrictMode;
    vertexMode?: VertexMode;
    bounds?: number[][];
    boundsPolygon?: Feature<Polygon>;
    wh?: number[];
    xy?: number[];
    indexedTins?: IndexedTinsBD;
    stateFull: boolean;
    stateTriangle?: Tri;
    stateBackward?: boolean;
    outerTransform: "extrapolate" | "worldFile";
    worldFile?: WorldFile;
    private outerVertices?;
    /** B の外周の輪（地図面・地理面）。変換のたびに作らないよう setCompiled で一度だけ作る */
    private outerRings?;
    /**
     * Optional properties for MaplatCore extension
     * These properties allow consuming applications to extend Transform instances
     * with additional metadata without requiring Module Augmentation
     */
    /** Layer priority for rendering order */
    priority?: number;
    /** Layer importance for display decisions */
    importance?: number;
    /** Bounds in XY (source) coordinate system */
    xyBounds?: Feature<Polygon>;
    /** Bounds in Mercator (Web Mercator) coordinate system */
    mercBounds?: Feature<Polygon>;
    constructor();
    /**
     * コンパイルされた設定を適用します
     *
     * @param compiled - コンパイルされた設定オブジェクト
     * @returns 変換に必要な主要なオブジェクトのセット
     *
     * 以下の処理を行います：
     * 1. バージョンに応じた設定の解釈
     * 2. 各種パラメータの復元
     * 3. TINネットワークの再構築
     * 4. インデックスの作成
     */
    setCompiled(compiled: CompiledTransformData | CompiledLegacy): void;
    /** 層固有の検査を、失敗時に compiled の適用を取り消せる位置で行う */
    protected validateCompiledProjection(): void;
    private applyModernState;
    private applyLegacyState;
    /**
     * TINネットワークのインデックスを作成します
     *
     * インデックスは変換処理を高速化するために使用されます。
     * グリッド形式のインデックスを作成し、各グリッドに
     * 含まれる三角形を記録します。
     * セル数が MAX_INDEX_CELLS_PER_TRIANGLE で決まる上限を超えるデータは
     * 索引を作らず、変換時に全三角形を線形に探します。
     */
    addIndexedTin(): void;
    /**
     * 座標変換を実行します
     *
     * @param apoint - 変換する座標
     * @param backward - 逆方向の変換かどうか
     * @param ignoreBounds - 境界チェックを無視するかどうか
     * @returns 変換後の座標、または境界外の場合はfalse
     *
     * @throws {Error} 逆方向変換が許可されていない状態での逆変換時
     */
    transform(apoint: number[], backward?: boolean, ignoreBounds?: boolean): number[] | false;
}

/**
 * 点の座標を変換する
 * 点が三角形の内部にある場合は三角形による変換を、
 * 外部にある場合は頂点パラメータによる変換を行う
 * @param point 変換する点
 * @param tins 三角形群
 * @param indexedTins インデックス付き三角形群（オプション）
 * @param verticesParams 頂点パラメータ（オプション）
 * @param centroid 重心点（オプション）
 * @param _weightBuffer 使われない（2.00704 以降は無視する。位置引数の互換のためだけに残す）
 * @deprecated
 * @param stateTriangle 状態三角形（オプション）
 * @param stateSetFunc 状態設定関数（オプション）
 * @returns 変換後の座標
 */
export declare function transformArr(point: Feature<Point>, tins: Tins, indexedTins?: IndexedTins, verticesParams?: VerticesParams, centroid?: Feature<Point>, _weightBuffer?: WeightBuffer, stateTriangle?: Tri, stateSetFunc?: (tri?: Tri) => void, resolvedTriangle?: Tri): Position;

export declare type Tri = Feature<Polygon, PropertiesTri>;

/** world file の係数が有限で、通常の地図の向きで可逆であることを確かめる */
export declare function validateWorldFile(worldFile: WorldFile): void;

/**
 * Vertex interpolation modes.
 */
export declare type VertexMode = "plain" | "birdeye";

declare type VerticesParams = [number[], Tins[]?];

export declare type VerticesParamsBD = {
    [key in BiDirectionKey]?: VerticesParams;
};

/**
 * Viewport representation: center in mercator, zoom level, rotation in radians.
 */
export declare interface Viewpoint {
    /** Mercator coordinate [x, y] */
    center: number[];
    /** Mercator zoom level */
    zoom: number;
    /** Rotation angle in radians */
    rotation: number;
}

/**
 * 回転偏差の閾値（度）。これ以内かつ縮尺偏差以内なら "constant" を推奨。
 * 2026-11-28 実測で確定。根拠 docs/measurements/2026-11-28-viewpoint-field.md・。
 * 1° 未満の向きの差は画面でほぼ見分けられない。
 */
export declare const VIEWPOINT_ROTATION_THRESHOLD_DEG = 1;

/**
 * 相対縮尺偏差の閾値（比率）。3%。
 * 2026-11-28 実測で確定。根拠 docs/measurements/2026-11-28-viewpoint-field.md・。
 * 3% は約 0.043 ズーム段で見分けられない。2% では測量の正確な fushimijo 系が grid になるため 3% とする。
 */
export declare const VIEWPOINT_SCALE_RATIO_THRESHOLD = 0.03;

/** 視点係数（局所相似）。s は [EPSG:3857 単位 / 地図画素]、theta は地図の局所回転角（ラジアン） */
export declare interface ViewpointCoefficients {
    s: number;
    theta: number;
}

/**
 * 視点変換モード（地図全体＝本図＋全副層で共通の 1 組）。
 * 未指定（省略）は "grid"（モード 2）として動作する。
 */
export declare type ViewpointMode = "constant" | "grid";

/** @deprecated 2.00704 以降の MaplatTransform は重みを使わない（型の互換のためだけに残す） */
declare type WeightBuffer = {
    [index: string]: number;
};

/**
 * Weight buffers indexed by node id for both directions.
 *
 * @deprecated 2.00704 以降の MaplatTransform は重みを使わない（型の互換のためだけに残す）
 */
export declare type WeightBufferBD = {
    [key in BiDirectionKey]?: WeightBuffer;
};

/** 業界標準の world file 係数。原点は左上画素の中心 */
export declare interface WorldFile {
    xScale: number;
    xSkew: number;
    xOrigin: number;
    ySkew: number;
    yScale: number;
    yOrigin: number;
}

/** world file と CRS の投影を束ねて 3857 との変換を行う */
export declare class WorldFileSurface implements SurfaceLike {
    readonly crs: CrsObject;
    readonly worldFile: WorldFile;
    readonly projectionEngine: ProjectionEngine;
    wh: number[];
    xy?: number[];
    bounds?: number[][];
    priority?: number;
    importance?: number;
    points: PointSet[];
    edges: EdgeSet[];
    constructor(options: WorldFileSurfaceOptions);
    /** 画素座標を指定 CRS に変換する */
    xyToCrs(xy: number[]): number[];
    /** 指定 CRS 座標を画素座標に変換する */
    crsToXy(crs: number[]): number[];
    /** 地図画素と EPSG:3857 の間を変換する */
    transform(coord: number[], backward?: boolean, _ignoreBounds?: boolean): number[] | false;
}

export declare type WorldFileSurfaceData = WorldFileSurfaceDimensions_2 & {
    kind: "worldFile";
    crs: CrsObject;
    worldFile: WorldFile;
    wh?: number[];
    xy?: number[];
    bounds?: number[][];
    priority?: number;
    importance?: number;
    projectionEngine?: ProjectionEngine;
};

declare type WorldFileSurfaceDimensions = {
    wh: number[];
    bounds?: number[][];
} | {
    wh?: undefined;
    bounds: [number[], number[], number[], ...number[][]];
};

declare type WorldFileSurfaceDimensions_2 = {
    wh: number[];
    bounds?: number[][];
} | {
    wh?: undefined;
    bounds: [number[], number[], number[], ...number[][]];
};

export declare type WorldFileSurfaceOptions = WorldFileSurfaceDimensions & {
    crs: CrsObject;
    worldFile: WorldFile;
    xy?: number[];
    bounds?: number[][];
    priority?: number;
    importance?: number;
    points?: PointSet[];
    edges?: EdgeSet[];
    projectionEngine?: ProjectionEngine;
};

/** 角原点の画素座標を、半画素規約を使って CRS 座標へ変換する */
export declare function worldFileToCrs(worldFile: WorldFile, xy: number[]): number[];

/**
 * ピクセル座標をシステム座標（EPSG:3857相当）に変換する
 *
 * @param xy - ピクセル座標 [x, y]
 * @param maxxy - 最大座標値（2^maxZoom * 256）
 * @returns システム座標 [x, y]
 */
export declare function xy2SysCoord(xy: number[], maxxy: number): number[];

/**
 * Y-axis handling directive.
 */
export declare type YaxisMode = "follow" | "invert";

/**
 * size（画面サイズ）とズームから、地図面座標上での半径を得る
 *
 * @param size - 画面サイズ [width, height]
 * @param zoom - メルカトルズームレベル
 * @returns メルカトル座標上での半径
 */
export declare function zoom2Radius(size: [number, number], zoom: number): number;

export { }
