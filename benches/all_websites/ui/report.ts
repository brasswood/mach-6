type SegmentKind =
  | "indexing"
  | "otherPreprocessing"
  | "distribution"
  | "buildingStylist"
  | "totalMatching"
  | "updatingBloomFilter"
  | "checkingStyleSharing"
  | "queryingSelectorMap"
  | "fastRejecting"
  | "slowMatching"
  | "slowRejecting"
  | "slowAccepting"
  | "insertingIntoSharingCache"
  | "other";

type SortDatasetKey = "totalCycles" | "slowRejectCycles";
type CompareSide = "left" | "right";
type ReportSource = "nightly" | "local";
type SelectorStatsSource = SelectorStatsJson | (() => SelectorStatsJson);
const SELECTOR_RESULT_COUNTS = [
  ["classic_global_failures", "Global Failures"],
  ["classic_descendant_restarts", "Descendant Restarts"],
  ["classic_sibling_restarts", "Sibling Restarts"]
] as const;

interface ReportJson {
  metadata: ReportMetadataJson;
  websites: WebsiteJson[];
}

interface ReportsIndexJson {
  reports: unknown[];
  git_history?: GitHistoryJson;
}

interface GitHistoryJson {
  head: string;
  commits: GitHistoryCommitJson[];
}

interface GitHistoryCommitJson {
  hash: string;
  parents: string[];
  subject: string;
  timestamp: number;
}

interface GitGraphPoint {
  key: string;
  commit: GitHistoryCommitJson;
  layer: number;
  group: number;
  anchor: boolean;
}

interface GitGraphView {
  points: GitGraphPoint[];
  dottedGap: boolean;
}

interface GitGraphCandidate {
  commit: GitHistoryCommitJson;
  depth: number;
}

interface GitGraphPosition {
  point: GitGraphPoint;
  x: number;
  y: number;
  labelY: number;
}

interface VariationMetricDescriptor {
  website: string;
  variant: string;
  kind: "overall" | "displayed" | "speedup" | "segment" | "segmentStddev" | "segmentChange"
    | "count" | "selectorTime" | "selectorStddev" | "selectorTimeChange" | "selectorCount" | "selectorChange" | "context";
  key?: string;
  selector?: string;
  compareVariant?: string;
}

interface VariationHistoryWindow {
  commits: GitHistoryCommitJson[];
  anchors: string[];
  dottedGap: boolean;
}

interface VariationHistoryAllocation {
  ahead: GitHistoryCommitJson[];
  behind: GitHistoryCommitJson[];
}

interface ReportMetadataJson {
  branch: string | null;
  commit_hash: string | null;
  dirty: boolean | null;
  report_source?: ReportSource;
  tagline: string | null;
  time_end?: string | null;
}

interface LoadedReport {
  label: string;
  report: ReportJson;
}

interface VariationReportCandidate {
  url: string | null;
  metadata: ReportMetadataJson;
  report?: ReportJson;
}

interface VariationChartDatum {
  report: ReportJson;
  commit: GitHistoryCommitJson;
  value: number;
}

interface VariationChartLayout {
  width: number;
  height: number;
  axisWidth: number;
  xPositions: Map<string, number>;
  yTicks: number[];
  yPosition: (value: number) => number;
}

interface VariationPlotPoint {
  datum: VariationChartDatum;
  x: number;
  y: number;
}

interface WebsiteJson {
  website: string;
  summary: SummaryJson;
  selector_slow_rejects_summary: SelectorsSummaryJson;
}

interface SummaryJson {
  baseline: BenchmarkRunSummaryJson;
  with_bless_list?: BenchmarkRunSummaryJson;
  preprocessing: PreprocessingSummaryJson;
  after_preprocessing: BenchmarkRunSummaryJson;
}

interface LegacyPreprocessingSummaryJson {
  mean_indexing_cycles: number;
  mean_overall_cycles: number;
}

interface CurrentPreprocessingSummaryJson {
  mean_indexing_cycles: number;
  mean_is_conversion_cycles: number;
  mean_distributing_cycles: number;
}

type PreprocessingSummaryJson = LegacyPreprocessingSummaryJson | CurrentPreprocessingSummaryJson;

interface BenchmarkRunSummaryJson {
  mean_cycles: number;
  counts?: CountingStatsJson;
  times: TimingStatsJson;
  aggregateRejects?: { sharing: number | null; selectorMap: number | null };
}

interface CountingStatsJson {
  num_elements?: number | undefined;
  num_selectors?: number | undefined;
  sharing_instances: number;
  sharing_misses?: number | undefined;
  sharing_accepts?: number | undefined;
  selector_map_hits: number;
  tail_selector_map_hits?: number | undefined;
  bless_list_hits?: number | undefined;
  fast_rejects: number;
  slow_rejects: number;
  slow_accepts: number;
  activation_slow_rejects?: number | undefined;
  activation_slow_accepts?: number | undefined;
}

interface TimingStatsJson {
  means: TimingsJsonBody;
  stddevs: TimingsJsonBody;
}

interface TimingsJsonBody {
  building_stylist_cycles?: number | undefined;
  total_matching_cycles?: number | undefined;
  updating_bloom_filter_cycles?: number | undefined;
  slow_matching_cycles?: number | undefined;
  slow_rejecting_cycles?: number | undefined;
  slow_accepting_cycles?: number | undefined;
  fast_rejecting_cycles?: number | undefined;
  checking_style_sharing_cycles?: number | undefined;
  inserting_into_sharing_cache_cycles?: number | undefined;
  querying_selector_map_cycles?: number | undefined;
}

interface SelectorsSummaryJson {
  baseline: SelectorStatsJson;
  with_bless_list?: SelectorStatsJson;
  after_preprocessing: SelectorStatsJson;
}

interface SelectorStatsJson {
  means_cycles: Record<string, number>;
  stddevs_cycles: Record<string, number>;
  slow_reject_counts?: Record<string, number>;
  classic_global_failures?: Record<string, number>;
  classic_descendant_restarts?: Record<string, number>;
  classic_sibling_restarts?: Record<string, number>;
}

interface SegmentInfo {
  label: string;
  cssClass: string;
}

interface SelectorRow {
  selector: string;
  meanCycles: bigint;
  stddevCycles: bigint;
  rejectCount: number | null;
  resultCounts: (number | null)[];
}

interface SegmentView {
  kind: SegmentKind;
  meanCycles: bigint;
  stddevCycles: bigint | null;
}

interface BarView {
  label: string;
  segments: SegmentView[];
  totalMatching: SegmentView;
  totalCycles: bigint;
  totalLengthCycles: bigint;
  slowRejectCycles: bigint;
  counts?: CountingStatsJson | undefined;
  sharingRejects: number | null;
  selectorMapRejects: number | null;
  selectorsSummary: SelectorStatsSource;
  baselineTotalCycles?: bigint;
  baselineSegmentCycles?: ReadonlyMap<SegmentKind, bigint>;
  showExpandedDetails: boolean;
}

interface ContextBarView {
  label: string;
  totalLengthCycles: bigint;
  aggregateTotalLengthCycles: bigint;
}

interface WebsiteView {
  name: string;
  isAggregate: boolean;
  contextBars: ContextBarView[];
  bars: BarView[];
  summaryMaxBarLengthCycles: bigint;
  totalSortKeyCycles: bigint;
  slowRejectSortKeyCycles: bigint;
  legendKinds: SegmentKind[];
}

interface CompareWebsiteView {
  name: string;
  left: WebsiteView | null;
  right: WebsiteView | null;
}

const MAX_SLOW_REJECT_ROWS = 100;
const NUMBER_FORMAT = new Intl.NumberFormat("en-US");
const variationReportCache = new Map<string, Promise<ReportJson>>();
const variationWebsiteCache = new WeakMap<ReportJson, Map<string, WebsiteView>>();
let variationHistory: GitHistoryJson | null = null;
let variationIndexReports: Record<string, unknown>[] = [];
let variationActiveReports: ReportJson[] = [];
const REPORT_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});
const SEGMENT_ORDER: readonly SegmentKind[] = [
  "indexing",
  "otherPreprocessing",
  "distribution",
  "buildingStylist",
  "totalMatching",
  "updatingBloomFilter",
  "checkingStyleSharing",
  "queryingSelectorMap",
  "fastRejecting",
  "slowMatching",
  "slowRejecting",
  "slowAccepting",
  "insertingIntoSharingCache",
  "other"
];
const SEGMENT_INFO: Record<SegmentKind, SegmentInfo> = {
  indexing: { label: "Indexing", cssClass: "seg-index" },
  otherPreprocessing: { label: "Other :is() Conversion", cssClass: "seg-preprocess-other" },
  distribution: { label: "Distribution", cssClass: "seg-distribution" },
  buildingStylist: { label: "Building Stylist", cssClass: "seg-stylist" },
  totalMatching: { label: "Total Matching", cssClass: "seg-total-matching" },
  updatingBloomFilter: { label: "Updating Bloom Filter", cssClass: "seg-bloom" },
  checkingStyleSharing: { label: "Checking Style Sharing", cssClass: "seg-share-check" },
  queryingSelectorMap: { label: "Querying Selector Map", cssClass: "seg-query" },
  fastRejecting: { label: "Fast Rejecting", cssClass: "seg-fast" },
  slowMatching: { label: "Slow Matching", cssClass: "seg-slow-matching" },
  slowRejecting: { label: "Slow Rejecting", cssClass: "seg-slow" },
  slowAccepting: { label: "Slow Accepting", cssClass: "seg-slow-accept" },
  insertingIntoSharingCache: { label: "Inserting Into Sharing Cache", cssClass: "seg-share-insert" },
  other: { label: "Other", cssClass: "seg-other" }
};

function toBigInt(value: number): bigint {
  return BigInt(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLegacyPreprocessingSummaryJson(value: unknown): value is LegacyPreprocessingSummaryJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isFiniteNumber(record.mean_indexing_cycles)
    && isFiniteNumber(record.mean_overall_cycles)
    && record.mean_is_conversion_cycles === undefined
    && record.mean_distributing_cycles === undefined;
}

function isCurrentPreprocessingSummaryJson(value: unknown): value is CurrentPreprocessingSummaryJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isFiniteNumber(record.mean_indexing_cycles)
    && isFiniteNumber(record.mean_is_conversion_cycles)
    && isFiniteNumber(record.mean_distributing_cycles)
    && record.mean_overall_cycles === undefined;
}

function isPreprocessingSummaryJson(value: unknown): value is PreprocessingSummaryJson {
  return isLegacyPreprocessingSummaryJson(value) || isCurrentPreprocessingSummaryJson(value);
}

function getPreprocessingBreakdown(summary: PreprocessingSummaryJson): {
  indexingCycles: bigint;
  otherPreprocessingCycles: bigint;
  distributionCycles: bigint;
} {
  const indexingCycles = toBigInt(summary.mean_indexing_cycles);
  if ("mean_is_conversion_cycles" in summary) {
    const isConversionCycles = toBigInt(summary.mean_is_conversion_cycles);
    return {
      indexingCycles,
      otherPreprocessingCycles: isConversionCycles - indexingCycles,
      distributionCycles: toBigInt(summary.mean_distributing_cycles)
    };
  }

  return {
    indexingCycles,
    otherPreprocessingCycles: toBigInt(summary.mean_overall_cycles) - indexingCycles,
    distributionCycles: 0n
  };
}

function formatCycles(cycles: bigint): string {
  const value = Number(cycles);
  if (value >= 1_000_000_000_000) {
    return (value / 1_000_000_000_000).toFixed(3) + "T cycles";
  }
  if (value >= 1_000_000_000) {
    return (value / 1_000_000_000).toFixed(3) + "B cycles";
  }
  if (value >= 1_000_000) {
    return (value / 1_000_000).toFixed(3) + "M cycles";
  }
  if (value >= 1_000) {
    return (value / 1_000).toFixed(3) + "K cycles";
  }
  return value.toString() + " cycles";
}

