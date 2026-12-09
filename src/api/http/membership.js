import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
const own = "/api/v1/membership/me";
const staff = "/api/v1/membership/manage";
const options = {
  preserveEnvelope: true
};
const invalid = () => new ApiError(commerceI18n.t("commerce:m2d5bc47ff9"), {
  code: "INVALID_RESPONSE"
});
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const time = value => typeof value === "string" && Number.isFinite(Date.parse(value));
function member(input) {
  const {
    id,
    membershipCode,
    status,
    joinedAt,
    updatedAt,
    version
  } = fromApi(input) ?? {};
  if (typeof id !== "string" || !uuid.test(id) || membershipCode !== "CS-" + id.replaceAll("-", "").toUpperCase() || !["ACTIVE", "INACTIVE"].includes(status) || !time(joinedAt) || !time(updatedAt) || Date.parse(updatedAt) < Date.parse(joinedAt) || !Number.isInteger(version) || version < 0 || version > 2_147_483_647) {
    throw invalid();
  }
  return {
    id,
    membershipCode,
    status,
    joinedAt,
    updatedAt,
    version
  };
}
export function createMembershipHttpApi(request) {
  return {
    async getOwn() {
      const {
        data
      } = (await request(own, options)) ?? {};
      return data === null ? null : member(data);
    },
    async enroll() {
      return member((await request(own + "/enrollment", {
        ...options,
        method: "POST",
        body: {}
      }))?.data);
    },
    async updateStatus(current, status) {
      const {
        data
      } = (await request(own + "/status", {
        ...options,
        method: "PATCH",
        body: {
          status,
          expected_version: current.version
        }
      })) ?? {};
      const result = member(data);
      if (result.id !== current.id || result.status !== status || result.version !== current.version + 1 || result.joinedAt !== current.joinedAt) throw invalid();
      return result;
    },
    async list(query) {
      const {
        data,
        meta
      } = (await request(staff, {
        ...options,
        query
      })) ?? {};
      if (!Array.isArray(data) || meta?.page !== query.page || meta?.limit !== query.limit || !Number.isSafeInteger(meta.total) || meta.total < 0 || data.length > Math.min(meta.limit, meta.total)) throw invalid();
      return {
        data: data.map(member),
        meta
      };
    },
    async getStaff(id) {
      const result = member((await request(`${staff}/${encodeId(id)}`, options))?.data);
      if (result.id.toLowerCase() !== id.toLowerCase()) throw invalid();
      return result;
    }
  };
}
