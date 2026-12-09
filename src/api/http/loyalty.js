import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
import { readTier } from "./tier";
const decimal = value => typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value);
const date = value => typeof value === "string" && Number.isFinite(Date.parse(value));
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const invalid = () => new ApiError(commerceI18n.t("commerce:m53d4e42b5b"), {
  code: "INVALID_RESPONSE"
});
function unwrap(input, query) {
  const data = fromApi(input);
  const {
    balance,
    totalEarned,
    policy,
    transactions,
    meta
  } = data ?? {};
  if (!decimal(balance) || !decimal(totalEarned) || BigInt(balance) > BigInt(totalEarned) || !policy || typeof policy.version !== "string" || !policy.version || !Number.isSafeInteger(policy.earnRateVnd) || policy.earnRateVnd <= 0 || !date(policy.effectiveAt) || !Array.isArray(transactions) || meta?.page !== query.page || meta?.limit !== query.limit || !decimal(meta.total) || transactions.length > meta.limit || BigInt(transactions.length) > BigInt(meta.total)) {
    throw invalid();
  }
  const history = transactions.map(entry => {
    const {
      id,
      transactionType,
      pointsDelta,
      createdAt
    } = entry ?? {};
    if (typeof id !== "string" || !uuid.test(id) || !["EARN", "REVERSAL"].includes(transactionType) || typeof pointsDelta !== "string" || !(transactionType === "EARN" ? /^[1-9][0-9]*$/ : /^-[1-9][0-9]*$/).test(pointsDelta) || !date(createdAt)) throw invalid();
    return {
      id,
      transactionType,
      pointsDelta,
      createdAt
    };
  });
  const summary = {
    balance,
    totalEarned,
    policy,
    transactions: history,
    meta
  };
  return query.include_tier === "true" ? {
    ...summary,
    tier: readTier(data.tier)
  } : summary;
}
export function createLoyaltyHttpApi(request) {
  const read = (path, query) => request(path, {
    preserveEnvelope: true,
    query
  });
  return {
    async getOwn(query) {
      const {
        data
      } = (await read("/api/v1/membership/me/loyalty", query)) ?? {};
      return data === null ? null : unwrap(data, query);
    },
    async getStaff(memberId, query) {
      const {
        data
      } = (await read(`/api/v1/membership/manage/${encodeId(memberId)}/loyalty`, query)) ?? {};
      return unwrap(data, query);
    }
  };
}
