import { asCollection, encodeId, fromApi, toApi } from "./mapping";

function normalizeTicketMessage(payload = {}) {
  const mapped = fromApi(payload);
  return {
    ...mapped,
    senderRole:
      typeof mapped.senderRole === "string"
        ? mapped.senderRole.toLowerCase()
        : mapped.senderRole,
    clientMessageId: mapped.clientMessageId ?? null,
  };
}

function normalizeTicketHistory(payload = {}) {
  const mapped = fromApi(payload);
  return {
    ...mapped,
    actorRole:
      typeof mapped.actorRole === "string"
        ? mapped.actorRole.toLowerCase()
        : null,
  };
}

export function normalizeSupportTicket(payload) {
  const mapped = fromApi(payload);
  if (!mapped || typeof mapped !== "object") return mapped ?? null;
  const ticket = mapped.ticket ?? mapped;
  return {
    ...ticket,
    channel:
      typeof ticket.channel === "string"
        ? ticket.channel.toUpperCase()
        : "TICKET",
    category:
      typeof ticket.category === "string"
        ? ticket.category.toUpperCase()
        : ticket.category,
    priority:
      typeof ticket.priority === "string"
        ? ticket.priority.toUpperCase()
        : ticket.priority,
    status:
      typeof ticket.status === "string"
        ? ticket.status.toUpperCase()
        : ticket.status,
    unreadCount: Number(ticket.unreadCount ?? 0),
    lastMessageAt: ticket.lastMessageAt ?? ticket.updatedAt ?? null,
    lastMessagePreview: ticket.lastMessagePreview ?? null,
    messageCount: Number(ticket.messageCount ?? ticket.messages?.length ?? 0),
    ...(Array.isArray(ticket.messages)
      ? { messages: ticket.messages.map(normalizeTicketMessage) }
      : {}),
    ...(Array.isArray(ticket.history)
      ? { history: ticket.history.map(normalizeTicketHistory) }
      : {}),
  };
}

function cleanTicketQuery(filters = {}) {
  const query = {};
  if (filters.channel && filters.channel !== "all") {
    query.channel = String(filters.channel).trim().toUpperCase();
  }
  if (filters.unreadOnly ?? filters.unread_only) {
    query.unread_only = "true";
  }
  if (filters.status && filters.status !== "all") {
    query.status = String(filters.status).trim().toUpperCase();
  }
  if (filters.category && filters.category !== "all") {
    query.category = String(filters.category).trim().toUpperCase();
  }
  if (filters.priority && filters.priority !== "all") {
    query.priority = String(filters.priority).trim().toUpperCase();
  }
  if (filters.assigned && filters.assigned !== "all") {
    query.assigned = String(filters.assigned).trim();
  }
  const q = filters.q ?? filters.search ?? filters.query;
  if (typeof q === "string" && q.trim()) query.q = q.trim();
  if (filters.page !== undefined) query.page = filters.page;
  if (filters.limit !== undefined) query.limit = filters.limit;
  return query;
}

