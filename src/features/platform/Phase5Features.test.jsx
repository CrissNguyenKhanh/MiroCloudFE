import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import i18n, { changeAppLanguage, i18nResources, LANGUAGE_STORAGE_KEY } from "../../i18n";
import { formatCurrency, formatDateTime } from "../../i18n/format";
import { resolveAvatarUrl } from "../../api/http/mapping";
import { createSupportSocket } from "../../realtime/supportSocket";
import LanguageSwitcher from "../../components/common/LanguageSwitcher";
import GoogleAuthButton, { GOOGLE_OAUTH_STORAGE_KEY } from "../../components/auth/GoogleAuthButton";
import GoogleCallbackPage from "../../pages/GoogleCallbackPage";
import LiveChatWidget from "./support/LiveChatWidget";

const mocks = vi.hoisted(() => ({
  auth: {
    user: null,
    role: "guest",
    isAuthenticated: false,
    isStaff: false,
    isAdmin: false,
    updateUser: vi.fn(),
    loginWithGoogleCallback: vi.fn(),
  },
  showToast: vi.fn(),
  identity: {
    updateMe: vi.fn(),
    getGoogleStatus: vi.fn(),
    getGoogleAuthUrl: vi.fn(),
  },
  support: {
    listMine: vi.fn(),
    createTicket: vi.fn(),
    getById: vi.fn(),
    reply: vi.fn(),
    unreadSummary: vi.fn(),
    markRead: vi.fn(),
    closeTicket: vi.fn(),
  },
  isMockMode: false,
}));

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => mocks.auth,
  useOptionalAuth: () => mocks.auth,
}));

vi.mock("../../contexts/ToastContext", () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}));

vi.mock("../../api", () => ({
  get isMockMode() {
    return mocks.isMockMode;
  },
  api: {
    identity: mocks.identity,
    support: mocks.support,
  },
}));

