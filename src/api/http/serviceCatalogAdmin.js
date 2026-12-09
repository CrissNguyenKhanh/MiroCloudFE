import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId } from "./mapping";
import { mapService } from "./serviceCatalog";
const path = "/api/v1/services/admin";
const invalid = () => new ApiError(commerceI18n.t("commerce:m6a7e03f9bc"), {
  code: "INVALID_RESPONSE"
});
export function createServiceCatalogAdminHttpApi(request, approvedHosts = []) {
  const hosts = new Set(approvedHosts);
  function read(item) {
    const service = mapService(item, hosts);
    const {
      version,
      updated_at: updatedAt,
      updated_by: updatedBy
    } = item;
    if (!Number.isSafeInteger(version) || version < 0 || updatedAt !== null && (typeof updatedAt !== "string" || Number.isNaN(Date.parse(updatedAt))) || updatedBy !== null && typeof updatedBy !== "string" || updatedAt === null !== (updatedBy === null)) throw invalid();
    return {
      ...service,
      version,
      updatedAt,
      updatedBy
    };
  }
  return {
    async list(query) {
      const {
        data,
        meta
      } = (await request(path, {
        preserveEnvelope: true,
        query
      })) ?? {};
      if (!Array.isArray(data) || !meta || ![meta.total, meta.summary?.total, meta.summary?.available, meta.summary?.unavailable].every(value => Number.isSafeInteger(value) && value >= 0) || meta.summary.available + meta.summary.unavailable !== meta.summary.total || meta.page !== query.page || meta.limit !== query.limit || data.length > meta.limit) throw invalid();
      return {
        data: data.map(read),
        meta
      };
    },
    async create(body) {
      const response = await request(path, {
        method: "POST",
        preserveEnvelope: true,
        body
      });
      const result = read(response?.data);
      if (result.version !== 0) throw invalid();
      return result;
    },
    async update(id, body) {
      const response = await request(`${path}/${encodeId(id)}`, {
        method: "PATCH",
        preserveEnvelope: true,
        body
      });
      const result = read(response?.data);
      if (result.id !== id || result.version !== body.expected_version + 1) throw invalid();
      return result;
    }
  };
}