export function createSupportHttpApi(request) {
  return {
    async createTicket(payload = {}) {
      const channel = payload.channel
        ? String(payload.channel).trim().toUpperCase()
        : undefined;
      const body = {
        ...(channel ? { channel } : {}),
        category: String(payload.category ?? "OTHER").trim().toUpperCase(),
        ...(payload.priority
          ? { priority: String(payload.priority).trim().toUpperCase() }
          : {}),
        ...(payload.bookingCode?.trim()
          ? { booking_code: payload.bookingCode.trim() }
          : {}),
        ...(payload.subject !== undefined
          ? { subject: String(payload.subject ?? "").trim() }
          : {}),
        ...(payload.description !== undefined
          ? { description: String(payload.description ?? "").trim() }
          : {}),
        ...(payload.initialMessage !== undefined
          ? { initial_message: String(payload.initialMessage ?? "").trim() }
          : {}),
        ...(payload.clientMessageId
          ? { client_message_id: String(payload.clientMessageId).trim() }
          : {}),
      };
      const response = await request("/api/v1/support/tickets", {
        method: "POST",
        body,
      });
      return normalizeSupportTicket(response);
    },

    async listMine(filters = {}, options = {}) {
      const query = cleanTicketQuery(filters);
      const response = await request("/api/v1/support/tickets/mine", {
        ...(Object.keys(query).length ? { query } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
      const collection = asCollection(response, ["tickets"]);
      return { ...collection, data: collection.data.map(normalizeSupportTicket) };
    },

    async listAll(filters = {}, options = {}) {
      const query = cleanTicketQuery(filters);
      const response = await request("/api/v1/support/tickets", {
        ...(Object.keys(query).length ? { query } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
      const collection = asCollection(response, ["tickets"]);
      return { ...collection, data: collection.data.map(normalizeSupportTicket) };
    },

    async getById(id) {
      const response = await request(`/api/v1/support/tickets/${encodeId(id)}`);
      return normalizeSupportTicket(response);
    },

    async claim(id, payload = {}) {
      const body = {};
      if (payload.assigneeId ?? payload.assignee_id) {
        body.assignee_id = payload.assigneeId ?? payload.assignee_id;
      }
      if (payload.note?.trim()) body.note = payload.note.trim();
      const response = await request(
        `/api/v1/support/tickets/${encodeId(id)}/claim`,
        {
          method: "POST",
          body,
        },
      );
      return normalizeSupportTicket(response);
    },

    async reply(id, payload = {}) {
      const response = await request(
        `/api/v1/support/tickets/${encodeId(id)}/messages`,
        {
          method: "POST",
          body: {
            body: String(payload.body ?? "").trim(),
            ...(payload.clientMessageId
              ? { client_message_id: String(payload.clientMessageId).trim() }
              : {}),
          },
        },
      );
      const mapped = fromApi(response);
      return {
        outcome: mapped?.outcome ?? "CREATED",
        deduplicated: Boolean(mapped?.deduplicated),
        message: mapped?.message ? normalizeTicketMessage(mapped.message) : null,
        ticket: mapped?.ticket ? normalizeSupportTicket(mapped.ticket) : null,
      };
    },

    async unreadSummary(options = {}) {
      const response = await request("/api/v1/support/unread-count", {
        ...(options.signal ? { signal: options.signal } : {}),
      });
      const mapped = fromApi(response);
      return {
        unreadMessages: Number(mapped?.unreadMessages ?? 0),
        unreadTickets: Number(mapped?.unreadTickets ?? 0),
      };
    },

    async markRead(id) {
      const response = await request(
        `/api/v1/support/tickets/${encodeId(id)}/read`,
        { method: "POST", body: {} },
      );
      return fromApi(response);
    },

    async listMessagesAfter(id, { after, limit } = {}) {
      const query = {};
      if (after) query.after = String(after);
      if (limit !== undefined) query.limit = limit;
      const collection = asCollection(
        await request(`/api/v1/support/tickets/${encodeId(id)}/messages`, {
          ...(Object.keys(query).length ? { query } : {}),
        }),
        ["messages"],
      );
      return collection.data.map(normalizeTicketMessage);
    },

    async updateStatus(id, payload = {}) {
      const body = toApi({
        ...(payload.status !== undefined
          ? { status: String(payload.status).trim().toUpperCase() }
          : {}),
        ...(payload.category !== undefined
          ? { category: String(payload.category).trim().toUpperCase() }
          : {}),
        ...(payload.priority !== undefined
          ? { priority: String(payload.priority).trim().toUpperCase() }
          : {}),
        ...(payload.resolutionNote !== undefined
          ? { resolutionNote: payload.resolutionNote?.trim() || null }
          : {}),
        ...(payload.note?.trim() ? { note: payload.note.trim() } : {}),
      });
      const response = await request(
        `/api/v1/support/tickets/${encodeId(id)}/status`,
        {
          method: "PATCH",
          body,
        },
      );
      return normalizeSupportTicket(response);
    },

    async closeTicket(id, payload = {}) {
      const body = {};
      if (payload.note?.trim()) body.note = payload.note.trim();
      const response = await request(
        `/api/v1/support/tickets/${encodeId(id)}/close`,
        {
          method: "POST",
          body,
        },
      );
      return normalizeSupportTicket(response);
    },
  };
}
