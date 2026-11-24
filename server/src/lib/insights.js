// GENERATED from the file of the same name in src/lib/ by `npm run sync:server`. Do not edit by hand.
const HOUR = 36e5;
const DAY = 24 * HOUR;
const time = (iso) => iso ? new Date(iso).getTime() : Number.NaN;
const percent = (part, whole) => whole === 0 ? null : Math.round(part / whole * 100);
const round1 = (value) => Math.round(value * 10) / 10;
function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return round1(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
}
function average(values) {
  if (values.length === 0) return null;
  return round1(values.reduce((sum, value) => sum + value, 0) / values.length);
}
function firstResponseHours(complaint) {
  const start = time(complaint.clockStartedAt ?? complaint.submittedAt);
  const responded = time(complaint.firstRespondedAt);
  if (Number.isNaN(start) || Number.isNaN(responded)) return void 0;
  return Math.max(0, (responded - start) / HOUR);
}
function firstResponseOnTime(complaint) {
  if (!complaint.firstRespondedAt || !complaint.firstResponseDueAt) return void 0;
  return time(complaint.firstRespondedAt) <= time(complaint.firstResponseDueAt);
}
function resolvedOnTime(complaint) {
  if (!complaint.resolvedAt || !complaint.dueAt) return void 0;
  return time(complaint.resolvedAt) <= time(complaint.dueAt);
}
function performanceOf(complaints, open, now) {
  const firstJudged = complaints.map(firstResponseOnTime).filter((value) => value !== void 0);
  const resolvedJudged = complaints.map(resolvedOnTime).filter((value) => value !== void 0);
  const hours = complaints.map(firstResponseHours).filter((value) => value !== void 0);
  const ratings = complaints.map((complaint) => complaint.satisfactionRating).filter((value) => typeof value === "number");
  return {
    total: complaints.length,
    open: complaints.filter((complaint) => open.has(complaint.status)).length,
    overdue: complaints.filter(
      (complaint) => open.has(complaint.status) && complaint.status !== "RESOLVED" && complaint.dueAt !== void 0 && time(complaint.dueAt) < now
    ).length,
    firstResponseOnTimeRate: percent(firstJudged.filter(Boolean).length, firstJudged.length),
    firstJudged: firstJudged.length,
    resolvedOnTimeRate: percent(resolvedJudged.filter(Boolean).length, resolvedJudged.length),
    resolvedJudged: resolvedJudged.length,
    medianFirstResponseHours: median(hours),
    averageRating: average(ratings),
    ratings: ratings.length
  };
}
function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(date) {
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}
function computeInsights(all, options) {
  const now = (options.now ?? /* @__PURE__ */ new Date()).getTime();
  const open = new Set(options.openStatuses);
  const period = options.period ?? { start: new Date(now - 30 * DAY), end: new Date(now) };
  const inPeriod = (complaint) => {
    const submitted = time(complaint.submittedAt);
    return submitted >= period.start.getTime() && submitted < period.end.getTime();
  };
  const scoped = options.period ? all.filter(inPeriod) : all;
  const overall = performanceOf(scoped, open, now);
  const departments = options.blocks.map((block) => {
    const own = scoped.filter((complaint) => complaint.block === block.id);
    const figures = performanceOf(own, open, now);
    return {
      key: block.id,
      label: block.label,
      total: figures.total,
      open: figures.open,
      overdue: figures.overdue,
      firstResponseOnTimeRate: figures.firstResponseOnTimeRate,
      resolvedOnTimeRate: figures.resolvedOnTimeRate,
      medianFirstResponseHours: figures.medianFirstResponseHours,
      averageRating: figures.averageRating,
      ratings: figures.ratings
    };
  });
  const groups = /* @__PURE__ */ new Map();
  for (const complaint of all.filter(inPeriod)) {
    if (!complaint.block) continue;
    const issue = complaint.typeLabel ?? options.categoryLabel(complaint.category);
    const key = `${complaint.block}::${issue.toLowerCase()}`;
    groups.set(key, [...groups.get(key) ?? [], complaint]);
  }
  const blockLabel = new Map(options.blocks.map((block) => [block.id, block.label]));
  const hotspots = [...groups.entries()].map(([key, items]) => {
    const first = items[0];
    const reports = items.reduce((sum, item) => sum + 1 + (item.supporters?.length ?? 0), 0);
    const latest = items.reduce((max, item) => item.submittedAt > max ? item.submittedAt : max, first.submittedAt);
    return {
      key,
      blockLabel: blockLabel.get(first.block) ?? first.block,
      issue: first.typeLabel ?? options.categoryLabel(first.category),
      reports,
      complaints: items.length,
      open: items.filter((item) => open.has(item.status)).length,
      latestAt: latest,
      references: items.slice().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 5).map((item) => item.reference)
    };
  }).filter((hotspot) => hotspot.reports >= 3).sort((a, b) => b.reports - a.reports || b.latestAt.localeCompare(a.latestAt)).slice(0, 8);
  const endMonth = new Date(period.end.getTime() - 1);
  const byMonth = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(endMonth.getFullYear(), endMonth.getMonth() - (5 - index), 1);
    const key = monthKey(month);
    const ratings = all.filter(
      (complaint) => typeof complaint.satisfactionRating === "number" && complaint.closedAt && monthKey(new Date(complaint.closedAt)) === key
    ).map((complaint) => complaint.satisfactionRating);
    return { key, label: monthLabel(month), average: average(ratings), count: ratings.length };
  });
  return {
    firstResponse: {
      medianHours: overall.medianFirstResponseHours,
      onTimeRate: overall.firstResponseOnTimeRate,
      measured: overall.firstJudged
    },
    resolution: { onTimeRate: overall.resolvedOnTimeRate, measured: overall.resolvedJudged },
    autoEscalated: scoped.filter((complaint) => complaint.transfer?.automatic).length,
    reopened: scoped.filter((complaint) => (complaint.reopenCount ?? 0) > 0).length,
    satisfaction: { average: overall.averageRating, count: overall.ratings, byMonth },
    departments,
    hotspots
  };
}
function monthPeriod(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const index = Number(match[2]) - 1;
  if (index < 0 || index > 11) return null;
  const start = new Date(year, index, 1);
  return {
    start,
    end: new Date(year, index + 1, 1),
    label: start.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
  };
}
export {
  computeInsights,
  monthPeriod
};