function formatSignedCycles(cycles: bigint): string {
  return cycles < 0n ? "-" + formatCycles(-cycles) : formatCycles(cycles);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPageTitle(metadata: ReportMetadataJson): string {
  const parts: string[] = [];
  if (metadata.branch) {
    parts.push("\u2387 " + metadata.branch);
  }
  if (metadata.commit_hash) {
    let commit = metadata.commit_hash.slice(0, 7);
    if (metadata.dirty) {
      commit += "-dirty";
    }
    parts.push(commit);
  }
  parts.push("Mach 6 Report");
  return parts.join(" • ");
}

function renderMetadata(metadata: ReportMetadataJson, commitLine: HTMLElement): void {
  document.title = buildPageTitle(metadata);

  if (!metadata.commit_hash) {
    commitLine.hidden = true;
    commitLine.innerHTML = "";
    return;
  }

  const commitHashShort = metadata.commit_hash.slice(0, 7);
  const branchHtml = metadata.branch
    ? '<span>\u2387 ' + escapeHtml(metadata.branch) + '</span><span>•</span>'
    : "";
  const dirtyHtml = metadata.dirty
    ? '-<span class="commit-pill-dirty">dirty</span>'
    : "";
  const taglineHtml = metadata.tagline
    ? '<span class="commit-tagline">' + escapeHtml(metadata.tagline) + '</span>'
    : "";

  commitLine.innerHTML = [
    '<span class="commit-pill">',
    branchHtml,
    '<span>' + escapeHtml(commitHashShort) + dirtyHtml + '</span>',
    '</span>',
    taglineHtml
  ].join("");
  commitLine.hidden = false;
}

function isReportsIndexJson(value: unknown): value is ReportsIndexJson {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return Array.isArray(record.reports)
    && (record.git_history === undefined || isGitHistoryJson(record.git_history));
}

function isGitHistoryJson(value: unknown): value is GitHistoryJson {
  const record = getRecord(value);
  return record !== null
    && typeof record.head === "string"
    && Array.isArray(record.commits)
    && record.commits.every((commit) => {
      const item = getRecord(commit);
      return item !== null
        && typeof item.hash === "string"
        && Array.isArray(item.parents)
        && item.parents.every((parent) => typeof parent === "string")
        && typeof item.subject === "string"
        && isFiniteNumber(item.timestamp);
    });
}

function historyChildrenByHash(history: GitHistoryJson): Map<string, GitHistoryCommitJson[]> {
  const children = new Map<string, GitHistoryCommitJson[]>();
  for (const commit of history.commits) {
    for (const parent of commit.parents) {
      const siblings = children.get(parent) ?? [];
      siblings.push(commit);
      children.set(parent, siblings);
    }
  }
  return children;
}

function findHistoryPath(
  start: string,
  end: string,
  children: Map<string, GitHistoryCommitJson[]>,
  maxLength: number
): string[] | null {
  if (start === end) return [start];
  const previous = new Map<string, string | null>([[start, null]]);
  const depth = new Map<string, number>([[start, 0]]);
  const queue = [start];
  for (const current of queue) {
    const nextDepth = (depth.get(current) ?? maxLength) + 1;
    if (nextDepth > maxLength) continue;
    for (const child of children.get(current) ?? []) {
      if (depth.has(child.hash)) continue;
      previous.set(child.hash, current);
      depth.set(child.hash, nextDepth);
      queue.push(child.hash);
      if (child.hash !== end) continue;
      const path = [end];
      let cursor = end;
      while (cursor !== start) {
        const parent = previous.get(cursor);
        if (parent === null || parent === undefined) return null;
        path.push(parent);
        cursor = parent;
      }
      return path.reverse();
    }
  }
  return null;
}

function collectHistoryDepths(
  start: string,
  neighbors: (hash: string) => string[],
  maxDepth: number
): Map<string, number> {
  const depths = new Map<string, number>([[start, 0]]);
  const queue = [start];
  for (const current of queue) {
    const nextDepth = (depths.get(current) ?? maxDepth) + 1;
    if (nextDepth > maxDepth) continue;
    for (const neighbor of neighbors(current)) {
      if (depths.has(neighbor)) continue;
      depths.set(neighbor, nextDepth);
      queue.push(neighbor);
    }
  }
  return depths;
}

function collectGitGraphCandidates(
  start: string,
  neighbors: (hash: string) => string[],
  commits: Map<string, GitHistoryCommitJson>,
  maxDepth: number,
  preferredPath: string[] = []
): GitGraphCandidate[] {
  const preferredOrder = new Map(preferredPath.map((hash, index) => [hash, index]));
  return Array.from(collectHistoryDepths(start, neighbors, maxDepth), ([hash, depth]) => {
    const commit = commits.get(hash);
    return commit && depth > 0 ? { commit, depth } : null;
  }).filter((candidate): candidate is GitGraphCandidate => candidate !== null)
    .sort((left, right) => left.depth - right.depth
      || (preferredOrder.get(left.commit.hash) ?? Number.MAX_SAFE_INTEGER)
        - (preferredOrder.get(right.commit.hash) ?? Number.MAX_SAFE_INTEGER)
      || right.commit.timestamp - left.commit.timestamp
      || left.commit.hash.localeCompare(right.commit.hash));
}

function selectGitGraphNeighborhood(ahead: GitGraphCandidate[], behind: GitGraphCandidate[]): {
  ahead: GitGraphCandidate[];
  behind: GitGraphCandidate[];
} {
  const selectedAhead = ahead.slice(0, 3);
  const selectedBehind = behind.slice(0, 3);
  let remaining = 6 - selectedAhead.length - selectedBehind.length;
  if (selectedAhead.length < 3 && remaining > 0) {
    const extra = behind.slice(selectedBehind.length, selectedBehind.length + remaining);
    selectedBehind.push(...extra);
    remaining -= extra.length;
  }
  if (selectedBehind.length < 3 && remaining > 0) {
    selectedAhead.push(...ahead.slice(selectedAhead.length, selectedAhead.length + remaining));
  }
  return { ahead: selectedAhead, behind: selectedBehind };
}

function addGitGraphCandidates(
  points: Map<string, GitGraphPoint>,
  candidates: GitGraphCandidate[],
  center: number,
  direction: -1 | 1,
  group: number,
  limit: number
): number {
  if (limit <= 0) return 0;
  let added = 0;
  for (const candidate of candidates) {
    if (points.has(group.toString() + ":" + candidate.commit.hash)) continue;
    addGitGraphPoint(points, candidate.commit, center + direction * candidate.depth, group);
    if (++added === limit) break;
  }
  return added;
}

function addGitGraphPoint(
  points: Map<string, GitGraphPoint>,
  commit: GitHistoryCommitJson,
  layer: number,
  group: number,
  anchor = false,
  replaceLayer = false
): void {
  const key = group.toString() + ":" + commit.hash;
  const existing = points.get(key);
  if (existing) {
    existing.anchor ||= anchor;
    if (replaceLayer) existing.layer = layer;
    return;
  }
  points.set(key, { key, commit, layer, group, anchor });
}

function addGitGraphNeighborhood(
  points: Map<string, GitGraphPoint>,
  anchor: GitHistoryCommitJson,
  center: number,
  group: number,
  commits: Map<string, GitHistoryCommitJson>,
  children: Map<string, GitHistoryCommitJson[]>,
  aheadPreferred: string[] = [],
  behindPreferred: string[] = []
): void {
  addGitGraphPoint(points, anchor, center, group, true);
  const ahead = collectGitGraphCandidates(anchor.hash,
    (hash) => (children.get(hash) ?? []).map((commit) => commit.hash), commits, 6, aheadPreferred);
  const behind = collectGitGraphCandidates(anchor.hash,
    (hash) => commits.get(hash)?.parents ?? [], commits, 6, behindPreferred);
  const selected = selectGitGraphNeighborhood(ahead, behind);
  for (const candidate of selected.behind) addGitGraphPoint(points, candidate.commit, center - candidate.depth, group);
  for (const candidate of selected.ahead) addGitGraphPoint(points, candidate.commit, center + candidate.depth, group);
}

function historyAnchorsFromReports(
  reports: ReportMetadataJson[],
  commits: Map<string, GitHistoryCommitJson>
): GitHistoryCommitJson[] {
  const anchors = new Map<string, GitHistoryCommitJson>();
  for (const metadata of reports) {
    const hash = metadata.commit_hash;
    if (!hash || anchors.has(hash)) continue;
    const timestamp = metadata.time_end ? Date.parse(metadata.time_end) / 1000 : 0;
    anchors.set(hash, commits.get(hash) ?? {
      hash,
      parents: [],
      subject: metadata.tagline ?? "",
      timestamp: Number.isFinite(timestamp) ? timestamp : 0
    });
  }
  return Array.from(anchors.values()).sort((left, right) => left.timestamp - right.timestamp);
}

function orderGitGraphAnchors(
  anchors: GitHistoryCommitJson[],
  children: Map<string, GitHistoryCommitJson[]>
): { anchors: GitHistoryCommitJson[]; path: string[] | null } {
  const first = anchors[0];
  const second = anchors[1];
  if (!first || !second) return { anchors, path: null };
  const forward = findHistoryPath(first.hash, second.hash, children, 6);
  if (forward) return { anchors: [first, second], path: forward };
  const reverse = findHistoryPath(second.hash, first.hash, children, 6);
  if (reverse) return { anchors: [second, first], path: reverse };
  return { anchors, path: null };
}

function buildGitGraphView(history: GitHistoryJson | null, reports: ReportMetadataJson[]): GitGraphView {
  const commits = new Map((history?.commits ?? []).map((commit) => [commit.hash, commit]));
  const children = history ? historyChildrenByHash(history) : new Map<string, GitHistoryCommitJson[]>();
  const anchors = historyAnchorsFromReports(reports, commits);
  if (anchors.length === 0) return { points: [], dottedGap: false };

  const ordered = orderGitGraphAnchors(anchors, children);
  const centers = ordered.path
    ? [0, ordered.path.length - 1]
    : ordered.anchors.map((_, index) => index * 7);
  const points = new Map<string, GitGraphPoint>();
  ordered.anchors.forEach((anchor, index) => {
    const aheadPreferred = index === 0 ? ordered.path?.slice(1) ?? [] : [];
    const behindPreferred = index === 1 ? ordered.path?.slice(0, -1).reverse() ?? [] : [];
    addGitGraphNeighborhood(points, anchor, centers[index] ?? 0, ordered.path ? 0 : index,
      commits, children, aheadPreferred, behindPreferred);
  });
  const path = ordered.path;
  path?.forEach((hash, index) => {
    const commit = commits.get(hash);
    if (commit) addGitGraphPoint(points, commit, index, 0, index === 0 || index === path.length - 1, true);
  });
  if (path && ordered.anchors.length > 1) {
    const earlier = ordered.anchors[0]!;
    const later = ordered.anchors[1]!;
    let remaining = 14 - points.size;
    const behind = collectGitGraphCandidates(earlier.hash,
      (hash) => commits.get(hash)?.parents ?? [], commits, 14);
    remaining -= addGitGraphCandidates(points, behind, centers[0] ?? 0, -1, 0, remaining);
    if (remaining > 0) {
      const ahead = collectGitGraphCandidates(later.hash,
        (hash) => (children.get(hash) ?? []).map((commit) => commit.hash), commits, 14);
      addGitGraphCandidates(points, ahead, centers[1] ?? 0, 1, 0, remaining);
    }
  }
  if (!path && ordered.anchors.length > 1) {
    const leftmost = Math.max(...Array.from(points.values()).filter((point) => point.group === 0).map((point) => point.layer));
    const rightmost = Math.min(...Array.from(points.values()).filter((point) => point.group === 1).map((point) => point.layer));
    const shift = leftmost + 2 - rightmost;
    for (const point of points.values()) if (point.group === 1) point.layer += shift;
  }

  return {
    points: Array.from(points.values()).sort((left, right) => left.group - right.group || left.layer - right.layer),
    dottedGap: ordered.anchors.length > 1 && ordered.path === null
  };
}

function layoutGitGraphPoints(points: GitGraphPoint[]): { positions: Map<string, GitGraphPosition>; width: number; height: number } {
  const layers = new Map<number, GitGraphPoint[]>();
  for (const point of points) {
    const column = layers.get(point.layer) ?? [];
    column.push(point);
    layers.set(point.layer, column);
  }
  const layerNumbers = Array.from(layers.keys());
  const minLayer = Math.min(...layerNumbers);
  const maxLayer = Math.max(...layerNumbers);
  const positions = new Map<string, GitGraphPosition>();
  let maxLanes = 1;
  for (const column of layers.values()) maxLanes = Math.max(maxLanes, column.length);
  for (const column of layers.values()) {
    column.sort((left, right) => Number(right.anchor) - Number(left.anchor) || right.commit.timestamp - left.commit.timestamp);
  }
  const labelLaneHeights = Array.from({ length: maxLanes }, (_, lane) => {
    let maxLines = 1;
    for (const column of layers.values()) {
      const point = column[lane];
      if (point) maxLines = Math.max(maxLines, wrapGitSubject(point.commit.subject).length + 1);
    }
    return maxLines * 12 + 10;
  });
  const labelLaneOffsets = labelLaneHeights.map((_, lane) =>
    labelLaneHeights.slice(0, lane).reduce((total, height) => total + height, 0));
  const labelStartY = 30 + maxLanes * 44 + 18;
  for (const [layer, column] of layers) {
    column.forEach((point, lane) => {
      positions.set(point.key, {
        point,
        x: 200 + (layer - minLayer) * 130,
        y: 30 + lane * 44,
        labelY: labelStartY + (labelLaneOffsets[lane] ?? 0)
      });
    });
  }
  return {
    positions,
    width: (maxLayer - minLayer) * 130 + 400,
    height: labelStartY + labelLaneHeights.reduce((total, height) => total + height, 0) + 8
  };
}

function renderGitGraphEdges(positions: Map<string, GitGraphPosition>, dottedGap: boolean): string {
  const paths: string[] = [];
  for (const child of positions.values()) {
    for (const parentHash of child.point.commit.parents) {
      const parent = positions.get(child.point.group.toString() + ":" + parentHash);
      if (!parent) continue;
      const middleX = (parent.x + child.x) / 2;
      paths.push('<path class="git-history-edge" d="M ' + parent.x + " " + parent.y
        + " C " + middleX + " " + parent.y + ", " + middleX + " " + child.y + ", " + child.x + " " + child.y + '"/>');
    }
  }
  if (dottedGap) {
    const left = Array.from(positions.values()).filter((position) => position.point.group === 0).sort((a, b) => b.x - a.x)[0];
    const right = Array.from(positions.values()).filter((position) => position.point.group === 1).sort((a, b) => a.x - b.x)[0];
    if (left && right && left.x < right.x) {
      const middleX = (left.x + right.x) / 2;
      paths.push('<path class="git-history-edge git-history-gap" d="M ' + left.x + " " + left.y
        + " C " + middleX + " " + left.y + ", " + middleX + " " + right.y + ", " + right.x + " " + right.y + '"/>');
    }
  }
  return paths.join("");
}

function wrapGitSubject(subject: string): string[] {
  const maxLineLength = 18;
  const words = subject.split(/\s+/).flatMap((word) => word.match(/.{1,18}/g) ?? []);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && line.length + word.length + 1 > maxLineLength) {
      lines.push(line);
      line = word;
    } else {
      line += (line ? " " : "") + word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function renderGitGraphNodes(positions: Map<string, GitGraphPosition>): string {
  return Array.from(positions.values()).map(({ point, x, y, labelY }) => {
    const className = point.anchor ? "git-history-node git-history-node-anchor" : "git-history-node";
    const label = point.commit.hash.slice(0, 7) + " " + point.commit.subject;
    const subjectLines = wrapGitSubject(point.commit.subject).map((line) => {
      return '<tspan x="0" dy="12">' + escapeHtml(line) + '</tspan>';
    }).join("");
    return '<g aria-label="' + escapeHtml(label) + '">'
      + '<circle class="' + className + '" cx="' + x + '" cy="' + y + '" r="7"/>'
      + '<g class="git-history-label" transform="translate(' + (x + 9) + " " + labelY + ')">'
      + '<text><tspan x="0">' + escapeHtml(point.commit.hash.slice(0, 7)) + '</tspan>'
      + subjectLines + '</text></g></g>';
  }).join("");
}

function renderGitHistoryGraph(
  container: HTMLElement,
  history: GitHistoryJson | null,
  reports: ReportMetadataJson[]
): void {
  const section = container.closest<HTMLElement>(".git-history");
  if (!section) return;
  const view = buildGitGraphView(history, reports);
  section.hidden = view.points.length === 0;
  if (section.hidden) {
    container.innerHTML = "";
    return;
  }
  const layout = layoutGitGraphPoints(view.points);
  const viewportWidth = container.clientWidth;
  const contentOffset = Math.max(0, (viewportWidth - layout.width) / 2);
  const svgWidth = Math.max(layout.width, viewportWidth);
  container.innerHTML = '<svg class="git-history-svg" role="img" aria-label="Git commit history" width="'
    + svgWidth + '" height="' + layout.height + '"><g transform="translate(' + contentOffset + ' 0)">'
    + renderGitGraphEdges(layout.positions, view.dottedGap) + renderGitGraphNodes(layout.positions) + '</g></svg>';
  container.scrollLeft = Math.max(0, (layout.width - viewportWidth) / 2);
}

function isReportSource(value: unknown): value is ReportSource {
  return value === "nightly" || value === "local";
}

function getRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

function getOptionalString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

function getOptionalBoolean(record: Record<string, unknown>, key: string): boolean | null {
  const value = record[key];
  return typeof value === "boolean" ? value : null;
}

function normalizeReportUrl(url: string): string {
  return url.endsWith("/") ? url : url + "/";
}

function currentReportUrl(): string {
  const url = new URL(window.location.href);
  let pathname = url.pathname;
  if (pathname.endsWith("/index.html")) {
    pathname = pathname.slice(0, -"/index.html".length);
  }
  return normalizeReportUrl(pathname);
}

function formatReportDate(timeEnd: string | null): string | null {
  if (!timeEnd) {
    return null;
  }
  const parsed = new Date(timeEnd);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return REPORT_DATE_FORMAT.format(parsed);
}

function getReportSource(metadata: ReportMetadataJson): ReportSource {
  return metadata.report_source ?? "local";
}

function buildCurrentReportLabel(metadata: ReportMetadataJson): string {
  return buildReportOptionLabel({
    url: currentReportUrl(),
    metadata
  });
}

function buildReportOptionLabel(entry: Record<string, unknown>): string {
  const metadata = getRecord(entry.metadata) ?? getRecord(entry.raw_metadata);
  const fallbackUrl = getOptionalString(entry, "url") ?? "Unknown report";
  if (metadata === null) {
    return fallbackUrl;
  }

  const commitHash = getOptionalString(metadata, "commit_hash");
  const shortCommit = commitHash ? commitHash.slice(0, 7) : null;
  const dirtyCommit = shortCommit
    ? shortCommit + (getOptionalBoolean(metadata, "dirty") ? "-dirty" : "")
    : null;
  const tagline = getOptionalString(metadata, "tagline");
  const branch = getOptionalString(metadata, "branch");
  const formattedDate = formatReportDate(getOptionalString(metadata, "time_end"));

  if (dirtyCommit) {
    let label = dirtyCommit;
    if (tagline) {
      label += ": " + tagline;
    }
    if (branch) {
      label += " (" + branch + ")";
    }
    if (formattedDate) {
      label += " (" + formattedDate + ")";
    }
    return label;
  }

  if (tagline) {
    let label = tagline;
    if (branch) {
      label += " (" + branch + ")";
    }
    if (formattedDate) {
      label += " (" + formattedDate + ")";
    }
    return label;
  }

  const suffixes: string[] = [];
  if (branch) {
    suffixes.push("(" + branch + ")");
  }
  if (formattedDate) {
    suffixes.push("(" + formattedDate + ")");
  }
  return suffixes.length > 0 ? suffixes.join(" ") : fallbackUrl;
}

function populateCompareSelect(
  select: HTMLSelectElement,
  reportEntries: Record<string, unknown>[],
  selectedUrl: string
): void {
  select.innerHTML = "";
  for (const entry of reportEntries) {
    const url = getOptionalString(entry, "url");
    if (!url) {
      continue;
    }
    const option = document.createElement("option");
    option.value = url;
    option.textContent = buildReportOptionLabel(entry);
    option.selected = normalizeReportUrl(url) === normalizeReportUrl(selectedUrl);
    select.appendChild(option);
  }
}

function installCompareSelectDropdown(
  dropdown: HTMLDetailsElement,
  searchInput: HTMLInputElement,
  select: HTMLSelectElement,
  noMatchesMessage: HTMLElement
): void {
  const optionsContainer = dropdown.querySelector<HTMLElement>(".report-dropdown-options");
  const selectedLabel = dropdown.querySelector<HTMLElement>(".report-dropdown-selected");
  if (!optionsContainer || !selectedLabel) return;

  const renderOptions = (): void => {
    const query = searchInput.value.trim().toLowerCase();
    const matches = Array.from(select.options).filter((option) => (option.textContent ?? "").toLowerCase().includes(query));
    optionsContainer.replaceChildren();
    for (const option of matches) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "report-dropdown-option";
      button.classList.toggle("is-loaded", option.dataset.loaded === "true");
      button.textContent = option.textContent ?? option.value;
      button.addEventListener("click", () => {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        selectedLabel.textContent = button.textContent;
        searchInput.value = "";
        renderOptions();
        dropdown.open = false;
      });
      optionsContainer.appendChild(button);
    }
    noMatchesMessage.hidden = matches.length > 0;
  };
  select.addEventListener("change", renderOptions);
  selectedLabel.textContent = select.selectedOptions[0]?.textContent ?? "Select a report";
  renderOptions();
  dropdown.addEventListener("toggle", () => {
    if (!dropdown.open) return;
    searchInput.value = "";
    renderOptions();
    searchInput.focus();
  });
  searchInput.addEventListener("input", renderOptions);
  document.addEventListener("click", (event) => {
    if (event.target instanceof Node && !dropdown.contains(event.target)) dropdown.open = false;
  });
}

function setCompareModeVisibility(
  reportSource: ReportSource,
  leftSelectField: HTMLElement,
  rightSelectField: HTMLElement,
  leftFileField: HTMLElement,
  rightFileField: HTMLElement
): void {
  const useNightly = reportSource === "nightly";
  leftSelectField.hidden = !useNightly;
  rightSelectField.hidden = !useNightly;
  leftFileField.hidden = useNightly;
  rightFileField.hidden = useNightly;
}

async function loadCompareControls(
  container: HTMLElement,
  leftSelectField: HTMLElement,
  rightSelectField: HTMLElement,
  leftFileField: HTMLElement,
  rightFileField: HTMLElement,
  leftSelect: HTMLSelectElement,
  rightSelect: HTMLSelectElement,
  leftFileInput: HTMLInputElement,
  rightFileInput: HTMLInputElement,
  compareStatus: HTMLElement,
  currentMetadata: ReportMetadataJson
): Promise<GitHistoryJson | null> {
  const reportSource = getReportSource(currentMetadata);
  setCompareModeVisibility(reportSource, leftSelectField, rightSelectField, leftFileField, rightFileField);
  if (reportSource === "local") {
    variationHistory = null;
    variationIndexReports = [];
    leftSelect.innerHTML = "";
    rightSelect.innerHTML = "";
    leftFileInput.value = "";
    rightFileInput.value = "";
    container.hidden = false;
    compareStatus.hidden = false;
    compareStatus.classList.remove("error");
    compareStatus.textContent = "Choose local report.json files or leave a side empty to use the current report.";
    return null;
  }
  try {
    const response = await fetch("reports-index.json");
    if (!response.ok) {
      throw new Error("HTTP " + response.status + " while loading reports-index.json");
    }

    const raw: unknown = await response.json();
    if (!isReportsIndexJson(raw)) {
      throw new Error("reports-index.json had an unexpected shape");
    }

    const reportEntries = raw.reports.flatMap((entry) => {
      const record = getRecord(entry);
      return record === null ? [] : [record];
    });
    if (reportEntries.length === 0) {
      throw new Error("reports-index.json did not contain any reports");
    }

    const currentUrl = currentReportUrl();
    reportEntries.unshift({
      url: currentUrl,
      metadata: currentMetadata
    });

    populateCompareSelect(leftSelect, reportEntries, currentUrl);
    populateCompareSelect(rightSelect, reportEntries, currentUrl);

    container.hidden = false;
    compareStatus.hidden = true;
    compareStatus.textContent = "";
    compareStatus.classList.remove("error");
    variationHistory = raw.git_history ?? null;
    variationIndexReports = reportEntries;
    return raw.git_history ?? null;
  } catch (error: unknown) {
    container.hidden = false;
    leftSelect.innerHTML = '<option selected>Compare unavailable</option>';
    rightSelect.innerHTML = '<option selected>Compare unavailable</option>';
    compareStatus.hidden = false;
    compareStatus.classList.add("error");
    const message = error instanceof Error ? error.message : String(error);
    compareStatus.textContent = "Failed to load available reports: " + message;
    return null;
  }
}

function joinReportPath(reportUrl: string, fileName: string): string {
  const normalizedUrl = normalizeReportUrl(reportUrl);
  return normalizedUrl + fileName;
}

async function fetchReportJson(reportUrl: string): Promise<ReportJson> {
  const response = await fetch(joinReportPath(reportUrl, "report.json"));
  if (!response.ok) {
    throw new Error("HTTP " + response.status + " while loading " + joinReportPath(reportUrl, "report.json"));
  }

  const raw: unknown = await response.json();
  const report = parseReportJson(raw);
  if (report === null) {
    throw new Error(joinReportPath(reportUrl, "report.json") + " had an unexpected shape");
  }
  return report;
}

function getVariationCandidates(window: VariationHistoryWindow): VariationReportCandidate[] {
  const commitHashes = new Set(window.commits.map((commit) => commit.hash));
  const candidates = new Map<string, VariationReportCandidate>();
  const add = (candidate: VariationReportCandidate): void => {
    const key = [candidate.metadata.commit_hash, candidate.metadata.time_end, candidate.metadata.tagline].join("|");
    if (candidate.metadata.commit_hash && commitHashes.has(candidate.metadata.commit_hash)) candidates.set(key, candidate);
  };
  for (const report of variationActiveReports) add({ url: null, metadata: report.metadata, report });
  for (const entry of variationIndexReports) {
    const metadata = getRecord(entry.metadata) ?? getRecord(entry.raw_metadata);
    const url = getOptionalString(entry, "url");
    if (metadata && url && isReportMetadataJson(metadata)) add({ url, metadata });
  }
  return Array.from(candidates.values());
}

async function loadVariationCandidate(candidate: VariationReportCandidate): Promise<ReportJson> {
  if (candidate.report) return candidate.report;
  if (!candidate.url) throw new Error("A historical report has no URL");
  let pending = variationReportCache.get(candidate.url);
  if (!pending) {
    pending = fetchReportJson(candidate.url);
    variationReportCache.set(candidate.url, pending);
  }
  return pending;
}

async function loadVariationData(window: VariationHistoryWindow, metric: VariationMetricDescriptor): Promise<VariationChartDatum[]> {
  const candidates = getVariationCandidates(window);
  const commits = new Map(window.commits.map((commit) => [commit.hash, commit]));
  const loaded = await Promise.allSettled(candidates.map(loadVariationCandidate));
  return loaded.flatMap((result, index) => {
    if (result.status !== "fulfilled") return [];
    const report = result.value;
    const commit = commits.get(candidates[index]?.metadata.commit_hash ?? report.metadata.commit_hash ?? "");
    const value = getVariationMetric(report, metric);
    return commit && value !== null && Number.isFinite(value) ? [{ report, commit, value }] : [];
  }).sort((left, right) => left.commit.timestamp - right.commit.timestamp
    || left.commit.hash.localeCompare(right.commit.hash)
    || (left.report.metadata.time_end ?? "").localeCompare(right.report.metadata.time_end ?? ""));
}

function formatVariationValue(value: number, metric: VariationMetricDescriptor): string {
  if (["overall", "displayed", "segment", "segmentStddev", "selectorTime", "selectorStddev"].includes(metric.kind)) {
    return formatSignedCycles(BigInt(Math.round(value)));
  }
  if (metric.kind === "speedup") return value.toFixed(3) + "x";
  if (metric.kind === "segmentChange" || metric.kind === "selectorChange" || metric.kind === "selectorTimeChange") {
    return (value < 0 ? "-" : "+") + Math.abs(value).toFixed(3) + "%";
  }
  return metric.kind === "context" ? value.toFixed(3) + "%" : NUMBER_FORMAT.format(value);
}

function layoutVariationChart(window: VariationHistoryWindow, data: VariationChartDatum[]): VariationChartLayout {
  const left = 92, right = 150, top = 24, bottom = 140;
  const width = Math.max(720, left + right + Math.max(0, window.commits.length - 1) * 105);
  const height = 360;
  const xPositions = new Map(window.commits.map((commit, index) => [
    commit.hash,
    window.commits.length === 1 ? width / 2 : left + index * (width - left - right) / (window.commits.length - 1)
  ]));
  const min = Math.min(...data.map((point) => point.value));
  const max = Math.max(...data.map((point) => point.value));
  const padding = (max - min) * 0.1 || Math.abs(max || min) * 0.1 || 1;
  const low = min - padding, high = max + padding;
  const yPosition = (value: number) => top + (high - value) * (height - top - bottom) / (high - low);
  return {
    width,
    height,
    axisWidth: left,
    xPositions,
    yTicks: Array.from({ length: 5 }, (_, index) => high - index * (high - low) / 4),
    yPosition
  };
}

function positionVariationPoints(data: VariationChartDatum[], layout: VariationChartLayout): VariationPlotPoint[] {
  const grouped = new Map<string, VariationChartDatum[]>();
  for (const datum of data) grouped.set(datum.commit.hash, [...(grouped.get(datum.commit.hash) ?? []), datum]);
  return Array.from(grouped.values()).flatMap((reports) => reports.map((datum, index) => {
    const spread = (index - (reports.length - 1) / 2) * Math.min(12, 30 / reports.length);
    return { datum, x: (layout.xPositions.get(datum.commit.hash) ?? 0) + spread, y: layout.yPosition(datum.value) };
  }));
}

function renderVariationGrid(layout: VariationChartLayout): string {
  return layout.yTicks.map((value) => {
    const y = layout.yPosition(value);
    return '<line class="variation-grid" x1="' + layout.axisWidth + '" x2="' + (layout.width - 30)
      + '" y1="' + y + '" y2="' + y + '"/>';
  }).join("");
}

function renderVariationYAxis(layout: VariationChartLayout, metric: VariationMetricDescriptor): string {
  const labels = layout.yTicks.map((value) => {
    const y = layout.yPosition(value);
    return '<line class="variation-y-axis-tick" x1="' + (layout.axisWidth - 5) + '" x2="' + layout.axisWidth
      + '" y1="' + y + '" y2="' + y + '"/><text class="variation-axis-label" x="4" y="' + (y + 4) + '">'
      + escapeHtml(formatVariationValue(value, metric)) + '</text>';
  }).join("");
  return '<svg class="variation-y-axis" role="img" aria-label="Y-axis values" width="' + layout.axisWidth
    + '" height="' + layout.height + '"><rect class="variation-y-axis-background" width="' + layout.axisWidth
    + '" height="' + layout.height + '"/>' + labels
    + '<line class="variation-y-axis-border" x1="' + (layout.axisWidth - 1) + '" x2="' + (layout.axisWidth - 1)
    + '" y1="24" y2="' + (layout.height - 140) + '"/></svg>';
}

function renderVariationCommitLabels(window: VariationHistoryWindow, layout: VariationChartLayout): string {
  return window.commits.map((commit) => {
    const x = layout.xPositions.get(commit.hash) ?? 0;
    return '<text class="variation-axis-label" transform="translate(' + (x + 5) + ' ' + (layout.height - 104) + ') rotate(28)">'
      + '<tspan>' + escapeHtml(commit.hash.slice(0, 7)) + '</tspan><tspan x="0" dy="12">'
      + escapeHtml(commit.subject.slice(0, 24)) + '</tspan></text>';
  }).join("");
}

function renderVariationHistoryAxis(window: VariationHistoryWindow, layout: VariationChartLayout): string {
  const axisY = layout.height - 132;
  const edges = window.commits.slice(1).map((commit, index) => {
    const previous = window.commits[index]!;
    const adjacent = commit.parents.includes(previous.hash) || previous.parents.includes(commit.hash);
    const className = adjacent ? "variation-history-edge" : "variation-history-edge variation-gap";
    return '<line class="' + className + '" x1="' + layout.xPositions.get(previous.hash) + '" x2="'
      + layout.xPositions.get(commit.hash) + '" y1="' + axisY + '" y2="' + axisY + '"/>';
  }).join("");
  const anchors = new Set(window.anchors);
  const nodes = window.commits.map((commit) => {
    const className = anchors.has(commit.hash)
      ? "variation-history-node variation-history-node-anchor" : "variation-history-node";
    const x = layout.xPositions.get(commit.hash) ?? 0;
    return '<circle class="' + className + '" cx="' + x + '" cy="' + axisY + '" r="4"><title>'
      + escapeHtml(commit.hash.slice(0, 7) + " " + commit.subject) + '</title></circle>';
  }).join("");
  return edges + nodes;
}

function renderVariationSeries(points: VariationPlotPoint[], window: VariationHistoryWindow, layout: VariationChartLayout, metric: VariationMetricDescriptor): string {
  const anchorXs = window.anchors.map((hash) => layout.xPositions.get(hash)).filter((x): x is number => x !== undefined);
  const gapStart = Math.min(...anchorXs), gapEnd = Math.max(...anchorXs);
  const gapMiddle = (gapStart + gapEnd) / 2;
  const lines = points.slice(1).map((point, index) => {
    const previous = points[index]!;
    const dotted = window.dottedGap && previous.x < gapMiddle && point.x >= gapMiddle;
    return '<path class="variation-line' + (dotted ? ' variation-gap' : '') + '" d="M ' + previous.x + ' ' + previous.y + ' L ' + point.x + ' ' + point.y + '"/>';
  }).join("");
  const circles = points.map((point) => {
    const value = formatVariationValue(point.datum.value, metric);
    const description = point.datum.commit.hash.slice(0, 7) + " "
      + (point.datum.report.metadata.time_end ?? "") + ": " + value;
    return '<g class="variation-point-group"><circle class="variation-point" tabindex="0" cx="' + point.x
      + '" cy="' + point.y + '" r="4" aria-label="' + escapeHtml(description) + '"><title>'
      + escapeHtml(description) + '</title></circle><text class="variation-point-value" x="' + (point.x + 9)
      + '" y="' + point.y + '" dominant-baseline="middle">' + escapeHtml(value) + '</text></g>';
  }).join("");
  const changes = points.slice(1).map((point, index) => {
    const previous = points[index]!;
    const change = getVariationChange(point.datum.value, previous.datum.value);
    if (change === null) return "";
    const sign = change < 0 ? "-" : "+";
    return '<text class="variation-change-label" x="' + point.x + '" y="' + (point.y - 8)
      + '" text-anchor="middle">' + sign + Math.round(Math.abs(change)) + '%</text>';
  }).join("");
  return lines + circles + changes;
}

function renderVariationSvg(window: VariationHistoryWindow, data: VariationChartDatum[], metric: VariationMetricDescriptor): string {
  const layout = layoutVariationChart(window, data);
  const points = positionVariationPoints(data, layout);
  return '<div class="variation-chart-track" style="width:' + layout.width + 'px;height:' + layout.height + 'px">'
    + '<svg class="variation-chart-svg" role="img" aria-label="Metric values across commits with reports" width="'
    + layout.width + '" height="' + layout.height + '">' + renderVariationGrid(layout)
    + renderVariationHistoryAxis(window, layout)
    + renderVariationSeries(points, window, layout, metric)
    + renderVariationCommitLabels(window, layout) + '</svg>' + renderVariationYAxis(layout, metric) + '</div>';
}

async function readReportJsonFile(file: File): Promise<ReportJson> {
  const raw: unknown = JSON.parse(await file.text());
  const report = parseReportJson(raw);
  if (report === null) {
    throw new Error(file.name + " had an unexpected shape");
  }
  return report;
}

async function resolveFileSelection(
  input: HTMLInputElement,
  fallbackReport: ReportJson,
  fallbackLabel: string
): Promise<LoadedReport> {
  const file = input.files?.[0];
  if (!file) {
    return {
      label: fallbackLabel,
      report: fallbackReport
    };
  }
  return {
    label: file.name,
    report: await readReportJsonFile(file)
  };
}

function setCompareStatus(compareStatus: HTMLElement, message: string, isError: boolean): void {
  compareStatus.hidden = false;
  compareStatus.classList.toggle("error", isError);
  compareStatus.textContent = message;
}

function formatWebsiteCount(count: number): string {
  return count.toString() + " " + (count === 1 ? "website" : "websites");
}

function renderSingleReportList(
  list: HTMLElement,
  report: ReportJson,
  label: string | null
): void {
  const websites = buildReportWebsiteViews(report);
  const headerHtml = label === null
    ? ""
    : '<h3 class="compare-column-header">' + renderCompareHeaderHtml(report.metadata, label) + '</h3>';

  list.innerHTML = [
    headerHtml,
    websites.map((website) => {
      return renderWebsite(website);
    }).join(""),
  ].join("");
  installWebsiteDetailsHandlers(list, websites);
}

function renderDefaultReportList(
  list: HTMLElement,
  byTotal: HTMLButtonElement,
  bySlow: HTMLButtonElement,
  report: ReportJson
): void {
  renderSingleReportList(list, report, null);
  sortBy("totalCycles", byTotal, list, byTotal, bySlow);
}

function hideCompareResults(compareResults: HTMLElement): void {
  compareResults.innerHTML = "";
  compareResults.hidden = true;
}

function installCompareHandler(
  currentReport: ReportJson,
  compareButton: HTMLButtonElement,
  leftOnlyButton: HTMLButtonElement,
  rightOnlyButton: HTMLButtonElement,
  reportSource: ReportSource,
  leftSelect: HTMLSelectElement,
  rightSelect: HTMLSelectElement,
  leftFileInput: HTMLInputElement,
  rightFileInput: HTMLInputElement,
  compareStatus: HTMLElement,
  list: HTMLElement,
  sortControls: HTMLElement,
  compareResults: HTMLElement,
  gitHistoryGraph: HTMLElement,
  gitHistory: GitHistoryJson | null,
  byTotal: HTMLButtonElement,
  bySlow: HTMLButtonElement
): void {
  const setButtonsDisabled = (disabled: boolean): void => {
    compareButton.disabled = disabled;
    leftOnlyButton.disabled = disabled;
    rightOnlyButton.disabled = disabled;
  };

  const currentLabel = buildCurrentReportLabel(currentReport.metadata);
  const markLoadedSelection = (select: HTMLSelectElement): void => {
    for (const option of select.options) {
      option.dataset.loaded = option.selected ? "true" : "false";
    }
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const loadSelectedReport = async (side: CompareSide): Promise<LoadedReport> => {
    if (reportSource === "nightly") {
      const select = side === "left" ? leftSelect : rightSelect;
      const report = await fetchReportJson(select.value);
      return {
        label: select.selectedOptions[0]?.textContent ?? (side === "left" ? "Left report" : "Right report"),
        report
      };
    }
    const input = side === "left" ? leftFileInput : rightFileInput;
    return resolveFileSelection(input, currentReport, currentLabel);
  };

  const renderTwoSided = async (): Promise<void> => {
    const [leftLoadedReport, rightLoadedReport] = await Promise.all([
      loadSelectedReport("left"),
      loadSelectedReport("right")
    ]);
    variationActiveReports = [leftLoadedReport.report, rightLoadedReport.report];
    renderCompareResults(
      compareResults,
      leftLoadedReport.report,
      rightLoadedReport.report,
      leftLoadedReport.label,
      rightLoadedReport.label
    );
    installCompareSortHandlers(compareResults);
    const defaultSortButton = compareResults.querySelector<HTMLButtonElement>(
      '.compare-sort-controls button[data-compare-side="left"][data-sort-key="totalCycles"]'
    );
    if (defaultSortButton) {
      sortCompareRows(compareResults, "left", "totalCycles", defaultSortButton);
    }
    syncCompareDetails(compareResults);
    list.hidden = true;
    sortControls.hidden = true;
    document.body.classList.add("compare-active");
    renderGitHistoryGraph(gitHistoryGraph, gitHistory, [
      leftLoadedReport.report.metadata,
      rightLoadedReport.report.metadata
    ]);
    setCompareStatus(
      compareStatus,
      "Showing compare view for " + formatWebsiteCount(leftLoadedReport.report.websites.length) + " on the left and "
        + formatWebsiteCount(rightLoadedReport.report.websites.length) + " on the right.",
      false
    );
    markLoadedSelection(leftSelect);
    markLoadedSelection(rightSelect);
  };

  const renderOneSided = async (side: "left" | "right"): Promise<void> => {
    const loadedReport = await loadSelectedReport(side);
    variationActiveReports = [loadedReport.report];
    renderSingleReportList(list, loadedReport.report, loadedReport.label);
    hideCompareResults(compareResults);
    list.hidden = false;
    sortControls.hidden = false;
    document.body.classList.remove("compare-active");
    renderGitHistoryGraph(gitHistoryGraph, gitHistory, [loadedReport.report.metadata]);
    sortBy("totalCycles", byTotal, list, byTotal, bySlow);
    setCompareStatus(
      compareStatus,
      "Showing " + (side === "left" ? "left" : "right") + " report only for "
        + formatWebsiteCount(loadedReport.report.websites.length) + ".",
      false
    );
    markLoadedSelection(side === "left" ? leftSelect : rightSelect);
  };

  const installAction = (
    button: HTMLButtonElement,
    loadingMessage: string,
    action: () => Promise<void>
  ): void => {
    button.addEventListener("click", async () => {
      setButtonsDisabled(true);
      setCompareStatus(compareStatus, loadingMessage, false);

      try {
        await action();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        hideCompareResults(compareResults);
        document.body.classList.remove("compare-active");
        setCompareStatus(compareStatus, "Failed to load compare reports: " + message, true);
      } finally {
        setButtonsDisabled(false);
      }
    });
  };

  installAction(compareButton, "Loading selected reports...", renderTwoSided);
  installAction(leftOnlyButton, "Loading left report...", async () => {
    await renderOneSided("left");
  });
  installAction(rightOnlyButton, "Loading right report...", async () => {
    await renderOneSided("right");
  });
}

function buildSelectorRows(stats: SelectorStatsJson): SelectorRow[] {
  const rows = Object.entries(stats.means_cycles).map(([selector, meanCycles]) => {
    const stddevCycles = stats.stddevs_cycles[selector];
    if (stddevCycles === undefined) {
      throw new Error("Missing stddev for selector: " + selector);
    }
    return {
      selector,
      meanCycles: toBigInt(meanCycles),
      stddevCycles: toBigInt(stddevCycles),
      rejectCount: stats.slow_reject_counts?.[selector] ?? null,
      resultCounts: SELECTOR_RESULT_COUNTS.map(([key]) => stats[key]?.[selector] ?? null)
    };
  });
  rows.sort((left, right) => {
    if (left.meanCycles === right.meanCycles) {
      return left.selector.localeCompare(right.selector);
    }
    return left.meanCycles > right.meanCycles ? -1 : 1;
  });
  return rows.slice(0, MAX_SLOW_REJECT_ROWS);
}

function buildBar(
  label: string,
  summary: BenchmarkRunSummaryJson,
  selectorsSummary: SelectorStatsSource,
  includePreprocessing: PreprocessingSummaryJson | null,
  showExpandedDetails = true
): BarView {
  const means = summary.times.means;
  const stddevs = summary.times.stddevs;
  const buildingStylist: SegmentView = {
    kind: "buildingStylist",
    meanCycles: toBigInt(means.building_stylist_cycles ?? 0),
    stddevCycles: toBigInt(stddevs.building_stylist_cycles ?? 0)
  };
  const timedStages: readonly (readonly [SegmentKind, keyof TimingsJsonBody])[] = [
    ["updatingBloomFilter", "updating_bloom_filter_cycles"],
    ["checkingStyleSharing", "checking_style_sharing_cycles"],
    ["queryingSelectorMap", "querying_selector_map_cycles"],
    ["fastRejecting", "fast_rejecting_cycles"],
    ["slowMatching", "slow_matching_cycles"],
    ["slowRejecting", "slow_rejecting_cycles"],
    ["slowAccepting", "slow_accepting_cycles"],
    ["insertingIntoSharingCache", "inserting_into_sharing_cache_cycles"]
  ];
  const measuredMatchDurations: SegmentView[] = [];
  for (const [kind, field] of timedStages) {
    if (means.slow_matching_cycles !== undefined && (kind === "slowRejecting" || kind === "slowAccepting")) {
      continue;
    }
    const meanCycles = means[field];
    if (meanCycles === undefined) {
      continue;
    }
    const stddevCycles = stddevs[field];
    measuredMatchDurations.push({
      kind,
      meanCycles: toBigInt(meanCycles),
      stddevCycles: stddevCycles === undefined ? null : toBigInt(stddevCycles)
    });
  }
  const totalMatchingCycles = toBigInt(means.total_matching_cycles ?? summary.mean_cycles);
  const totalMatching: SegmentView = {
    kind: "totalMatching",
    meanCycles: totalMatchingCycles,
    stddevCycles: stddevs.total_matching_cycles === undefined
      ? null
      : toBigInt(stddevs.total_matching_cycles)
  };
  const measuredMatchSum = measuredMatchDurations.reduce((sum, segment) => {
    return sum + segment.meanCycles;
  }, 0n);
  if (measuredMatchDurations.length === 0) {
    measuredMatchDurations.push(totalMatching);
  } else {
    measuredMatchDurations.push({
      kind: "other",
      meanCycles: totalMatchingCycles - measuredMatchSum,
      stddevCycles: null
    });
  }

  const segments: SegmentView[] = [];
  if (includePreprocessing) {
    const {
      indexingCycles,
      otherPreprocessingCycles,
      distributionCycles
    } = getPreprocessingBreakdown(includePreprocessing);
    segments.push({ kind: "indexing", meanCycles: indexingCycles, stddevCycles: null });
    segments.push({ kind: "otherPreprocessing", meanCycles: otherPreprocessingCycles, stddevCycles: null });
    segments.push({ kind: "distribution", meanCycles: distributionCycles, stddevCycles: null });
  }
  segments.push(buildingStylist, ...measuredMatchDurations);

  const totalCycles = segments.reduce((sum, segment) => {
    return sum + segment.meanCycles;
  }, 0n);
  const totalLengthCycles = segments.reduce((sum, segment) => {
    return sum + (segment.meanCycles > 0n ? segment.meanCycles : 0n);
  }, 0n);
  const slowRejectSegment = segments.find((segment) => segment.kind === "slowRejecting");
  const rejectCounts = summary.aggregateRejects ?? {
    sharing: calculateSharingRejects(summary.counts),
    selectorMap: calculateSelectorMapRejects(summary.counts)
  };

  return {
    label,
    segments,
    totalMatching,
    totalCycles,
    totalLengthCycles,
    slowRejectCycles: slowRejectSegment?.meanCycles ?? 0n,
    ...(summary.counts === undefined ? {} : { counts: summary.counts }),
    sharingRejects: rejectCounts.sharing,
    selectorMapRejects: rejectCounts.selectorMap,
    selectorsSummary,
    showExpandedDetails
  };
}

function buildWebsiteBars(
  website: WebsiteJson,
  getAggregateSelectors: (() => SelectorsSummaryJson) | null = null
): BarView[] {
  const getSelectors = (key: keyof SelectorsSummaryJson): SelectorStatsSource => {
    if (getAggregateSelectors === null) {
      return website.selector_slow_rejects_summary[key] ?? emptySelectorStats();
    }
    return () => getAggregateSelectors()[key] ?? emptySelectorStats();
  };
  const baseline = buildBar("Baseline", website.summary.baseline, getSelectors("baseline"), null);
  const bars = [baseline];
  const withBlessList = website.summary.with_bless_list;
  const withBlessListSelectors = website.selector_slow_rejects_summary.with_bless_list;
  if (withBlessList !== undefined && withBlessListSelectors !== undefined) {
    bars.push(buildBar("With Bless List", withBlessList, getSelectors("with_bless_list"), null));
  }
  bars.push(
    buildBar("After Preprocessing", website.summary.after_preprocessing, getSelectors("after_preprocessing"), null, false),
    buildBar("With Preprocessing", website.summary.after_preprocessing, getSelectors("after_preprocessing"), website.summary.preprocessing)
  );
  const baselineSegmentCycles = new Map(baseline.segments.map((segment) => [segment.kind, segment.meanCycles]));
  baselineSegmentCycles.set("totalMatching", baseline.totalMatching.meanCycles);
  return bars.map((bar) => bar === baseline ? bar : {
    ...bar,
    baselineTotalCycles: baseline.totalCycles,
    baselineSegmentCycles
  });
}

function buildWebsiteView(
  website: WebsiteJson,
  aggregateBars: readonly BarView[],
  isAggregate = false,
  getAggregateSelectors: (() => SelectorsSummaryJson) | null = null
): WebsiteView {
  const bars = buildWebsiteBars(website, getAggregateSelectors);
  const contextBars = bars.map((bar, index) => {
    const aggregateBar = aggregateBars[index];
    if (!aggregateBar) {
      throw new Error("Missing aggregate bar for " + bar.label);
    }
    return {
      label: bar.label,
      totalLengthCycles: bar.totalLengthCycles,
      aggregateTotalLengthCycles: aggregateBar.totalLengthCycles
    };
  });
  const summaryMaxBarLengthCycles = bars.reduce((max, bar) => {
    return bar.totalLengthCycles > max ? bar.totalLengthCycles : max;
  }, 0n);

  const totalSortKeyCycles = bars.reduce((max, bar) => {
    return bar.totalCycles > max ? bar.totalCycles : max;
  }, 0n);
  const slowRejectSortKeyCycles = bars.reduce((max, bar) => {
    return bar.slowRejectCycles > max ? bar.slowRejectCycles : max;
  }, 0n);

  const legendKinds = SEGMENT_ORDER.filter((kind) => {
    return bars.some((bar) => {
      return bar.segments.some((segment) => segment.kind === kind);
    });
  });

  return {
    name: website.website,
    isAggregate,
    contextBars,
    bars,
    summaryMaxBarLengthCycles,
    totalSortKeyCycles,
    slowRejectSortKeyCycles,
    legendKinds: [...legendKinds]
  };
}

function sumNumbers(values: number[]): number {
  return values.reduce((sum, value) => {
    return sum + value;
  }, 0);
}

function sumOptionalNumbers(values: (number | undefined)[]): number | undefined {
  if (values.some((value) => value === undefined)) {
    return undefined;
  }
  return sumNumbers(values as number[]);
}

function calculateSharingRejects(counts: CountingStatsJson | undefined): number | null {
  if (counts === undefined) {
    return null;
  }
  if (counts.num_selectors === undefined || counts.sharing_accepts === undefined) {
    return null;
  }
  return counts.num_selectors * counts.sharing_instances - counts.sharing_accepts;
}

function calculateSelectorMapRejects(counts: CountingStatsJson | undefined): number | null {
  if (counts === undefined) {
    return null;
  }
  if (counts.num_elements === undefined || counts.num_selectors === undefined) {
    return null;
  }
  return (counts.num_elements - counts.sharing_instances) * counts.num_selectors
    - counts.selector_map_hits
    - (counts.tail_selector_map_hits ?? 0);
}

function sumNullableNumbers(values: (number | null)[]): number | null {
  const knownValues = values.filter((value): value is number => value !== null);
  return knownValues.length === values.length ? sumNumbers(knownValues) : null;
}

function combineStddevs(values: number[]): number {
  return Math.round(Math.sqrt(values.reduce((sum, value) => {
    return sum + (value * value);
  }, 0)));
}

function combineOptionalStddevs(values: (number | undefined)[]): number | undefined {
  if (values.some((value) => value === undefined)) {
    return undefined;
  }
  return combineStddevs(values as number[]);
}

function sumRecordValues(records: Record<string, number>[]): Record<string, number> {
  const summed: Record<string, number> = {};
  for (const record of records) {
    for (const [key, value] of Object.entries(record)) {
      summed[key] = (summed[key] ?? 0) + value;
    }
  }
  return summed;
}

function sumOptionalRecordValues(records: (Record<string, number> | undefined)[]): Record<string, number> | undefined {
  return records.some((record) => record === undefined)
    ? undefined
    : sumRecordValues(records as Record<string, number>[]);
}

function aggregateBenchmarkRunSummary(summaries: BenchmarkRunSummaryJson[]): BenchmarkRunSummaryJson {
  const counts = summaries.every((summary) => summary.counts !== undefined)
    ? summaries.map((summary) => summary.counts!)
    : undefined;
  const numElements = counts
    ?.map((summary) => summary.num_elements)
    .filter((value): value is number => value !== undefined) ?? [];
  const hasCompleteElementCounts = numElements.length === summaries.length;
  const aggregateCounts = counts === undefined ? undefined : {
    ...(hasCompleteElementCounts ? { num_elements: sumNumbers(numElements) } : {}),
    num_selectors: sumNumbers(counts.map((summary) => summary.num_selectors ?? 0)),
    sharing_instances: sumNumbers(counts.map((summary) => summary.sharing_instances)),
    sharing_misses: sumNumbers(counts.map((summary) => summary.sharing_misses ?? 0)),
    sharing_accepts: sumNumbers(counts.map((summary) => summary.sharing_accepts ?? 0)),
    selector_map_hits: sumNumbers(counts.map((summary) => summary.selector_map_hits)),
    tail_selector_map_hits: sumNumbers(counts.map((summary) => summary.tail_selector_map_hits ?? 0)),
    bless_list_hits: sumNumbers(counts.map((summary) => summary.bless_list_hits ?? 0)),
    fast_rejects: sumNumbers(counts.map((summary) => summary.fast_rejects)),
    activation_slow_rejects: sumOptionalNumbers(counts.map((summary) => summary.activation_slow_rejects)),
    activation_slow_accepts: sumOptionalNumbers(counts.map((summary) => summary.activation_slow_accepts)),
    slow_rejects: sumNumbers(counts.map((summary) => summary.slow_rejects)),
    slow_accepts: sumNumbers(counts.map((summary) => summary.slow_accepts))
  };
  return {
    mean_cycles: sumNumbers(summaries.map((summary) => summary.mean_cycles)),
    aggregateRejects: {
      sharing: sumNullableNumbers(summaries.map((summary) => calculateSharingRejects(summary.counts))),
      selectorMap: sumNullableNumbers(summaries.map((summary) => calculateSelectorMapRejects(summary.counts)))
    },
    ...(aggregateCounts === undefined ? {} : { counts: aggregateCounts }),
    times: {
      means: {
        building_stylist_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.building_stylist_cycles)),
        total_matching_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.total_matching_cycles)),
        updating_bloom_filter_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.updating_bloom_filter_cycles)),
        slow_matching_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.slow_matching_cycles)),
        slow_rejecting_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.slow_rejecting_cycles)),
        slow_accepting_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.slow_accepting_cycles)),
        fast_rejecting_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.fast_rejecting_cycles)),
        checking_style_sharing_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.checking_style_sharing_cycles)),
        inserting_into_sharing_cache_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.inserting_into_sharing_cache_cycles)),
        querying_selector_map_cycles: sumOptionalNumbers(summaries.map((summary) => summary.times.means.querying_selector_map_cycles))
      },
      stddevs: {
        building_stylist_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.building_stylist_cycles)),
        total_matching_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.total_matching_cycles)),
        updating_bloom_filter_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.updating_bloom_filter_cycles)),
        slow_matching_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.slow_matching_cycles)),
        slow_rejecting_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.slow_rejecting_cycles)),
        slow_accepting_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.slow_accepting_cycles)),
        fast_rejecting_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.fast_rejecting_cycles)),
        checking_style_sharing_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.checking_style_sharing_cycles)),
        inserting_into_sharing_cache_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.inserting_into_sharing_cache_cycles)),
        querying_selector_map_cycles: combineOptionalStddevs(summaries.map((summary) => summary.times.stddevs.querying_selector_map_cycles))
      }
    }
  };
}

