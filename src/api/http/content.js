import { asCollection, encodeId, fromApi, toApi } from "./mapping";

export function normalizeFaq(payload) {
  const mapped = fromApi(payload);
  if (!mapped || typeof mapped !== "object") return mapped ?? null;
  return {
    ...mapped,
    category:
      typeof mapped.category === "string"
        ? mapped.category.toUpperCase()
        : mapped.category,
    sortOrder: Number(mapped.sortOrder ?? 0),
    isPublished: Boolean(mapped.isPublished),
  };
}

export function normalizeWebsiteContent(payload) {
  const mapped = fromApi(payload);
  if (!mapped || typeof mapped !== "object") return mapped ?? null;
  return {
    ...mapped,
    contentType:
      typeof mapped.contentType === "string"
        ? mapped.contentType.toUpperCase()
        : mapped.contentType,
    sortOrder: Number(mapped.sortOrder ?? 0),
    isPublished: Boolean(mapped.isPublished),
  };
}

export function createContentHttpApi(request) {
  return {
    async listPublicFaqs(filters = {}) {
      const query = {};
      if (filters.category && filters.category !== "all") {
        query.category = String(filters.category).trim().toUpperCase();
      }
      if (typeof filters.q === "string" && filters.q.trim()) {
        query.q = filters.q.trim();
      }
      const response = await request("/api/v1/faqs", {
        skipAuth: true,
        skipUnauthorizedHandler: true,
        ...(Object.keys(query).length ? { query } : {}),
      });
      const collection = asCollection(response, ["faqs"]);
      return { ...collection, data: collection.data.map(normalizeFaq) };
    },

    async listPublicContents(filters = {}) {
      const query = {};
      if (filters.type && filters.type !== "all") {
        query.type = String(filters.type).trim().toUpperCase();
      }
      const response = await request("/api/v1/contents", {
        skipAuth: true,
        skipUnauthorizedHandler: true,
        ...(Object.keys(query).length ? { query } : {}),
      });
      const collection = asCollection(response, ["contents"]);
      return {
        ...collection,
        data: collection.data.map(normalizeWebsiteContent),
      };
    },

    async adminListFaqs(filters = {}) {
      const query = {};
      if (filters.category && filters.category !== "all") {
        query.category = String(filters.category).trim().toUpperCase();
      }
      if (filters.published !== undefined && filters.published !== "all") {
        query.published = String(filters.published);
      }
      if (typeof filters.q === "string" && filters.q.trim()) {
        query.q = filters.q.trim();
      }
      const response = await request("/api/v1/admin/faqs", {
        ...(Object.keys(query).length ? { query } : {}),
      });
      const collection = asCollection(response, ["faqs"]);
      return { ...collection, data: collection.data.map(normalizeFaq) };
    },

    async adminCreateFaq(payload = {}) {
      const response = await request("/api/v1/admin/faqs", {
        method: "POST",
        body: toApi({
          category: String(payload.category ?? "GENERAL").toUpperCase(),
          question: String(payload.question ?? "").trim(),
          answer: String(payload.answer ?? "").trim(),
          sortOrder: Number(payload.sortOrder ?? 0),
          isPublished: Boolean(payload.isPublished ?? true),
        }),
      });
      return normalizeFaq(response);
    },

    async adminUpdateFaq(id, patch = {}) {
      const body = {};
      if (patch.category !== undefined) body.category = String(patch.category).toUpperCase();
      if (patch.question !== undefined) body.question = String(patch.question).trim();
      if (patch.answer !== undefined) body.answer = String(patch.answer).trim();
      if (patch.sortOrder !== undefined) body.sort_order = Number(patch.sortOrder);
      if (patch.isPublished !== undefined) body.is_published = Boolean(patch.isPublished);

      const response = await request(`/api/v1/admin/faqs/${encodeId(id)}`, {
        method: "PATCH",
        body,
      });
      return normalizeFaq(response);
    },

    async adminDeleteFaq(id) {
      return fromApi(
        await request(`/api/v1/admin/faqs/${encodeId(id)}`, {
          method: "DELETE",
        }),
      );
    },

    async adminListContents(filters = {}) {
      const query = {};
      if (filters.type && filters.type !== "all") {
        query.type = String(filters.type).trim().toUpperCase();
      }
      const response = await request("/api/v1/admin/contents", {
        ...(Object.keys(query).length ? { query } : {}),
      });
      const collection = asCollection(response, ["contents"]);
      return {
        ...collection,
        data: collection.data.map(normalizeWebsiteContent),
      };
    },

    async adminCreateContent(payload = {}) {
      const response = await request("/api/v1/admin/contents", {
        method: "POST",
        body: toApi({
          slug: String(payload.slug ?? "").trim().toLowerCase(),
          contentType: String(payload.contentType ?? "POLICY").toUpperCase(),
          title: String(payload.title ?? "").trim(),
          summary: String(payload.summary ?? "").trim(),
          body: String(payload.body ?? "").trim(),
          sortOrder: Number(payload.sortOrder ?? 0),
          isPublished: Boolean(payload.isPublished ?? true),
        }),
      });
      return normalizeWebsiteContent(response);
    },

    async adminUpdateContent(id, patch = {}) {
      const body = {};
      if (patch.contentType !== undefined) body.content_type = String(patch.contentType).toUpperCase();
      if (patch.title !== undefined) body.title = String(patch.title).trim();
      if (patch.summary !== undefined) body.summary = String(patch.summary).trim();
      if (patch.body !== undefined) body.body = String(patch.body).trim();
      if (patch.sortOrder !== undefined) body.sort_order = Number(patch.sortOrder);
      if (patch.isPublished !== undefined) body.is_published = Boolean(patch.isPublished);

      const response = await request(`/api/v1/admin/contents/${encodeId(id)}`, {
        method: "PATCH",
        body,
      });
      return normalizeWebsiteContent(response);
    },
  };
}
