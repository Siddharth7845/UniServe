// GENERATED from the file of the same name in src/lib/ by `npm run sync:server`. Do not edit by hand.
const ME_TOO_CATEGORIES = ["INFRASTRUCTURE", "HOSTEL", "IT"];
const ME_TOO_WINDOW_DAYS = 30;
const ME_TOO_MIN_SCORE = 0.2;
const STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "for",
  "not",
  "are",
  "was",
  "were",
  "has",
  "have",
  "had",
  "with",
  "from",
  "this",
  "that",
  "there",
  "our",
  "room",
  "block",
  "since",
  "all",
  "any",
  "very",
  "been",
  "being",
  "into",
  "its",
  "out",
  "one",
  "two",
  "day",
  "days",
  "week",
  "weeks",
  "still",
  "again",
  "working",
  "work",
  "issue",
  "problem",
  "please",
  "floor",
  "near",
  "every"
]);
function titleWords(title) {
  return new Set(
    title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word)).map((word) => word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word)
  );
}
function titleSimilarity(a, b) {
  const left = titleWords(a);
  const right = titleWords(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / (left.size + right.size - shared);
}
function isOpenForMeToo(complaint, now = Date.now()) {
  return complaint.privacy === "NORMAL" && ME_TOO_CATEGORIES.includes(complaint.category) && complaint.status !== "RESOLVED" && complaint.status !== "CLOSED" && now - new Date(complaint.submittedAt).getTime() <= ME_TOO_WINDOW_DAYS * 864e5;
}
function findSimilar(candidates, query) {
  const now = query.now ?? Date.now();
  return candidates.filter(
    (complaint) => complaint.block === query.block && complaint.studentId !== query.viewerId && (!query.typeLabel || complaint.typeLabel === query.typeLabel) && isOpenForMeToo(complaint, now)
  ).map((complaint) => ({ complaint, score: titleSimilarity(query.title, complaint.title) })).filter((match) => match.score >= ME_TOO_MIN_SCORE).sort((a, b) => b.score - a.score || b.complaint.submittedAt.localeCompare(a.complaint.submittedAt)).slice(0, 3);
}
export {
  ME_TOO_CATEGORIES,
  ME_TOO_MIN_SCORE,
  ME_TOO_WINDOW_DAYS,
  findSimilar,
  isOpenForMeToo,
  titleSimilarity,
  titleWords
};