function aggregateSelectorStats(stats: SelectorStatsJson[]): SelectorStatsJson {
  const selectorKeys = new Set<string>();
  for (const entry of stats) {
    for (const key of Object.keys(entry.stddevs_cycles)) {
      selectorKeys.add(key);
    }
  }

  const stddevsCycles: Record<string, number> = {};
  for (const key of selectorKeys) {
    stddevsCycles[key] = combineStddevs(stats.map((entry) => entry.stddevs_cycles[key] ?? 0));
  }

  const slowRejectCounts = sumOptionalRecordValues(stats.map((entry) => entry.slow_reject_counts));
  const globalFailures = sumOptionalRecordValues(stats.map((entry) => entry.classic_global_failures));
  const descendantRestarts = sumOptionalRecordValues(stats.map((entry) => entry.classic_descendant_restarts));
  const siblingRestarts = sumOptionalRecordValues(stats.map((entry) => entry.classic_sibling_restarts));
  return {
    means_cycles: sumRecordValues(stats.map((entry) => entry.means_cycles)),
    stddevs_cycles: stddevsCycles,
    ...(slowRejectCounts === undefined ? {} : { slow_reject_counts: slowRejectCounts }),
    ...(globalFailures === undefined ? {} : { classic_global_failures: globalFailures }),
    ...(descendantRestarts === undefined ? {} : { classic_descendant_restarts: descendantRestarts }),
    ...(siblingRestarts === undefined ? {} : { classic_sibling_restarts: siblingRestarts })
  };
}

