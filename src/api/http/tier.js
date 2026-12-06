import { ApiError } from "../errors";

const decimal = (value) => typeof value === "string" && /^(0|[1-9]\d*)$/.test(value);
const words = (value) => typeof value === "string" && value.length > 0;
const invalid = () => new ApiError("Máy chủ trả dữ liệu hạng thành viên không hợp lệ.", { code:"INVALID_RESPONSE" });

const validBenefit = (item) => words(item?.code) && words(item.label) &&
  (item.status === "DEPENDENCY" ? words(item.dependency) :
    (item.status === "AVAILABLE" || item.status === "PLANNED") && item.dependency === null);

export function readTier(tier) {
  if (!words(tier?.policyVersion) || typeof tier.membershipEligible !== "boolean"
      || !decimal(tier.qualifyingPoints) || !decimal(tier.remainingPoints)
      || !Number.isInteger(tier.progressBps) || tier.progressBps < 0 || tier.progressBps > 10000
      || !Array.isArray(tier.benefits) || !tier.benefits.every(validBenefit)
      || !Array.isArray(tier.catalog) || tier.catalog.length === 0) throw invalid();

  const catalog = tier.catalog;
  const codes = new Set();
  for (const [index, entry] of catalog.entries()) {
    if (!words(entry?.code) || !words(entry.label) || !decimal(entry.threshold)
        || codes.has(entry.code) || !Array.isArray(entry.benefits) || !entry.benefits.every(validBenefit)
        || (index === 0 ? entry.threshold !== "0" : BigInt(entry.threshold) <= BigInt(catalog[index - 1].threshold))) {
      throw invalid();
    }
    codes.add(entry.code);
  }
  const qualifying = BigInt(tier.qualifyingPoints);
  const index = catalog.findIndex(({ code }) => code === tier.currentTier);
  const current = catalog[index];
  const next = catalog[index + 1];
  if (!current || tier.currentThreshold !== current.threshold || qualifying < BigInt(current.threshold)) throw invalid();
  if (next) {
    if (tier.nextTier !== next.code || tier.nextThreshold !== next.threshold
        || qualifying >= BigInt(next.threshold) || tier.remainingPoints !== String(BigInt(next.threshold) - qualifying)) throw invalid();
  } else if (tier.nextTier !== null || tier.nextThreshold !== null || tier.remainingPoints !== "0" || tier.progressBps !== 10000) {
    throw invalid();
  }
  return tier;
}
