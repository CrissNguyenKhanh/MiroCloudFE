import { apiConfig } from "../api/config";
import { fromApi } from "../api/http/mapping";
import { normalizeSupportTicket } from "../api/http/support";
import { getApiSession } from "../api/session";

const INITIAL_RECONNECT_DELAYS = [1000, 2000, 5000, 10000];
const POLICY_VIOLATION_CLOSE = 1008;

export const SUPPORT_MESSAGE_EVENT = "cloudstay:support-message";
export const SUPPORT_TICKET_UPDATED_EVENT = "cloudstay:support-ticket-updated";
export const SUPPORT_UNREAD_CHANGED_EVENT = "cloudstay:support-unread-changed";

export function dispatchSupportUnreadChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SUPPORT_UNREAD_CHANGED_EVENT));
}

export function resolveSupportWebSocketUrl(baseUrl = apiConfig.identityBaseUrl) {
  const origin =
    baseUrl?.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "");
  if (!origin) return "";
  try {
    const url = new URL(origin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = "/ws/support";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

function normalizeWsMessage(raw) {
  const mapped = fromApi(raw);
  if (!mapped || typeof mapped !== "object") return mapped;
  return {
    ...mapped,
    senderRole:
      typeof mapped.senderRole === "string"
        ? mapped.senderRole.toLowerCase()
        : mapped.senderRole,
    clientMessageId: mapped.clientMessageId ?? null,
  };
}

export function createSupportSocket({
  onMessageCreated,
  onTicketUpdated,
  onMissedMessages,
  onMessageAck,
  onReadAck,
  onStatusChange,
  onError,
  baseUrl,
  WebSocketImpl = typeof WebSocket !== "undefined" ? WebSocket : null,
  getAccessToken = () => getApiSession().accessToken,
  reconnectDelays = INITIAL_RECONNECT_DELAYS,
} = {}) {
  const wsUrl = resolveSupportWebSocketUrl(baseUrl);
  const canConnect =
    !apiConfig.useMock && Boolean(WebSocketImpl) && Boolean(wsUrl) && Boolean(getAccessToken?.());

  if (!canConnect) {
    onStatusChange?.("idle");
    return {
      isConnected: () => false,
      joinTicket: () => false,
      leaveTicket: () => false,
      sendMessage: () => false,
      markRead: () => false,
      close: () => {},
    };
  }

  let closed = false;
  let socket = null;
  let authenticated = false;
  let attempt = 0;
  let reconnectTimer = null;
  const activeRooms = new Map(); // ticketId -> afterISO|null

  function emitStatus(next) {
    onStatusChange?.(next);
  }

  function rawSend(payload) {
    if (!socket || socket.readyState !== 1) return false;
    try {
      socket.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function scheduleReconnect() {
    if (closed || reconnectTimer) return;
    const delay =
      reconnectDelays[Math.min(attempt, reconnectDelays.length - 1)] ?? 10000;
    attempt += 1;
    emitStatus("reconnecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function connect() {
    const token = getAccessToken?.();
    if (closed || !token) {
      emitStatus("disconnected");
      return;
    }
    authenticated = false;
    emitStatus(attempt > 0 ? "reconnecting" : "connecting");

    try {
      socket = new WebSocketImpl(wsUrl);
    } catch {
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      if (closed) return;
      rawSend({ type: "AUTH", token });
    };

    socket.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      if (data?.type === "AUTH_OK") {
        authenticated = true;
        attempt = 0;
        emitStatus("connected");
        for (const [ticketId, after] of activeRooms.entries()) {
          rawSend({
            type: "JOIN_TICKET",
            ticket_id: ticketId,
            ...(after ? { after } : {}),
          });
        }
        return;
      }

      if (data?.type === "MESSAGE_CREATED") {
        const message = normalizeWsMessage(data.message);
        const ticket = data.ticket ? normalizeSupportTicket(data.ticket) : null;
        if (data.ticket_id && message?.createdAt) {
          activeRooms.set(data.ticket_id, message.createdAt);
        }
        const detail = {
          ticketId: data.ticket_id ?? ticket?.id,
          message,
          ticket,
        };
        onMessageCreated?.(detail);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent(SUPPORT_MESSAGE_EVENT, { detail }));
        }
        return;
      }

      if (data?.type === "TICKET_UPDATED") {
        const ticket = data.ticket ? normalizeSupportTicket(data.ticket) : null;
        const detail = {
          ticketId: data.ticket_id ?? ticket?.id,
          ticket,
        };
        onTicketUpdated?.(detail);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent(SUPPORT_TICKET_UPDATED_EVENT, { detail }));
        }
        return;
      }

      if (data?.type === "MISSED_MESSAGES") {
        const messages = Array.isArray(data.messages)
          ? data.messages.map(normalizeWsMessage)
          : [];
        if (data.ticket_id && messages.length > 0) {
          const last = messages[messages.length - 1];
          if (last?.createdAt) activeRooms.set(data.ticket_id, last.createdAt);
        }
        onMissedMessages?.({
          ticketId: data.ticket_id,
          messages,
        });
        return;
      }

      if (data?.type === "MESSAGE_ACK") {
        onMessageAck?.({
          ticketId: data.ticket_id,
          clientMessageId: data.client_message_id ?? null,
          message: normalizeWsMessage(data.message),
          deduplicated: Boolean(data.deduplicated),
        });
        return;
      }

      if (data?.type === "READ_ACK") {
        onReadAck?.({
          ticketId: data.ticket_id,
          unreadCount: Number(data.unread_count ?? 0),
        });
        return;
      }

      if (data?.type === "ERROR") {
        onError?.({
          ticketId: data.ticket_id ?? null,
          clientMessageId: data.client_message_id ?? null,
          code: data.code ?? "WS_ERROR",
          message: data.message ?? "WebSocket error",
        });
      }
    };

    socket.onerror = () => {
      // onclose handles reconnect cleanly.
    };

    socket.onclose = (event) => {
      authenticated = false;
      socket = null;
      if (closed) {
        emitStatus("disconnected");
        return;
      }
      if (event?.code === POLICY_VIOLATION_CLOSE) {
        emitStatus("disconnected");
        onError?.({
          code: "AUTH_FAILED",
          message: event?.reason || "Session invalid",
        });
        return;
      }
      scheduleReconnect();
    };
  }

  connect();

  return {
    isConnected: () => Boolean(socket && socket.readyState === 1 && authenticated),

    joinTicket(ticketId, { after = null } = {}) {
      if (!ticketId) return false;
      activeRooms.set(ticketId, after || activeRooms.get(ticketId) || null);
      if (!authenticated) return false;
      return rawSend({
        type: "JOIN_TICKET",
        ticket_id: ticketId,
        ...(after ? { after } : {}),
      });
    },

    leaveTicket(ticketId) {
      if (!ticketId) return false;
      activeRooms.delete(ticketId);
      if (!authenticated) return false;
      return rawSend({ type: "LEAVE_TICKET", ticket_id: ticketId });
    },

    sendMessage({ ticketId, body, clientMessageId }) {
      if (!ticketId || !authenticated) return false;
      return rawSend({
        type: "SEND_MESSAGE",
        ticket_id: ticketId,
        body: String(body ?? ""),
        ...(clientMessageId ? { client_message_id: clientMessageId } : {}),
      });
    },

    markRead(ticketId) {
      if (!ticketId || !authenticated) return false;
      return rawSend({ type: "MARK_READ", ticket_id: ticketId });
    },

    close() {
      closed = true;
      authenticated = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        try {
          socket.close(1000, "Client closing");
        } catch {
          // Ignore close errors.
        }
        socket = null;
      }
      emitStatus("disconnected");
    },
  };
}