function buildAggregateSelectorSummary(websites: WebsiteJson[]): SelectorsSummaryJson {
  const summary: SelectorsSummaryJson = {
    baseline: aggregateSelectorStats(websites.map((website) => website.selector_slow_rejects_summary.baseline)),
    after_preprocessing: aggregateSelectorStats(websites.map((website) => website.selector_slow_rejects_summary.after_preprocessing))
  };
  if (websites.every((website) => website.summary.with_bless_list !== undefined && website.selector_slow_rejects_summary.with_bless_list !== undefined)) {
    summary.with_bless_list = aggregateSelectorStats(websites.map((website) => website.selector_slow_rejects_summary.with_bless_list!));
  }
  return summary;
}

function emptySelectorStats(): SelectorStatsJson {
  return {
    means_cycles: {},
    stddevs_cycles: {}
  };
}

function buildAggregateWebsiteJson(websites: WebsiteJson[]): WebsiteJson {
  const preprocessingBreakdowns = websites.map((website) => {
    return getPreprocessingBreakdown(website.summary.preprocessing);
  });
  const summary: SummaryJson = {
    baseline: aggregateBenchmarkRunSummary(websites.map((website) => website.summary.baseline)),
    preprocessing: {
      mean_indexing_cycles: Number(preprocessingBreakdowns.reduce((sum, breakdown) => {
        return sum + breakdown.indexingCycles;
      }, 0n)),
      mean_is_conversion_cycles: Number(preprocessingBreakdowns.reduce((sum, breakdown) => {
        return sum + breakdown.indexingCycles + breakdown.otherPreprocessingCycles;
      }, 0n)),
      mean_distributing_cycles: Number(preprocessingBreakdowns.reduce((sum, breakdown) => {
        return sum + breakdown.distributionCycles;
      }, 0n))
    },
    after_preprocessing: aggregateBenchmarkRunSummary(websites.map((website) => website.summary.after_preprocessing))
  };
  const selectorSummary: SelectorsSummaryJson = {
    baseline: emptySelectorStats(),
    after_preprocessing: emptySelectorStats()
  };
  if (websites.every((website) => website.summary.with_bless_list !== undefined && website.selector_slow_rejects_summary.with_bless_list !== undefined)) {
    summary.with_bless_list = aggregateBenchmarkRunSummary(websites.map((website) => website.summary.with_bless_list!));
    selectorSummary.with_bless_list = emptySelectorStats();
  }
  return {
    website: "All Websites (" + websites.length.toString() + ")",
    summary,
    selector_slow_rejects_summary: selectorSummary
  };
}