vi.mock("../../api/config", () => ({
  isMockMode: false,
  apiConfig: {
    useMock: false,
    identityBaseUrl: "http://localhost:3001",
    bookingBaseUrl: "http://localhost:3002",
    notificationBaseUrl: "http://localhost:3003",
    timeoutMs: 30000,
  },
}));

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe("Phase 5 Features: K19 i18n, K02 Google OAuth, K05 Avatar URL, K12 Live Chat", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    await changeAppLanguage("vi", { persist: false });
    mocks.auth.user = null;
    mocks.auth.role = "guest";
    mocks.auth.isAuthenticated = false;
    mocks.auth.isStaff = false;
    mocks.auth.isAdmin = false;
    mocks.identity.getGoogleStatus.mockResolvedValue({
      enabled: false,
      mode: null,
      clientId: null,
    });
    mocks.support.listMine.mockResolvedValue({ data: [], meta: { total: 0 } });
    mocks.support.unreadSummary.mockResolvedValue({ unreadMessages: 0, unreadTickets: 0 });
    mocks.support.markRead.mockResolvedValue({ unreadCount: 0 });
  });

  it("K19: keeps 100% key parity across VI and EN translation dictionaries", () => {
    const namespaces = Object.keys(i18nResources.vi);
    expect(namespaces.sort()).toEqual(Object.keys(i18nResources.en).sort());
    for (const ns of namespaces) {
      expect(flattenKeys(i18nResources.en[ns])).toEqual(
        flattenKeys(i18nResources.vi[ns]),
      );
    }
  });

  it("K19: LanguageSwitcher toggles VI/EN, sets document lang & localStorage, and persists via updateMe when authenticated", async () => {
    const user = userEvent.setup();
    mocks.auth.isAuthenticated = true;
    mocks.auth.role = "customer";
    mocks.auth.user = { id: "u-1", email: "guest@cloudstay.vn", preferredLanguage: "vi" };
    mocks.identity.updateMe.mockResolvedValue({
      id: "u-1",
      email: "guest@cloudstay.vn",
      role: "customer",
      status: "active",
      preferredLanguage: "en",
    });

    render(<LanguageSwitcher />);
    const enBtn = screen.getByRole("button", { name: "EN" });
    await user.click(enBtn);

    await waitFor(() => expect(i18n.language).toBe("en"));
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(mocks.identity.updateMe).toHaveBeenCalledWith({ preferredLanguage: "en" });
    expect(mocks.auth.updateUser).toHaveBeenCalled();

    expect(formatCurrency(1500000, "VND", "en")).toMatch(/1,500,000/);
    expect(formatDateTime("2026-12-07T08:00:00Z", "en")).not.toBe("No data");
  });

  it("K05: resolveAvatarUrl maps relative /api/v1/avatars/* paths to identityBaseUrl and preserves external HTTPS URLs", () => {
    expect(resolveAvatarUrl("/api/v1/avatars/avatar-123.png")).toBe(
      "http://localhost:3001/api/v1/avatars/avatar-123.png",
    );
    expect(resolveAvatarUrl("https://cdn.example/avatar.png")).toBe(
      "https://cdn.example/avatar.png",
    );
    expect(resolveAvatarUrl(null)).toBeNull();
  });

  it("K02: GoogleAuthButton stays honestly disabled without OAuth client config, and initiates signed redirect flow when configured", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<GoogleAuthButton mode="login" redirectTo="/bookings" />);

    const btn = await screen.findByTestId("google-auth-button");
    await waitFor(() => expect(btn).toBeDisabled());
    expect(screen.getByText(/GOOGLE_CLIENT_ID/)).toBeVisible();

    mocks.identity.getGoogleStatus.mockResolvedValue({
      enabled: true,
      mode: "redirect",
      clientId: "mock-google-client-id.apps.googleusercontent.com",
    });
    mocks.identity.getGoogleAuthUrl.mockResolvedValue({
      url: "https://accounts.google.com/o/oauth2/v2/auth?state=signed-state",
      state: "signed-state",
    });

    const assignMock = vi.fn();
    Object.defineProperty(window, "location", {
      writable: true,
      value: { ...window.location, assign: assignMock },
    });

    rerender(<GoogleAuthButton key="enabled" mode="login" redirectTo="/bookings" />);
    const enabledBtn = await screen.findByTestId("google-auth-button");
    await waitFor(() => expect(enabledBtn).not.toBeDisabled());

    await user.click(enabledBtn);
    await waitFor(() =>
      expect(assignMock).toHaveBeenCalledWith(
        "https://accounts.google.com/o/oauth2/v2/auth?state=signed-state",
      ),
    );
    const saved = JSON.parse(window.sessionStorage.getItem(GOOGLE_OAUTH_STORAGE_KEY));
    expect(saved.redirectTo).toBe("/bookings");
    expect(typeof saved.nonce).toBe("string");
  });

  it("K02: GoogleCallbackPage handles cancellation and exchanges valid code/state once", async () => {
    render(
      <MemoryRouter initialEntries={["/auth/google/callback?error=access_denied"]}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/hủy đăng nhập/i);

    window.sessionStorage.setItem(
      GOOGLE_OAUTH_STORAGE_KEY,
      JSON.stringify({ nonce: "nonce-123", redirectTo: "/account" }),
    );
    mocks.auth.loginWithGoogleCallback.mockResolvedValue({
      user: { id: "u-g1", role: "customer", email: "g@example.com" },
      redirectTo: "/account",
    });

    render(
      <MemoryRouter initialEntries={["/auth/google/callback?code=code-1&state=state-1"]}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
          <Route path="/account" element={<div>Customer Account Target</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Customer Account Target")).toBeVisible();
    expect(mocks.auth.loginWithGoogleCallback).toHaveBeenCalledWith({
      code: "code-1",
      state: "state-1",
      clientNonce: "nonce-123",
    });
  });

  it("K12: createSupportSocket authenticates, joins room with missed-message sync, and broadcasts MESSAGE_CREATED", () => {
    const instances = [];
    class FakeWebSocket {
      constructor(url) {
        this.url = url;
        this.readyState = 1;
        this.sent = [];
        instances.push(this);
      }
      send(payload) {
        this.sent.push(JSON.parse(payload));
      }
      close() {
        this.readyState = 3;
        this.onclose?.({ code: 1000 });
      }
    }

    const onMessageCreated = vi.fn();
    const onMissedMessages = vi.fn();
    const onStatusChange = vi.fn();

    const sock = createSupportSocket({
      baseUrl: "http://localhost:3001",
      WebSocketImpl: FakeWebSocket,
      getAccessToken: () => "jwt-token-123",
      onMessageCreated,
      onMissedMessages,
      onStatusChange,
    });

    expect(instances).toHaveLength(1);
    expect(instances[0].url).toBe("ws://localhost:3001/ws/support");

    sock.joinTicket("11111111-1111-1111-1111-111111111111", { after: "2026-12-07T00:00:00Z" });
    instances[0].onopen();
    expect(instances[0].sent[0]).toEqual({ type: "AUTH", token: "jwt-token-123" });

    instances[0].onmessage({ data: JSON.stringify({ type: "AUTH_OK", user: { id: "u1" } }) });
    expect(onStatusChange).toHaveBeenCalledWith("connected");
    expect(instances[0].sent[1]).toEqual({
      type: "JOIN_TICKET",
      ticket_id: "11111111-1111-1111-1111-111111111111",
      after: "2026-12-07T00:00:00Z",
    });

    instances[0].onmessage({
      data: JSON.stringify({
        type: "MISSED_MESSAGES",
        ticket_id: "11111111-1111-1111-1111-111111111111",
        messages: [{ id: "m-missed", body: "Catchup", created_at: "2026-12-07T00:05:00Z" }],
      }),
    });
    expect(onMissedMessages).toHaveBeenCalledTimes(1);

    instances[0].onmessage({
      data: JSON.stringify({
        type: "MESSAGE_CREATED",
        ticket_id: "11111111-1111-1111-1111-111111111111",
        message: { id: "m-live", sender_role: "SUPPORT", body: "Xin chào!", created_at: "2026-12-07T00:06:00Z" },
      }),
    });
    expect(onMessageCreated).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketId: "11111111-1111-1111-1111-111111111111",
        message: expect.objectContaining({ id: "m-live", body: "Xin chào!", senderRole: "support" }),
      }),
    );

    sock.close();
  });

  it("K12: LiveChatWidget prompts login for Guest and sends + receives live chat messages for Customer", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <LiveChatWidget />
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId("live-chat-launcher"));
    expect(await screen.findByText(/Đăng nhập để chat/i)).toBeVisible();
    unmount();

    mocks.auth.isAuthenticated = true;
    mocks.auth.role = "customer";
    mocks.auth.user = { id: "c-1", fullName: "Khách Test", email: "guest@cloudstay.vn" };
    mocks.support.createTicket.mockResolvedValue({
      id: "t-live-1",
      ticketCode: "SUP-CHAT01",
      channel: "LIVE_CHAT",
      status: "OPEN",
      subject: "Hỗ trợ trực tuyến",
      messages: [
        {
          id: "m-1",
          senderId: "c-1",
          senderRole: "customer",
          senderName: "Khách Test",
          body: "Tôi muốn hỏi nhận phòng sớm",
          createdAt: "2026-12-07T08:00:00Z",
        },
      ],
    });
    mocks.support.reply.mockResolvedValue({
      outcome: "CREATED",
      deduplicated: false,
      message: {
        id: "m-2",
        senderId: "c-1",
        senderRole: "customer",
        senderName: "Khách Test",
        body: "Cảm ơn nhiều!",
        createdAt: "2026-12-07T08:01:00Z",
      },
      ticket: { id: "t-live-1", status: "OPEN" },
    });

    render(
      <MemoryRouter>
        <LiveChatWidget />
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId("live-chat-launcher"));
    await user.click(await screen.findByTestId("live-chat-start-cta"));
    await user.type(
      screen.getByPlaceholderText(/Nhập câu hỏi hoặc vấn đề của bạn/i),
      "Tôi muốn hỏi nhận phòng sớm",
    );
    await user.click(screen.getByTestId("live-chat-create-submit"));

    expect(await screen.findByText("Tôi muốn hỏi nhận phòng sớm")).toBeVisible();
    expect(mocks.support.createTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "LIVE_CHAT",
        initialMessage: "Tôi muốn hỏi nhận phòng sớm",
      }),
    );

    await user.type(screen.getByTestId("live-chat-input"), "Cảm ơn nhiều!");
    await user.click(screen.getByTestId("live-chat-send-btn"));
    expect(await screen.findByText("Cảm ơn nhiều!")).toBeVisible();
    expect(screen.getAllByText("Cảm ơn nhiều!")).toHaveLength(1);
  });
});
