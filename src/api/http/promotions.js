import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { bookingBody } from "./bookings";
import { encodeId, fromApi } from "./mapping";
const campaigns = "/api/v1/promotions";
const vouchers = "/api/v1/vouchers/manage";
const invalid = () => new ApiError(commerceI18n.t("commerce:mea0040584b"), {
  code: "INVALID_RESPONSE"
});
const amount = value => typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value) && BigInt(value) <= BigInt(Number.MAX_SAFE_INTEGER);
export function createPromotionsHttpApi(request) {
  const list = async (path, query, anonymous = false) => fromApi(await request(path, {
    query,
    anonymous,
    preserveEnvelope: true
  }));
  const save = async (path, id, body) => fromApi(await request(id ? path + "/" + encodeId(id) : path, {
    method: id ? "PATCH" : "POST",
    body
  }));
  return {
    list: query => list(campaigns, query, true),
    staffList: query => list(campaigns + "/manage", query),
    voucherList: query => list(vouchers, query),
    savePromotion: (id, body) => save(campaigns + "/manage", id, body),
    saveVoucher: (id, body) => save(vouchers, id, body),
    async quote(intent) {
      const result = fromApi(await request(campaigns + "/quote", {
        method: "POST",
        body: bookingBody(intent)
      }));
      const p = result?.pricing;
      if (!p || p.currency !== "VND" || ![p.originalAmount, p.discountAmount, p.finalAmount].every(amount) || BigInt(p.originalAmount) - BigInt(p.discountAmount) !== BigInt(p.finalAmount) || !/^[0-9a-f]{64}$/.test(result.priceConfirmation ?? "") || !(result.estimatedPoints === null || amount(result.estimatedPoints))) throw invalid();
      return result;
    }
  };
}