function buildAggregateWebsiteView(websites: WebsiteJson[]): WebsiteView {
  const aggregateWebsite = buildAggregateWebsiteJson(websites);
  let aggregateSelectors: SelectorsSummaryJson | null = null;
  const getAggregateSelectors = (): SelectorsSummaryJson => {
    if (aggregateSelectors === null) {
      aggregateSelectors = buildAggregateSelectorSummary(websites);
    }
    return aggregateSelectors;
  };
  const aggregateWebsiteBars = buildWebsiteBars(aggregateWebsite, getAggregateSelectors);
  return buildWebsiteView(aggregateWebsite, aggregateWebsiteBars, true, getAggregateSelectors);
}

function buildReportWebsiteViews(report: ReportJson): WebsiteView[] {
  const aggregateWebsiteView = buildAggregateWebsiteView(report.websites);
  return [
    aggregateWebsiteView,
    ...report.websites.map((website) => buildWebsiteView(website, aggregateWebsiteView.bars))
  ];
}

function pct(numerator: bigint, denominator: bigint): string {
  if (denominator === 0n) {
    return "0.00";
  }
  return ((Number(numerator) / Number(denominator)) * 100).toFixed(2);
}

function formatSpeedup(baselineCycles: bigint, algorithmCycles: bigint): string {
  if (algorithmCycles === 0n) {
    return baselineCycles === 0n ? "1.000x" : "N/A";
  }
  const milliSpeedup = (baselineCycles * 1000n + algorithmCycles / 2n) / algorithmCycles;
  return (milliSpeedup / 1000n).toString() + "." + (milliSpeedup % 1000n).toString().padStart(3, "0") + "x";
}

function getSpeedupRatio(bar: BarView): number | null {
  if (bar.baselineTotalCycles === undefined) return null;
  if (bar.totalCycles === 0n) return bar.baselineTotalCycles === 0n ? 1 : null;
  return Number(bar.baselineTotalCycles) / Number(bar.totalCycles);
}

function renderSegmentSwatch(kind: SegmentKind): string {
  const info = SEGMENT_INFO[kind];
  return '<i class="swatch ' + info.cssClass + '"></i>' + escapeHtml(info.label);
}

function renderSegmentChange(
  value: bigint,
  baseline: bigint,
  metric?: VariationMetricDescriptor,
  positiveIsBetter = false
): string {
  if (baseline === 0n) {
    const change = value === 0n
      ? '<span>+0.000%</span>'
      : '<span class="' + (positiveIsBetter ? "metric-better" : "metric-worse") + '">-%</span>';
    return metric ? renderVariationValue(change, metric) : change;
  }
  const delta = value - baseline;
  const magnitude = delta < 0n ? -delta : delta;
  const milliPercent = (magnitude * 100_000n + baseline / 2n) / baseline;
  const text = (delta < 0n ? "-" : "+") + (milliPercent / 1000n).toString()
    + "." + (milliPercent % 1000n).toString().padStart(3, "0") + "%";
  const colorClass = delta < 0n
    ? positiveIsBetter ? "metric-worse" : "metric-better"
    : delta > 0n ? positiveIsBetter ? "metric-better" : "metric-worse" : "";
  const change = '<span class="' + colorClass + '">' + text + '</span>';
  return metric ? renderVariationValue(change, metric) : change;
}

function renderReportDiff(value: bigint, baseline: bigint): string {
  const delta = value - baseline;
  if (baseline === 0n) {
    const text = delta === 0n ? "+0.000%" : delta < 0n ? "-∞%" : "+∞%";
    return '<span class="report-diff">Δ' + text + '</span>';
  }
  const magnitude = delta < 0n ? -delta : delta;
  const milliPercent = (magnitude * 100_000n + (baseline < 0n ? -baseline : baseline) / 2n)
    / (baseline < 0n ? -baseline : baseline);
  const text = (delta < 0n ? "-" : "+") + (milliPercent / 1000n).toString()
    + "." + (milliPercent % 1000n).toString().padStart(3, "0") + "%";
  return '<span class="report-diff">Δ' + text + '</span>';
}

function renderMissingSelectorDelta(): string {
  return '<span class="report-diff">Δ N/A</span>'
    + ' <details class="metric-info metric-info--left"><summary aria-label="Why is this selector delta unavailable?">i</summary>'
    + '<span class="metric-info-tooltip" role="tooltip">Selector not in left side variant</span></details>';
}

function renderTimingValue(
  meanCycles: bigint,
  stddevCycles: bigint | null,
  comparisonMean?: bigint,
  comparisonStddev?: bigint | null,
  signed = false,
  metric?: VariationMetricDescriptor,
  stddevMetric?: VariationMetricDescriptor,
  missingComparisonHtml = ""
): string {
  const mean = signed ? formatSignedCycles(meanCycles) : formatCycles(meanCycles);
  const meanHtml = metric ? renderVariationValue(escapeHtml(mean), metric) : escapeHtml(mean);
  const stddevText = stddevCycles === null ? "" : escapeHtml(formatCycles(stddevCycles));
  const stddevHtml = stddevMetric && stddevCycles !== null ? renderVariationValue(stddevText, stddevMetric) : stddevText;
  return meanHtml + (comparisonMean === undefined ? missingComparisonHtml : renderReportDiff(meanCycles, comparisonMean))
    + (stddevCycles === null ? "" : ' \u00B1 ' + stddevHtml
      + (comparisonStddev == null ? "" : renderReportDiff(stddevCycles, comparisonStddev)));
}

function renderReportRatioDiff(value: number, baseline: number): string {
  if (baseline === 0) {
    return '<span class="report-diff">Δ' + (value === 0 ? "+0.000%" : "+∞%") + '</span>';
  }
  const milliPercent = Math.round(Math.abs((value - baseline) / baseline) * 100_000);
  const text = (value < baseline ? "-" : "+") + Math.floor(milliPercent / 1000).toString()
    + "." + (milliPercent % 1000).toString().padStart(3, "0") + "%";
  return '<span class="report-diff">Δ' + text + '</span>';
}

function renderVariationValue(value: string, metric: VariationMetricDescriptor): string {
  const data = escapeHtml(JSON.stringify(metric));
  const label = "Show variation for " + describeVariationMetric(metric);
  return '<span class="variation-value">' + value
    + '<button class="variation-trigger" type="button" data-variation="' + data + '" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">σ</button></span>';
}

function isVariationMetricDescriptor(value: unknown): value is VariationMetricDescriptor {
  const record = getRecord(value);
  const kinds = ["overall", "displayed", "speedup", "segment", "segmentStddev", "segmentChange", "count", "selectorTime", "selectorStddev", "selectorTimeChange", "selectorCount", "selectorChange", "context"];
  return record !== null && typeof record.website === "string" && typeof record.variant === "string"
    && typeof record.kind === "string" && kinds.includes(record.kind)
    && (record.key === undefined || typeof record.key === "string")
    && (record.selector === undefined || typeof record.selector === "string");
}

function describeVariationMetric(metric: VariationMetricDescriptor): string {
  const kind = metric.kind.replace(/([A-Z])/g, " $1").toLowerCase();
  const details = [metric.selector, metric.key?.replace(/_/g, " ")].filter((value) => !!value);
  return [metric.website, metric.variant, ...details, kind].join(" · ");
}

async function populateVariationDialog(metric: VariationMetricDescriptor, title: HTMLElement, status: HTMLElement, chart: HTMLElement): Promise<void> {
  title.textContent = describeVariationMetric(metric);
  status.textContent = "Loading reports from nearby commits...";
  chart.innerHTML = "";
  const window = buildVariationHistoryWindow(variationHistory, variationActiveReports);
  if (window.commits.length === 0) {
    status.textContent = "No commit history is available for these reports.";
    return;
  }
  const data = await loadVariationData(window, metric);
  if (data.length === 0) {
    status.textContent = "No reports in this history window contain this metric.";
    return;
  }
  chart.innerHTML = renderVariationSvg(window, data, metric);
  status.textContent = "Showing " + data.length + " report" + (data.length === 1 ? "" : "s") + " across " + window.commits.length + " commits.";
}

function installVariationHandlers(dialog: HTMLDialogElement, title: HTMLElement, status: HTMLElement, chart: HTMLElement): void {
  document.addEventListener("click", async (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button.variation-trigger");
    if (!button) return;
    let metric: unknown;
    try { metric = JSON.parse(button.dataset.variation ?? "null"); } catch { return; }
    if (!isVariationMetricDescriptor(metric)) return;
    dialog.showModal();
    try {
      await populateVariationDialog(metric, title, status, chart);
    } catch (error: unknown) {
      status.textContent = "Failed to load metric history: " + (error instanceof Error ? error.message : String(error));
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function getVariationWebsite(report: ReportJson, name: string): WebsiteView | undefined {
  let websites = variationWebsiteCache.get(report);
  if (!websites) {
    websites = new Map(buildReportWebsiteViews(report).map((website) => [website.name, website]));
    variationWebsiteCache.set(report, websites);
  }
  return websites.get(name);
}

function getVariationCount(bar: BarView, key: string): number | null {
  if (key === "sharingRejects") return bar.sharingRejects;
  if (key === "selectorMapRejects") return bar.selectorMapRejects;
  const value = bar.counts?.[key as keyof CountingStatsJson];
  return isFiniteNumber(value) ? value : null;
}

function getVariationSelectorCount(bar: BarView, selector: string, key: string): number | null {
  const stats = getSelectorStats(bar);
  if (!stats) return null;
  const values = key === "slow_reject_counts" ? stats.slow_reject_counts
    : key === "classic_global_failures" ? stats.classic_global_failures
      : key === "classic_descendant_restarts" ? stats.classic_descendant_restarts
        : key === "classic_sibling_restarts" ? stats.classic_sibling_restarts : undefined;
  return values?.[selector] ?? null;
}

function getVariationBar(report: ReportJson, metric: VariationMetricDescriptor, variant = metric.variant): BarView | undefined {
  return getVariationWebsite(report, metric.website)?.bars.find((bar) => bar.label === variant);
}

function getVariationSegment(bar: BarView | undefined, key: string | undefined, deviation = false): number | null {
  const segment = bar?.segments.find((item) => item.kind === key);
  const value = deviation ? segment?.stddevCycles : segment?.meanCycles;
  return value == null ? null : Number(value);
}

function getVariationChange(value: number | null, baseline: number | null): number | null {
  if (value === null || baseline === null) return null;
  return baseline === 0 ? (value === 0 ? 0 : null) : (value - baseline) / Math.abs(baseline) * 100;
}

function getVariationMetric(report: ReportJson, metric: VariationMetricDescriptor): number | null {
  const bar = getVariationBar(report, metric);
  if (!bar) return null;
  const baseline = getVariationBar(report, metric, metric.compareVariant ?? "Baseline");
  switch (metric.kind) {
    case "overall": return Number(bar.totalCycles);
    case "displayed": return Number(bar.totalLengthCycles);
    case "speedup": return baseline && bar.totalCycles !== 0n ? Number(baseline.totalCycles) / Number(bar.totalCycles) : null;
    case "segment": return getVariationSegment(bar, metric.key);
    case "segmentStddev": return getVariationSegment(bar, metric.key, true);
    case "segmentChange": return getVariationChange(getVariationSegment(bar, metric.key), getVariationSegment(baseline, metric.key));
    case "count": return getVariationCount(bar, metric.key ?? "");
    case "selectorTime": return getSelectorStats(bar)?.means_cycles[metric.selector ?? ""] ?? null;
    case "selectorStddev": return getSelectorStats(bar)?.stddevs_cycles[metric.selector ?? ""] ?? null;
    case "selectorTimeChange": return baseline ? getVariationChange(
      getSelectorStats(bar)?.means_cycles[metric.selector ?? ""] ?? null,
      getSelectorStats(baseline)?.means_cycles[metric.selector ?? ""] ?? null
    ) : null;
    case "selectorCount": return getVariationSelectorCount(bar, metric.selector ?? "", metric.key ?? "");
    case "selectorChange": return baseline ? getVariationChange(
      getVariationSelectorCount(bar, metric.selector ?? "", metric.key ?? ""),
      getVariationSelectorCount(baseline, metric.selector ?? "", metric.key ?? "")
    ) : null;
    case "context": {
      const aggregate = getVariationWebsite(report, "All Websites (" + report.websites.length + ")")?.bars.find((item) => item.label === bar.label);
      return aggregate && aggregate.totalLengthCycles !== 0n
        ? Number(bar.totalLengthCycles) / Number(aggregate.totalLengthCycles) * 100 : null;
    }
  }
}

function latestVariationNeighbor(
  hash: string,
  commits: Map<string, GitHistoryCommitJson>,
  children: Map<string, GitHistoryCommitJson[]>,
  ahead: boolean
): GitHistoryCommitJson | undefined {
  const candidates = ahead ? children.get(hash) ?? [] : (commits.get(hash)?.parents ?? []).map((parent) => commits.get(parent)).filter((commit) => commit !== undefined);
  return [...candidates].sort((left, right) => right.timestamp - left.timestamp || left.hash.localeCompare(right.hash))[0];
}

function variationReportCommitHashes(reports: ReportJson[]): Set<string> {
  const hashes = new Set(reports.map((report) => report.metadata.commit_hash).filter((hash): hash is string => !!hash));
  for (const entry of variationIndexReports) {
    const metadata = getRecord(entry.metadata) ?? getRecord(entry.raw_metadata);
    if (getOptionalString(entry, "url") && metadata && isReportMetadataJson(metadata) && metadata.commit_hash) {
      hashes.add(metadata.commit_hash);
    }
  }
  return hashes;
}

function collectVariationHistoryPath(
  start: string,
  ahead: boolean,
  maxReports: number,
  commits: Map<string, GitHistoryCommitJson>,
  children: Map<string, GitHistoryCommitJson[]>,
  reportHashes: Set<string>
): GitHistoryCommitJson[] {
  const path: GitHistoryCommitJson[] = [];
  let current = commits.get(start);
  for (let depth = 0; depth < commits.size && current && path.length < maxReports; depth++) {
    current = latestVariationNeighbor(current.hash, commits, children, ahead);
    if (current && reportHashes.has(current.hash)) path.push(current);
  }
  return path;
}

function findVariationHistoryPath(
  start: string,
  end: string,
  ahead: boolean,
  maxDepth: number,
  commits: Map<string, GitHistoryCommitJson>,
  children: Map<string, GitHistoryCommitJson[]>
): string[] | null {
  const path = [start];
  let current = commits.get(start);
  for (let depth = 0; depth < maxDepth && current; depth++) {
    current = latestVariationNeighbor(current.hash, commits, children, ahead);
    if (!current) return null;
    path.push(current.hash);
    if (current.hash === end) return path;
  }
  return null;
}

function allocateVariationHistorySlots(
  anchor: string,
  budget: number,
  aheadSlots: number,
  behindSlots: number,
  commits: Map<string, GitHistoryCommitJson>,
  children: Map<string, GitHistoryCommitJson[]>,
  reportHashes: Set<string>
): VariationHistoryAllocation {
  const aheadCandidates = collectVariationHistoryPath(anchor, true, budget - 1, commits, children, reportHashes);
  const behindCandidates = collectVariationHistoryPath(anchor, false, budget - 1, commits, children, reportHashes);
  const ahead = aheadCandidates.slice(0, aheadSlots);
  const behind = behindCandidates.slice(0, behindSlots);
  let remaining = budget - 1 - ahead.length - behind.length;
  if (ahead.length < aheadSlots && remaining > 0) {
    const extra = behindCandidates.slice(behind.length, behind.length + remaining);
    behind.push(...extra);
    remaining -= extra.length;
  }
  if (behind.length < behindSlots && remaining > 0) {
    ahead.push(...aheadCandidates.slice(ahead.length, ahead.length + remaining));
  }
  return { ahead, behind };
}

function buildVariationHistoryWindow(history: GitHistoryJson | null, reports: ReportJson[]): VariationHistoryWindow {
  if (!history) {
    const commits = reports.map((report) => report.metadata.commit_hash).filter((hash): hash is string => !!hash);
    return { commits: Array.from(new Set(commits)).map((hash) => ({ hash, parents: [], subject: "", timestamp: 0 })), anchors: commits, dottedGap: false };
  }
  const commits = new Map(history.commits.map((commit) => [commit.hash, commit]));
  const children = historyChildrenByHash(history);
  const reportHashes = variationReportCommitHashes(reports);
  const anchors = Array.from(new Set(reports.map((report) => report.metadata.commit_hash).filter((hash): hash is string => !!hash)));
  const orderedAnchors = anchors.filter((hash) => commits.has(hash)).sort((left, right) => commits.get(left)!.timestamp - commits.get(right)!.timestamp);
  const isDiff = reports.length > 1;
  const budget = isDiff ? 13 : 26;
  const aheadSlots = isDiff ? 6 : 12;
  const behindSlots = isDiff ? 6 : 13;
  const selected = new Map<string, GitHistoryCommitJson>();
  for (const anchor of orderedAnchors) {
    const allocation = allocateVariationHistorySlots(anchor, budget, aheadSlots, behindSlots, commits, children, reportHashes);
    selected.set(anchor, commits.get(anchor)!);
    for (const commit of allocation.behind) selected.set(commit.hash, commit);
    for (const commit of allocation.ahead) selected.set(commit.hash, commit);
  }
  const firstAnchor = orderedAnchors[0];
  const secondAnchor = orderedAnchors[1];
  const forwardPath = firstAnchor && secondAnchor
    ? findVariationHistoryPath(firstAnchor, secondAnchor, true, commits.size, commits, children) : null;
  const reversePath = firstAnchor && secondAnchor
    ? findVariationHistoryPath(secondAnchor, firstAnchor, false, commits.size, commits, children) : null;
  const historyOrderAnchors = reversePath ? [secondAnchor!, firstAnchor!] : orderedAnchors;
  const connectedPath = forwardPath ?? reversePath;
  const connected = orderedAnchors.length < 2 || !!connectedPath;
  if (isDiff && connected && orderedAnchors.length > 0 && selected.size < 26) {
    const addPath = (path: GitHistoryCommitJson[], limit: number): number => {
      let added = 0;
      for (const commit of path) {
        if (selected.has(commit.hash)) continue;
        selected.set(commit.hash, commit);
        if (++added === limit) break;
      }
      return added;
    };
    let remaining = 26 - selected.size;
    remaining -= addPath(collectVariationHistoryPath(historyOrderAnchors[0]!, false, remaining, commits, children, reportHashes), remaining);
    if (remaining > 0) {
      const lastAnchor = historyOrderAnchors[historyOrderAnchors.length - 1]!;
      addPath(collectVariationHistoryPath(lastAnchor, true, remaining, commits, children, reportHashes), remaining);
    }
  }
  return {
    commits: Array.from(selected.values()).sort((left, right) => left.timestamp - right.timestamp || left.hash.localeCompare(right.hash)),
    anchors: orderedAnchors,
    dottedGap: !connected
  };
}

function renderContextBar(bar: ContextBarView, website: string, comparisonBar?: ContextBarView): string {
  const percentage = Number(pct(bar.totalLengthCycles, bar.aggregateTotalLengthCycles));
  const comparisonPercentage = comparisonBar === undefined
    ? undefined
    : Number(pct(comparisonBar.totalLengthCycles, comparisonBar.aggregateTotalLengthCycles));
  const change = comparisonPercentage === undefined ? "" : renderReportRatioDiff(percentage, comparisonPercentage);
  return [
    '<div class="variant-context">',
    '<div class="variant-context-label">' + escapeHtml(bar.label) + '</div>',
    '<div class="context-bar-wrap"><div class="context-bar-total" style="width: ' + pct(bar.totalLengthCycles, bar.aggregateTotalLengthCycles) + '%"></div></div>',
    '<div class="context-value">' + renderVariationValue(escapeHtml(pct(bar.totalLengthCycles, bar.aggregateTotalLengthCycles)) + '%', {
      website, variant: bar.label, kind: "context"
    }) + change + '</div>',
    '</div>'
  ].join("");
}

function renderSummaryBar(bar: BarView, website: string, summaryMaxBarLengthCycles: bigint, comparisonBar?: BarView): string {
  const segmentsHtml = bar.segments.map((segment) => {
    return '<div class="bar-seg ' + SEGMENT_INFO[segment.kind].cssClass + '" style="width: ' + pct(segment.meanCycles > 0n ? segment.meanCycles : 0n, bar.totalLengthCycles) + '%"></div>';
  }).join("");
  const warningClass = bar.totalLengthCycles !== bar.totalCycles ? " warning" : "";
  const displayNote = bar.totalLengthCycles !== bar.totalCycles
    ? '<div class="time-display-note">Displayed: ' + renderVariationValue(escapeHtml(formatCycles(bar.totalLengthCycles)), { website, variant: bar.label, kind: "displayed" })
      + (comparisonBar === undefined ? "" : renderReportDiff(bar.totalLengthCycles, comparisonBar.totalLengthCycles)) + '</div>'
    : "";
  const speedupRatio = getSpeedupRatio(bar);
  const comparisonSpeedupRatio = comparisonBar === undefined ? null : getSpeedupRatio(comparisonBar);
  const speedupChange = speedupRatio === null || comparisonSpeedupRatio === null
    ? "" : renderReportRatioDiff(speedupRatio, comparisonSpeedupRatio);
  const speedup = bar.baselineTotalCycles === undefined
    ? ""
    : '<span class="speedup ' + (bar.baselineTotalCycles > bar.totalCycles ? "metric-better" : bar.baselineTotalCycles < bar.totalCycles ? "metric-worse" : "")
      + '">' + renderVariationValue(escapeHtml(formatSpeedup(bar.baselineTotalCycles, bar.totalCycles)), { website, variant: bar.label, kind: "speedup" }) + speedupChange + '</span>';

  return [
    '<div class="variant-summary">',
    '<div class="variant-label">' + escapeHtml(bar.label) + '</div>',
    '<div class="bar-wrap"><div class="bar-total" style="width: ' + pct(bar.totalLengthCycles, summaryMaxBarLengthCycles) + '%">' + segmentsHtml + '</div></div>',
    '<div class="time"><div class="time-primary"><div class="time-value' + warningClass + '">' + renderVariationValue(escapeHtml(formatCycles(bar.totalCycles)), { website, variant: bar.label, kind: "overall" })
      + (comparisonBar === undefined ? "" : renderReportDiff(bar.totalCycles, comparisonBar.totalCycles)) + '</div>' + speedup + '</div>' + displayNote + '</div>',
    '</div>'
  ].join("");
}

function renderExpandedBar(bar: BarView, website: string, comparisonBar?: BarView): string {
  const segmentsHtml = bar.segments.map((segment) => {
    return '<div class="expanded-bar-seg ' + SEGMENT_INFO[segment.kind].cssClass + '" style="width: ' + pct(segment.meanCycles > 0n ? segment.meanCycles : 0n, bar.totalLengthCycles) + '%"></div>';
  }).join("");
  const hasTotalMatchingSegment = bar.segments.some((segment) => segment.kind === "totalMatching");
  const legendHtml = bar.segments.map((segment) => {
    const warningClass = segment.meanCycles < 0n ? "legend-warning" : "";
    const comparisonSegment = comparisonBar?.segments.find((item) => item.kind === segment.kind);
    const value = renderTimingValue(
      segment.meanCycles,
      segment.stddevCycles,
      comparisonSegment?.meanCycles,
      comparisonSegment?.stddevCycles,
      true,
      { website, variant: bar.label, kind: "segment", key: segment.kind },
      { website, variant: bar.label, kind: "segmentStddev", key: segment.kind }
    );
    const baseline = bar.baselineSegmentCycles?.get(segment.kind) ?? 0n;
    const change = bar.baselineSegmentCycles === undefined ? "" : " " + renderSegmentChange(segment.meanCycles, baseline, {
      website, variant: bar.label, kind: "segmentChange", key: segment.kind
    });
    return '<span class="' + warningClass + '">' + renderSegmentSwatch(segment.kind) + ': ' + value + change + '</span>';
  }).join("")
    + (hasTotalMatchingSegment
      ? ""
      : '<span>Total Matching: ' + renderTimingValue(
        bar.totalMatching.meanCycles,
        bar.totalMatching.stddevCycles,
        comparisonBar?.totalMatching.meanCycles,
        comparisonBar?.totalMatching.stddevCycles,
        false,
        { website, variant: bar.label, kind: "segment", key: "totalMatching" },
        { website, variant: bar.label, kind: "segmentStddev", key: "totalMatching" }
      )
        + (bar.baselineSegmentCycles === undefined
          ? ""
          : " " + renderSegmentChange(bar.totalMatching.meanCycles, bar.baselineSegmentCycles.get("totalMatching") ?? 0n, {
            website, variant: bar.label, kind: "segmentChange", key: "totalMatching"
          }))
        + '</span>')
    + '<span>Total: ' + renderVariationValue(escapeHtml(formatCycles(bar.totalCycles)), { website, variant: bar.label, kind: "overall" })
    + (comparisonBar === undefined ? "" : renderReportDiff(bar.totalCycles, comparisonBar.totalCycles)) + '</span>';

  return [
    '<section class="expanded-chart">',
    '<h5>Cycle Breakdown</h5>',
    '<div class="expanded-bar-wrap"><div class="expanded-bar-total">' + segmentsHtml + '</div></div>',
    '<div class="expanded-legend">' + legendHtml + '</div>',
    '</section>'
  ].join("");
}

function renderCountValue(count: number, comparisonCount?: number | null, metric?: VariationMetricDescriptor): string {
  const value = escapeHtml(NUMBER_FORMAT.format(count));
  return (metric ? renderVariationValue(value, metric) : value)
    + (comparisonCount == null ? "" : renderReportDiff(toBigInt(count), toBigInt(comparisonCount)));
}

function renderOptionalCount(count: number | null, comparisonCount?: number | null, metric?: VariationMetricDescriptor): string {
  return count === null ? "N/A" : renderCountValue(count, comparisonCount, metric);
}

function renderSelectorCountValue(
  count: number | null | undefined,
  reportComparisonCount?: number | null,
  algorithmComparisonCount?: number | null,
  metric?: VariationMetricDescriptor,
  changeMetric?: VariationMetricDescriptor,
  changePositiveIsBetter = false,
  showMissingReportDelta = false
): string {
  if (count == null) {
    return "N/A" + (showMissingReportDelta ? renderMissingSelectorDelta() : "");
  }
  const algorithmChange = algorithmComparisonCount == null
    ? ""
    : " " + renderSegmentChange(toBigInt(count), toBigInt(algorithmComparisonCount), changeMetric, changePositiveIsBetter);
  const value = escapeHtml(NUMBER_FORMAT.format(count));
  const reportDelta = showMissingReportDelta
    ? renderMissingSelectorDelta()
    : reportComparisonCount == null ? "" : renderReportDiff(toBigInt(count), toBigInt(reportComparisonCount));
  return (metric ? renderVariationValue(value, metric) : value) + algorithmChange
    + reportDelta;
}

function renderSelectorTimingValue(
  mean: bigint | undefined,
  stddev: bigint | null | undefined,
  reportComparisonMean?: bigint,
  reportComparisonStddev?: bigint | null,
  website = "",
  variant = "",
  selector = "",
  showMissingReportDelta = false,
  algorithmComparisonMean?: bigint,
  algorithmChangeMetric?: VariationMetricDescriptor,
  changePositiveIsBetter = false
): string {
  if (mean === undefined) {
    return "N/A" + (showMissingReportDelta ? renderMissingSelectorDelta() : "");
  }
  const timing = renderTimingValue(
    mean,
    stddev ?? null,
    reportComparisonMean,
    reportComparisonStddev,
    false,
    { website, variant, kind: "selectorTime", selector },
    { website, variant, kind: "selectorStddev", selector },
    showMissingReportDelta && reportComparisonMean === undefined ? renderMissingSelectorDelta() : ""
  );
  return timing + (algorithmComparisonMean === undefined ? "" : " " + renderSegmentChange(
    mean,
    algorithmComparisonMean,
    algorithmChangeMetric,
    changePositiveIsBetter
  ));
}

function renderSelectorComparisonCells(
  row: SelectorRow,
  stats: SelectorStatsJson | undefined,
  reportStats: SelectorStatsJson | undefined,
  label: string,
  website: string
): string[] {
  const mean = stats?.means_cycles[row.selector];
  const stddev = stats?.stddevs_cycles[row.selector];
  const reportMean = reportStats?.means_cycles[row.selector];
  const reportStddev = reportStats?.stddevs_cycles[row.selector];
  const reportSelectorMissing = reportStats !== undefined && reportMean === undefined;
  const includeChange = label === "Baseline" || label === "Bless List";
  const changePositiveIsBetter = label === "Baseline";
  const compareVariant = label === "Baseline" ? "With Bless List" : "Baseline";
  const variant = label === "Bless List" ? "With Bless List" : "Baseline";
  return [
    '<td class="col-time"><div class="cell-scroll' + (label === "Baseline" ? " selector-change-wrap" : "") + '">' + renderSelectorTimingValue(
      mean === undefined ? undefined : toBigInt(mean),
      stddev === undefined ? null : toBigInt(stddev),
      reportMean === undefined ? undefined : toBigInt(reportMean),
      reportStddev === undefined ? undefined : toBigInt(reportStddev),
      website,
      label === "Bless List" ? "With Bless List" : "Baseline",
      row.selector,
      reportSelectorMissing,
      label === "Baseline" ? row.meanCycles : undefined,
      label === "Baseline" ? {
        website, variant: "Baseline", kind: "selectorTimeChange", selector: row.selector, compareVariant
      } : undefined,
      changePositiveIsBetter
    ) + '</div></td>',
    '<td class="col-count">' + renderSelectorCountValue(
      stats?.slow_reject_counts?.[row.selector],
      reportStats?.slow_reject_counts?.[row.selector],
      includeChange ? row.rejectCount : undefined,
      { website, variant, kind: "selectorCount", selector: row.selector, key: "slow_reject_counts" },
      includeChange ? { website, variant, kind: "selectorChange", selector: row.selector, key: "slow_reject_counts", compareVariant } : undefined,
      changePositiveIsBetter,
      reportSelectorMissing
    ) + '</td>',
    ...SELECTOR_RESULT_COUNTS.map(([key], index) => '<td class="col-result-count">' + renderSelectorCountValue(
      stats?.[key]?.[row.selector],
      reportStats?.[key]?.[row.selector],
      includeChange ? row.resultCounts[index] : undefined,
      { website, variant, kind: "selectorCount", selector: row.selector, key },
      includeChange ? { website, variant, kind: "selectorChange", selector: row.selector, key, compareVariant } : undefined,
      changePositiveIsBetter,
      reportSelectorMissing
    ) + '</td>')
  ];
}

function renderSelectorRows(
  website: string,
  variant: string,
  rows: SelectorRow[],
  comparisonStats?: SelectorStatsJson,
  algorithmComparisonStats?: SelectorStatsJson,
  reportAlgorithmComparisonStats?: SelectorStatsJson,
  algorithmComparisonLabel?: string
): string {
  if (rows.length === 0) {
    const columns = 3 + SELECTOR_RESULT_COUNTS.length
      + (algorithmComparisonLabel === undefined ? 0 : 2 + SELECTOR_RESULT_COUNTS.length);
    return '<tr><td colspan="' + columns.toString() + '">No selector stats captured.</td></tr>';
  }
  return rows.map((row) => {
    const comparisonMean = comparisonStats?.means_cycles[row.selector];
    const comparisonSelectorMissing = comparisonStats !== undefined && comparisonMean === undefined;
    const comparisonStddev = comparisonStats?.stddevs_cycles[row.selector];
    const comparisonResultCounts = SELECTOR_RESULT_COUNTS.map(([key]) => comparisonStats?.[key]?.[row.selector] ?? null);
    const algorithmResultCounts = SELECTOR_RESULT_COUNTS.map(([key]) => algorithmComparisonStats?.[key]?.[row.selector] ?? null);
    const comparisonCells = algorithmComparisonLabel === undefined ? [] : renderSelectorComparisonCells(
      row,
      algorithmComparisonStats,
      reportAlgorithmComparisonStats,
      algorithmComparisonLabel,
      website
    );
    return [
      '<tr>',
      '<td class="col-selector"><div class="cell-scroll"><code>' + escapeHtml(row.selector) + '</code></div></td>',
      '<td class="col-time"><div class="cell-scroll">' + renderSelectorTimingValue(
        row.meanCycles,
        row.stddevCycles,
        comparisonMean === undefined ? undefined : toBigInt(comparisonMean),
        comparisonStddev === undefined ? undefined : toBigInt(comparisonStddev),
        website,
        variant,
        row.selector,
        comparisonSelectorMissing
      ) + '</div></td>',
      '<td class="col-count">' + renderSelectorCountValue(
        row.rejectCount,
        comparisonStats?.slow_reject_counts?.[row.selector],
        algorithmComparisonLabel === "Baseline" ? algorithmComparisonStats?.slow_reject_counts?.[row.selector] : undefined,
        { website, variant, kind: "selectorCount", selector: row.selector, key: "slow_reject_counts" },
        algorithmComparisonLabel === "Baseline" ? { website, variant, kind: "selectorChange", selector: row.selector, key: "slow_reject_counts", compareVariant: "Baseline" } : undefined,
        false,
        comparisonSelectorMissing
      ) + '</td>',
      ...row.resultCounts.map((count, index) => {
        const key = SELECTOR_RESULT_COUNTS[index]?.[0] ?? "";
        return '<td class="col-result-count">' + renderSelectorCountValue(
        count,
        comparisonResultCounts[index],
        algorithmComparisonLabel === "Baseline" ? algorithmResultCounts[index] : undefined,
        { website, variant, kind: "selectorCount", selector: row.selector, key },
        algorithmComparisonLabel === "Baseline" ? { website, variant, kind: "selectorChange", selector: row.selector, key, compareVariant: "Baseline" } : undefined,
        false,
        comparisonSelectorMissing
      ) + '</td>';
      }),
      ...comparisonCells,
      '</tr>'
    ].join("");
  }).join("");
}

function renderSelectorResultCountHeaders(prefix?: string): string {
  return SELECTOR_RESULT_COUNTS.map(([, label]) => {
    return '<th class="col-result-count">' + escapeHtml(prefix === undefined ? label : prefix + " " + label) + '</th>';
  }).join("");
}

function renderMetricLabel(label: string, description: string): string {
  const escapedLabel = escapeHtml(label);
  return escapedLabel
    + ' <details class="metric-info"><summary aria-label="Show ' + escapedLabel + ' description">i</summary>'
    + '<span class="metric-info-tooltip" role="tooltip">' + escapeHtml(description) + '</span></details>';
}

function getSelectorStats(bar?: BarView): SelectorStatsJson | undefined {
  const stats = bar?.selectorsSummary;
  return typeof stats === "function" ? stats() : stats;
}

function renderVariantDetails(
  bar: BarView,
  website: string,
  comparisonBar?: BarView,
  algorithmComparisonBar?: BarView,
  reportAlgorithmComparisonBar?: BarView
): string {
  const selectorsSummary = getSelectorStats(bar) ?? emptySelectorStats();
  const comparisonSelectorStats = getSelectorStats(comparisonBar);
  const algorithmComparisonStats = getSelectorStats(algorithmComparisonBar);
  const reportAlgorithmComparisonStats = getSelectorStats(reportAlgorithmComparisonBar);
  const algorithmComparisonLabel = algorithmComparisonBar === undefined
    ? undefined
    : bar.label === "Baseline" ? "Bless List" : "Baseline";
  const comparisonCounts = comparisonBar?.counts;
  const countMetric = (key: string): VariationMetricDescriptor => ({ website, variant: bar.label, kind: "count", key });
  const comparedCount = (count: number, key: string, baseline?: number): string => renderCountValue(
    count,
    comparisonCounts === undefined ? undefined : baseline ?? 0,
    countMetric(key)
  );
  const topSlowRejectSelectors = buildSelectorRows(selectorsSummary);
  const comparisonHeaderHtml = algorithmComparisonLabel === undefined ? "" : [
    '<th class="col-time">' + algorithmComparisonLabel + ' Total Slow Reject Cycles</th>',
    '<th class="col-count">' + algorithmComparisonLabel + ' Slow Reject Count</th>',
    renderSelectorResultCountHeaders(algorithmComparisonLabel)
  ].join("");
  const mainCountChangeClass = algorithmComparisonLabel === "Baseline" ? " col-count-change" : "";
  const mainResultCountChangeClass = algorithmComparisonLabel === "Baseline" ? " col-result-count-change" : "";
  const comparisonCountChangeClass = algorithmComparisonLabel === "Bless List" ? " col-count-change" : "";
  const comparisonResultCountChangeClass = algorithmComparisonLabel === "Bless List" ? " col-result-count-change" : "";
  const mainCountColumns = '<col class="col-count' + mainCountChangeClass + '">'
    + SELECTOR_RESULT_COUNTS.map(() => '<col class="col-result-count' + mainResultCountChangeClass + '">').join("");
  const comparisonCountColumns = '<col class="col-count' + comparisonCountChangeClass + '">'
    + SELECTOR_RESULT_COUNTS.map(() => '<col class="col-result-count' + comparisonResultCountChangeClass + '">').join("");
  const countsHtml = bar.counts === undefined
    ? '<p class="stats-disabled-note">Detailed matcher statistics were disabled for this report.</p>'
    : [
      '<table><tbody>',
      bar.counts.num_elements === undefined
        ? ""
        : '<tr><th>Elements</th><td>' + comparedCount(bar.counts.num_elements, "num_elements", comparisonCounts?.num_elements) + '</td></tr>',
      '<tr><th>Selectors</th><td>' + comparedCount(bar.counts.num_selectors ?? 0, "num_selectors", comparisonCounts?.num_selectors) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Sharing Instances", "The number of elements that matched an element in the sharing cache and shared styles with it.") + '</th><td>' + comparedCount(bar.counts.sharing_instances, "sharing_instances", comparisonCounts?.sharing_instances) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Sharing Misses", "The number of style sharing candidates that were tested and failed.") + '</th><td>' + comparedCount(bar.counts.sharing_misses ?? 0, "sharing_misses", comparisonCounts?.sharing_misses) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Sharing Accepts", "The effective number of (selector, element) pairs accepted by style sharing.") + '</th><td>' + comparedCount(bar.counts.sharing_accepts ?? 0, "sharing_accepts", comparisonCounts?.sharing_accepts) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Sharing Rejects", "The effective number of (selector, element) pairs rejected by style sharing. Derived by taking (selectors * sharing instances) - sharing accepts.") + '</th><td>' + renderOptionalCount(bar.sharingRejects, comparisonBar?.sharingRejects, countMetric("sharingRejects")) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Selector Map Hits", "The number of (selector, element) candidate matches presented by the Selector Map.") + '</th><td>' + comparedCount(bar.counts.selector_map_hits, "selector_map_hits", comparisonCounts?.selector_map_hits) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Tail Selector Map Hits", "The number of (selector, element) candidate matches presented by the universal-tail or universal-bucket Selector Map for bless lists.") + '</th><td>' + comparedCount(bar.counts.tail_selector_map_hits ?? 0, "tail_selector_map_hits", comparisonCounts?.tail_selector_map_hits) + '</td></tr>',
      '<tr><th>' + renderMetricLabel("Selector Map Rejects", "The number of (selector, element) pairs effectively rejected by the Selector Map. Derived by taking ((elements - sharing instances) * selectors) - selector map hits - tail selector map hits.") + '</th><td>' + renderOptionalCount(bar.selectorMapRejects, comparisonBar?.selectorMapRejects, countMetric("selectorMapRejects")) + '</td></tr>',
      '<tr><th>Bless List Hits</th><td>' + comparedCount(bar.counts.bless_list_hits ?? 0, "bless_list_hits", comparisonCounts?.bless_list_hits) + '</td></tr>',
      '<tr><th>Bloom Filter Rejects</th><td>' + comparedCount(bar.counts.fast_rejects, "fast_rejects", comparisonCounts?.fast_rejects) + '</td></tr>',
      '<tr><th>Slow Rejects</th><td>' + comparedCount(bar.counts.slow_rejects, "slow_rejects", comparisonCounts?.slow_rejects) + '</td></tr>',
      '<tr><th>Slow Accepts</th><td>' + comparedCount(bar.counts.slow_accepts, "slow_accepts", comparisonCounts?.slow_accepts) + '</td></tr>',
      '<tr><th>Activation Slow Rejects</th><td>' + renderOptionalCount(bar.counts.activation_slow_rejects ?? null, comparisonCounts?.activation_slow_rejects, countMetric("activation_slow_rejects")) + '</td></tr>',
      '<tr><th>Activation Slow Accepts</th><td>' + renderOptionalCount(bar.counts.activation_slow_accepts ?? null, comparisonCounts?.activation_slow_accepts, countMetric("activation_slow_accepts")) + '</td></tr>',
      '</tbody></table>'
    ].join("");
  const selectorBreakdownHtml = bar.counts === undefined
    ? ""
    : [
      '<details class="selector-breakdown">',
      '<summary>Slow-Reject Cycles and Counts by Selector (Top ' + MAX_SLOW_REJECT_ROWS + ')</summary>',
      '<div class="selector-breakdown-inner">',
      '<table class="selector-breakdown-table"><colgroup><col class="col-selector"><col class="col-time">'
        + mainCountColumns + (algorithmComparisonLabel === undefined ? "" : '<col class="col-time">' + comparisonCountColumns)
        + '</colgroup>',
      '<thead><tr><th class="col-selector">Selector</th><th class="col-time">Total Slow Reject Cycles</th><th class="col-count">Slow Reject Count</th>'
        + renderSelectorResultCountHeaders() + comparisonHeaderHtml + '</tr></thead>',
      '<tbody>' + renderSelectorRows(
        website,
        bar.label,
        topSlowRejectSelectors,
        comparisonSelectorStats,
        algorithmComparisonStats,
        reportAlgorithmComparisonStats,
        algorithmComparisonLabel
      ) + '</tbody>',
      '</table>',
      '</div>',
      '</details>'
    ].join("");
  return [
    '<section class="variant-details">',
    '<h4 class="variant-details-title">' + escapeHtml(bar.label) + '</h4>',
    renderExpandedBar(bar, website, comparisonBar),
    countsHtml,
    selectorBreakdownHtml,
    '</section>'
  ].join("");
}

function renderWebsite(
  website: WebsiteView,
  reportSide: CompareSide | null = null,
  comparisonWebsite: WebsiteView | null = null
): string {
  const comparisonContextBars = new Map((comparisonWebsite?.contextBars ?? []).map((bar) => [bar.label, bar]));
  const comparisonBars = new Map((comparisonWebsite?.bars ?? []).map((bar) => [bar.label, bar]));
  const reportSideAttribute = reportSide === null ? "" : ' data-report-side="' + reportSide + '"';
  return [
    '<details class="site" data-website-name="' + escapeHtml(website.name) + '"' + reportSideAttribute + ' data-total-cycles="' + website.totalSortKeyCycles.toString() + '" data-slow-reject-cycles="' + website.slowRejectSortKeyCycles.toString() + '">',
    '<summary>',
    '<div class="row">',
    '<div class="chevron" aria-hidden="true"></div>',
    '<div class="name">' + (website.isAggregate
      ? '<span class="aggregate-label">' + escapeHtml(website.name) + '</span>'
      : escapeHtml(website.name)) + '</div>',
    '<div class="summary-variants">' + website.contextBars.map((bar) => {
      return renderContextBar(bar, website.name, comparisonContextBars.get(bar.label));
    }).join("") + website.bars.map((bar) => {
      return renderSummaryBar(bar, website.name, website.summaryMaxBarLengthCycles, comparisonBars.get(bar.label));
    }).join("") + '</div>',
    '</div>',
    '<div class="bar-legend">' + website.legendKinds.map((kind) => {
      return '<span>' + renderSegmentSwatch(kind) + '</span>';
    }).join("") + '</div>',
    '</summary>',
    '<div class="details">',
    '<div class="details-variants"></div>',
    '</div>',
    '</details>'
  ].join("");
}

function installWebsiteDetailsHandlers(
  container: HTMLElement,
  websites: WebsiteView[],
  reportSide: CompareSide | null = null,
  comparisonWebsites: ReadonlyMap<string, WebsiteView> = new Map()
): void {
  const websitesByName = new Map(websites.map((website) => [website.name, website]));
  const siteElements = container.querySelectorAll<HTMLDetailsElement>("details.site");
  for (const site of siteElements) {
    const siteSide = site.dataset.reportSide ?? null;
    if (siteSide !== reportSide) {
      continue;
    }
    const website = websitesByName.get(site.dataset.websiteName ?? "");
    const detailsVariants = site.querySelector<HTMLElement>(".details-variants");
    if (!website || !detailsVariants) {
      continue;
    }
    site.addEventListener("toggle", () => {
      if (!site.open || detailsVariants.dataset.rendered === "true") {
        return;
      }
      const websiteBars = new Map(website.bars.map((bar) => [bar.label, bar]));
      const comparisonWebsite = comparisonWebsites.get(website.name);
      const comparisonBars = new Map((comparisonWebsite?.bars ?? []).map((bar) => [bar.label, bar]));
      detailsVariants.innerHTML = website.bars
        .filter((bar) => bar.showExpandedDetails)
        .map((bar) => {
          const algorithmLabel = bar.label === "Baseline"
            ? "With Bless List"
            : bar.label === "With Bless List" ? "Baseline" : undefined;
          return renderVariantDetails(
            bar,
            website.name,
            comparisonBars.get(bar.label),
            algorithmLabel === undefined ? undefined : websiteBars.get(algorithmLabel),
            algorithmLabel === undefined ? undefined : comparisonBars.get(algorithmLabel)
          );
        })
        .join("");
      detailsVariants.dataset.rendered = "true";
      if (reportSide !== null) {
        syncCompareSelectorBreakdowns(site);
      }
    });
  }
}

function buildWebsiteMap(websites: WebsiteJson[]): Map<string, WebsiteView> {
  const websiteMap = new Map<string, WebsiteView>();
  const aggregateWebsiteView = buildAggregateWebsiteView(websites);
  websiteMap.set(aggregateWebsiteView.name, aggregateWebsiteView);
  for (const website of websites) {
    websiteMap.set(website.website, buildWebsiteView(website, aggregateWebsiteView.bars));
  }
  return websiteMap;
}

function buildCompareWebsites(leftReport: ReportJson, rightReport: ReportJson): CompareWebsiteView[] {
  const leftMap = buildWebsiteMap(leftReport.websites);
  const rightMap = buildWebsiteMap(rightReport.websites);
  const names = new Set<string>();
  for (const name of leftMap.keys()) {
    names.add(name);
  }
  for (const name of rightMap.keys()) {
    names.add(name);
  }

  return Array.from(names).sort((left, right) => {
    return left.localeCompare(right);
  }).map((name) => {
    return {
      name,
      left: leftMap.get(name) ?? null,
      right: rightMap.get(name) ?? null
    };
  });
}

function renderCompareCell(
  website: WebsiteView | null,
  missingLabel: string,
  reportSide: CompareSide,
  comparisonWebsite: WebsiteView | null = null
): string {
  if (website === null) {
    return '<p class="compare-empty">' + escapeHtml(missingLabel) + '</p>';
  }
  return renderWebsite(website, reportSide, comparisonWebsite);
}

function renderCompareHeaderHtml(metadata: ReportMetadataJson, fallbackLabel: string): string {
  const parts: string[] = [];
  const commitHash = metadata.commit_hash;
  if (commitHash) {
    let commitLabel = commitHash.slice(0, 7);
    if (metadata.dirty) {
      commitLabel += "-dirty";
    }
    parts.push('<span class="compare-header-commit">' + escapeHtml(commitLabel) + "</span>");
  }
  if (metadata.tagline) {
    if (commitHash) {
      parts.push(": " + escapeHtml(metadata.tagline));
    } else {
      parts.push(escapeHtml(metadata.tagline));
    }
  }
  if (metadata.branch) {
    parts.push(' (<span class="compare-header-branch">' + escapeHtml(metadata.branch) + "</span>)");
  }

  return parts.length > 0 ? parts.join("") : escapeHtml(fallbackLabel);
}

function renderCompareSortControls(side: CompareSide): string {
  const sideLabel = side === "left" ? "left" : "right";
  return [
    '<div class="compare-sort-controls" role="group" aria-label="Sort websites by ' + sideLabel + ' report">',
    '<button class="sort-btn active" type="button" data-compare-side="' + side + '" data-sort-key="totalCycles">Sort by Overall Cycles</button>',
    '<button class="sort-btn" type="button" data-compare-side="' + side + '" data-sort-key="slowRejectCycles">Sort by Slow-Reject Cycles</button>',
    '</div>'
  ].join("");
}

function renderCompareResults(
  compareResults: HTMLElement,
  leftReport: ReportJson,
  rightReport: ReportJson,
  leftLabel: string,
  rightLabel: string
): void {
  const compareWebsites = buildCompareWebsites(leftReport, rightReport);

  const headerHtml = [
    '<section class="compare-sort-row">',
    '<div class="compare-column">',
    '<h3 class="compare-column-header">' + renderCompareHeaderHtml(leftReport.metadata, leftLabel) + '</h3>',
    renderCompareSortControls("left"),
    '</div>',
    '<div class="compare-column">',
    '<h3 class="compare-column-header">' + renderCompareHeaderHtml(rightReport.metadata, rightLabel) + '</h3>',
    renderCompareSortControls("right"),
    '</div>',
    '</section>'
  ].join("");

  compareResults.innerHTML = headerHtml + compareWebsites.map((website) => {
    return [
      '<section class="compare-row" data-website-name="' + escapeHtml(website.name) + '">',
      '<div class="compare-column">',
      renderCompareCell(website.left, "Not present in left report.", "left"),
      '</div>',
      '<div class="compare-column">',
      renderCompareCell(website.right, "Not present in right report.", "right", website.left),
      '</div>',
      '</section>'
    ].join("");
  }).join("");
  const rightComparisons = new Map<string, WebsiteView>();
  for (const website of compareWebsites) {
    if (website.left !== null && website.right !== null) {
      rightComparisons.set(website.right.name, website.left);
    }
  }
  installWebsiteDetailsHandlers(
    compareResults,
    compareWebsites.flatMap((website) => website.left === null ? [] : [website.left]),
    "left"
  );
  installWebsiteDetailsHandlers(
    compareResults,
    compareWebsites.flatMap((website) => website.right === null ? [] : [website.right]),
    "right",
    rightComparisons
  );
  compareResults.hidden = false;
}

function getCompareSortValue(row: HTMLElement, side: CompareSide, datasetKey: SortDatasetKey): bigint {
  const selector = side === "left"
    ? ".compare-column:first-of-type details.site"
    : ".compare-column:last-of-type details.site";
  const site = row.querySelector<HTMLDetailsElement>(selector);
  if (!site) {
    return 0n;
  }
  return BigInt(site.dataset[datasetKey] ?? "0");
}

function setActiveCompareSortButton(activeBtn: HTMLButtonElement, compareResults: HTMLElement): void {
  const buttons = compareResults.querySelectorAll<HTMLButtonElement>(".compare-sort-controls button");
  for (const button of buttons) {
    button.classList.toggle("active", button === activeBtn);
  }
}

function sortCompareRows(
  compareResults: HTMLElement,
  side: CompareSide,
  datasetKey: SortDatasetKey,
  activeBtn: HTMLButtonElement
): void {
  const rows = Array.from(compareResults.querySelectorAll<HTMLElement>(":scope > .compare-row"));
  rows.sort((a, b) => {
    const av = getCompareSortValue(a, side, datasetKey);
    const bv = getCompareSortValue(b, side, datasetKey);
    if (av !== bv) {
      return av > bv ? -1 : 1;
    }
    return (a.dataset.websiteName ?? "").localeCompare(b.dataset.websiteName ?? "");
  });
  for (const row of rows) {
    compareResults.appendChild(row);
  }
  setActiveCompareSortButton(activeBtn, compareResults);
}

function installCompareSortHandlers(compareResults: HTMLElement): void {
  const sortButtons = compareResults.querySelectorAll<HTMLButtonElement>(".compare-sort-controls button");
  for (const button of sortButtons) {
    button.addEventListener("click", () => {
      const side = button.dataset.compareSide;
      const sortKey = button.dataset.sortKey;
      if ((side !== "left" && side !== "right") || (sortKey !== "totalCycles" && sortKey !== "slowRejectCycles")) {
        return;
      }
      sortCompareRows(compareResults, side, sortKey, button);
    });
  }
}

function syncPairedDetails(leftDetails: HTMLDetailsElement, rightDetails: HTMLDetailsElement): void {
  let syncing = false;
  const installSync = (source: HTMLDetailsElement, target: HTMLDetailsElement): void => {
    source.addEventListener("toggle", () => {
      if (syncing) {
        return;
      }
      syncing = true;
      target.open = source.open;
      syncing = false;
    });
  };

  installSync(leftDetails, rightDetails);
  installSync(rightDetails, leftDetails);
}

function syncCompareDetails(compareResults: HTMLElement): void {
  const compareRows = Array.from(compareResults.querySelectorAll<HTMLElement>(":scope > .compare-row"));
  for (const row of compareRows) {
    const leftWebsiteDetails = row.querySelector<HTMLDetailsElement>(".compare-column:first-of-type details.site");
    const rightWebsiteDetails = row.querySelector<HTMLDetailsElement>(".compare-column:last-of-type details.site");
    if (!leftWebsiteDetails || !rightWebsiteDetails) {
      continue;
    }

    syncPairedDetails(leftWebsiteDetails, rightWebsiteDetails);
  }
}

function syncCompareSelectorBreakdowns(site: HTMLDetailsElement): void {
  const row = site.closest<HTMLElement>(".compare-row");
  const leftWebsiteDetails = row?.querySelector<HTMLDetailsElement>(".compare-column:first-of-type details.site");
  const rightWebsiteDetails = row?.querySelector<HTMLDetailsElement>(".compare-column:last-of-type details.site");
  if (!leftWebsiteDetails || !rightWebsiteDetails) {
    return;
  }

  const leftBreakdowns = Array.from(leftWebsiteDetails.querySelectorAll<HTMLDetailsElement>("details.selector-breakdown"));
  const rightBreakdowns = Array.from(rightWebsiteDetails.querySelectorAll<HTMLDetailsElement>("details.selector-breakdown"));
  const pairCount = Math.min(leftBreakdowns.length, rightBreakdowns.length);
  for (let index = 0; index < pairCount; index += 1) {
    const leftBreakdown = leftBreakdowns[index];
    const rightBreakdown = rightBreakdowns[index];
    if (leftBreakdown && rightBreakdown) {
      syncPairedDetails(leftBreakdown, rightBreakdown);
    }
  }
}

function setActive(activeBtn: HTMLButtonElement, byTotal: HTMLButtonElement, bySlow: HTMLButtonElement): void {
  byTotal.classList.toggle("active", activeBtn === byTotal);
  bySlow.classList.toggle("active", activeBtn === bySlow);
}

function sortBy(
  datasetKey: SortDatasetKey,
  activeBtn: HTMLButtonElement,
  list: HTMLElement,
  byTotal: HTMLButtonElement,
  bySlow: HTMLButtonElement
): void {
  const siteElements = Array.from(list.querySelectorAll<HTMLDetailsElement>(":scope > details.site"));
  siteElements.sort((a, b) => {
    const av = BigInt(a.dataset[datasetKey] ?? "0");
    const bv = BigInt(b.dataset[datasetKey] ?? "0");
    if (av === bv) {
      return 0;
    }
    return av > bv ? -1 : 1;
  });
  for (const site of siteElements) {
    list.appendChild(site);
  }
  setActive(activeBtn, byTotal, bySlow);
}

function isReportMetadataJson(value: unknown): value is ReportMetadataJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return (record.branch === null || typeof record.branch === "string")
    && (record.commit_hash === null || typeof record.commit_hash === "string")
    && (record.dirty === null || typeof record.dirty === "boolean")
    && (record.tagline === null || typeof record.tagline === "string")
    && (record.time_end === undefined || record.time_end === null || typeof record.time_end === "string")
    && (record.report_source === undefined || isReportSource(record.report_source));
}

function isCountingStatsJson(value: unknown): value is CountingStatsJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isFiniteNumber(record.sharing_instances)
    && (record.num_elements === undefined || isFiniteNumber(record.num_elements))
    && (record.sharing_misses === undefined || isFiniteNumber(record.sharing_misses))
    && (record.sharing_accepts === undefined || isFiniteNumber(record.sharing_accepts))
    && (record.num_selectors === undefined || isFiniteNumber(record.num_selectors))
    && isFiniteNumber(record.selector_map_hits)
    && (record.tail_selector_map_hits === undefined || isFiniteNumber(record.tail_selector_map_hits))
    && (record.bless_list_hits === undefined || isFiniteNumber(record.bless_list_hits))
    && (record.activation_slow_rejects === undefined || isFiniteNumber(record.activation_slow_rejects))
    && (record.activation_slow_accepts === undefined || isFiniteNumber(record.activation_slow_accepts))
    && isFiniteNumber(record.fast_rejects)
    && isFiniteNumber(record.slow_rejects)
    && isFiniteNumber(record.slow_accepts);
}

function isTimingsJsonBody(value: unknown): value is TimingsJsonBody {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return (record.building_stylist_cycles === undefined || isFiniteNumber(record.building_stylist_cycles))
    && [
    record.total_matching_cycles,
    record.updating_bloom_filter_cycles,
    record.slow_matching_cycles,
    record.slow_rejecting_cycles,
    record.slow_accepting_cycles,
    record.fast_rejecting_cycles,
    record.checking_style_sharing_cycles,
    record.inserting_into_sharing_cache_cycles,
    record.querying_selector_map_cycles
    ].every((cycleCount) => cycleCount === undefined || isFiniteNumber(cycleCount));
}

function isTimingStatsJson(value: unknown): value is TimingStatsJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isTimingsJsonBody(record.means) && isTimingsJsonBody(record.stddevs);
}

function isBenchmarkRunSummaryJson(value: unknown): value is BenchmarkRunSummaryJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isFiniteNumber(record.mean_cycles)
    && (record.counts === undefined || isCountingStatsJson(record.counts))
    && isTimingStatsJson(record.times);
}

function isSelectorStatsJson(value: unknown): value is SelectorStatsJson {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  const means = getRecord(record.means_cycles);
  const stddevs = getRecord(record.stddevs_cycles);
  if (means === null || stddevs === null) {
    return false;
  }
  return Object.values(means).every(isFiniteNumber)
    && Object.values(stddevs).every(isFiniteNumber)
    && [
      record.slow_reject_counts,
      record.classic_global_failures,
      record.classic_descendant_restarts,
      record.classic_sibling_restarts
    ].every(isOptionalNumberRecord);
}

function isOptionalNumberRecord(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  const record = getRecord(value);
  return record !== null && Object.values(record).every(isFiniteNumber);
}

function isSelectorsSummaryJson(value: unknown): boolean {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isSelectorStatsJson(record.baseline ?? record.before_preprocessing)
    && (record.with_bless_list === undefined || isSelectorStatsJson(record.with_bless_list))
    && isSelectorStatsJson(record.after_preprocessing);
}

function isSummaryJson(value: unknown): boolean {
  const record = getRecord(value);
  if (record === null) {
    return false;
  }
  return isBenchmarkRunSummaryJson(record.baseline ?? record.before_preprocessing)
    && (record.with_bless_list === undefined || isBenchmarkRunSummaryJson(record.with_bless_list))
    && isPreprocessingSummaryJson(record.preprocessing)
    && isBenchmarkRunSummaryJson(record.after_preprocessing);
}

function normalizeWebsiteJson(value: unknown): WebsiteJson | null {
  const record = getRecord(value);
  const summary = getRecord(record?.summary);
  const selectorSummary = getRecord(record?.selector_slow_rejects_summary);
  if (record === null || typeof record.website !== "string" || summary === null || selectorSummary === null
    || !isSummaryJson(summary) || !isSelectorsSummaryJson(selectorSummary)) {
    return null;
  }
  return {
    website: record.website,
    summary: { ...summary, baseline: summary.baseline ?? summary.before_preprocessing } as unknown as SummaryJson,
    selector_slow_rejects_summary: {
      ...selectorSummary,
      baseline: selectorSummary.baseline ?? selectorSummary.before_preprocessing
    } as unknown as SelectorsSummaryJson
  };
}

function parseReportJson(value: unknown): ReportJson | null {
  const record = getRecord(value);
  const metadata = record?.metadata;
  if (record === null || !isReportMetadataJson(metadata) || !Array.isArray(record.websites)) {
    return null;
  }

  const websites = record.websites.map(normalizeWebsiteJson);
  if (!websites.every((website): website is WebsiteJson => website !== null)) return null;
  return { metadata, websites };
}

async function main(): Promise<void> {
  const list = document.getElementById("websites-list");
  const byTotal = document.getElementById("sort-total");
  const bySlow = document.getElementById("sort-slow");
  const status = document.getElementById("report-status");
  const commitLine = document.getElementById("report-commit-line");
  const compareControls = document.getElementById("compare-controls");
  const gitHistoryGraph = document.getElementById("git-history-graph");
  const compareLeftSelectField = document.getElementById("compare-left-select-field");
  const compareRightSelectField = document.getElementById("compare-right-select-field");
  const compareLeftFileField = document.getElementById("compare-left-file-field");
  const compareRightFileField = document.getElementById("compare-right-file-field");
  const compareLeft = document.getElementById("compare-left");
  const compareRight = document.getElementById("compare-right");
  const compareLeftDropdown = document.getElementById("compare-left-dropdown");
  const compareRightDropdown = document.getElementById("compare-right-dropdown");
  const compareLeftSearch = document.getElementById("compare-left-search");
  const compareRightSearch = document.getElementById("compare-right-search");
  const compareLeftNoMatches = document.getElementById("compare-left-no-matches");
  const compareRightNoMatches = document.getElementById("compare-right-no-matches");
  const compareLeftFile = document.getElementById("compare-left-file");
  const compareRightFile = document.getElementById("compare-right-file");
  const compareStatus = document.getElementById("compare-status");
  const compareRun = document.getElementById("compare-run");
  const compareLeftOnly = document.getElementById("compare-left-only");
  const compareRightOnly = document.getElementById("compare-right-only");
  const compareResults = document.getElementById("compare-results");
  const sortControls = document.querySelector(".sort-controls");
  const variationDialog = document.getElementById("variation-dialog");
  const variationTitle = document.getElementById("variation-title");
  const variationStatus = document.getElementById("variation-status");
  const variationChart = document.getElementById("variation-chart");
  if (!(list instanceof HTMLElement)
    || !(byTotal instanceof HTMLButtonElement)
    || !(bySlow instanceof HTMLButtonElement)
    || !(status instanceof HTMLElement)
    || !(commitLine instanceof HTMLElement)
    || !(compareControls instanceof HTMLElement)
    || !(compareLeftSelectField instanceof HTMLElement)
    || !(compareRightSelectField instanceof HTMLElement)
    || !(compareLeftFileField instanceof HTMLElement)
    || !(compareRightFileField instanceof HTMLElement)
    || !(compareLeft instanceof HTMLSelectElement)
    || !(compareRight instanceof HTMLSelectElement)
    || !(compareLeftDropdown instanceof HTMLDetailsElement)
    || !(compareRightDropdown instanceof HTMLDetailsElement)
    || !(compareLeftSearch instanceof HTMLInputElement)
    || !(compareRightSearch instanceof HTMLInputElement)
    || !(compareLeftNoMatches instanceof HTMLElement)
    || !(compareRightNoMatches instanceof HTMLElement)
    || !(compareLeftFile instanceof HTMLInputElement)
    || !(compareRightFile instanceof HTMLInputElement)
    || !(compareStatus instanceof HTMLElement)
    || !(compareRun instanceof HTMLButtonElement)
    || !(compareLeftOnly instanceof HTMLButtonElement)
    || !(compareRightOnly instanceof HTMLButtonElement)
    || !(compareResults instanceof HTMLElement)
    || !(gitHistoryGraph instanceof HTMLElement)
    || !(variationDialog instanceof HTMLDialogElement)
    || !(variationTitle instanceof HTMLElement)
    || !(variationStatus instanceof HTMLElement)
    || !(variationChart instanceof HTMLElement)
    || !(sortControls instanceof HTMLElement)) {
    return;
  }

  installVariationHandlers(variationDialog, variationTitle, variationStatus, variationChart);
  byTotal.addEventListener("click", () => {
    sortBy("totalCycles", byTotal, list, byTotal, bySlow);
  });
  bySlow.addEventListener("click", () => {
    sortBy("slowRejectCycles", bySlow, list, byTotal, bySlow);
  });

  try {
    const response = await fetch("report.json");
    if (!response.ok) {
      throw new Error("HTTP " + response.status + " while loading report.json");
    }

    const raw: unknown = await response.json();
    const report = parseReportJson(raw);
    if (report === null) {
      throw new Error("report.json had an unexpected shape");
    }

    variationActiveReports = [report];
    renderMetadata(report.metadata, commitLine);
    renderDefaultReportList(list, byTotal, bySlow, report);
    list.hidden = false;
    hideCompareResults(compareResults);
    document.body.classList.remove("compare-active");
    status.hidden = true;
    const gitHistory = await loadCompareControls(
      compareControls,
      compareLeftSelectField,
      compareRightSelectField,
      compareLeftFileField,
      compareRightFileField,
      compareLeft,
      compareRight,
      compareLeftFile,
      compareRightFile,
      compareStatus,
      report.metadata
    );
    renderGitHistoryGraph(gitHistoryGraph, gitHistory, [report.metadata]);
    installCompareSelectDropdown(compareLeftDropdown, compareLeftSearch, compareLeft, compareLeftNoMatches);
    installCompareSelectDropdown(compareRightDropdown, compareRightSearch, compareRight, compareRightNoMatches);
    installCompareHandler(
      report,
      compareRun,
      compareLeftOnly,
      compareRightOnly,
      getReportSource(report.metadata),
      compareLeft,
      compareRight,
      compareLeftFile,
      compareRightFile,
      compareStatus,
      list,
      sortControls,
      compareResults,
      gitHistoryGraph,
      gitHistory,
      byTotal,
      bySlow
    );
  } catch (error: unknown) {
    status.hidden = false;
    status.classList.add("error");
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = "Failed to load report data: " + message;
  }
}

void main();
