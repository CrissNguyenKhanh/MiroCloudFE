import { afterEach, describe, expect, it, vi } from "vitest";

import { createHttpApi } from "./index";
import { createNotificationsHttpApi } from "./notifications";

function jsonResponse(payload, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => "application/json; charset=utf-8" },
    json: vi.fn().mockResolvedValue(payload),
  };
}

function createApi() {
  return createHttpApi({
    identityBaseUrl: "https://identity.test",
    bookingBaseUrl: "https://booking.test",
    notificationBaseUrl: "https://notification.test",
    timeoutMs: 1000,
  });
}

describe("verified backend HTTP contracts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a strict reschedule request and maps the returned booking", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {
      id: "booking-1", booking_code: "CS-ABC123", check_in_date: "2028-03-04",
      check_out_date: "2028-03-06", can_reschedule: true,
    } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createApi().bookings.reschedule("booking-1", {
      checkIn: "2028-03-04", checkOut: "2028-03-06", displayOnly: true,
    });
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe("/api/v1/bookings/booking-1/reschedule");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ check_in_date: "2028-03-04", check_out_date: "2028-03-06" });
    expect(result).toMatchObject({ id: "booking-1", code: "CS-ABC123", canReschedule: true });
  });

  it("maps the similar rooms endpoint and preserves the requested date query", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [{
      id: "room-2", room_number: "102", room_type: "DELUXE", price_per_night: 900000,
      capacity: 2, active: true, equipment: [],
    }] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createApi().rooms.similar("room-1", { checkIn: "2028-03-04", checkOut: "2028-03-06", limit: 4 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/v1/rooms/room-1/similar");
    expect(Object.fromEntries(url.searchParams)).toEqual({ check_in: "2028-03-04", check_out: "2028-03-06", limit: "4" });
    expect(result.data[0]).toMatchObject({ id: "room-2", roomNumber: "102", type: "deluxe", pricePerNight: 900000 });
  });

  it("uses authenticated room wishlist and recently viewed endpoints", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: [{
        id: "room-1", room_number: "101", room_type: "DELUXE",
        price_per_night: 900000, capacity: 2, active: true, equipment: [],
      }] }))
      .mockResolvedValueOnce(jsonResponse({ data: { room_id: "room-1" } }, 201))
      .mockResolvedValueOnce(jsonResponse(null, 204))
      .mockResolvedValueOnce(jsonResponse(null, 204));
    vi.stubGlobal("fetch", fetchMock);
    const rooms = createApi().rooms;

    const wishlist = await rooms.wishlist();
    await rooms.addToWishlist("room-1");
    await rooms.removeFromWishlist("room-1");
    await rooms.recordRecentlyViewed("room-1");

    expect(wishlist.data[0]).toMatchObject({ id: "room-1", roomNumber: "101", type: "deluxe" });
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe("/api/v1/me/wishlist");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ room_id: "room-1" });
    expect(fetchMock.mock.calls[2][1].method).toBe("DELETE");
    expect(new URL(fetchMock.mock.calls[3][0]).pathname).toBe("/api/v1/me/recently-viewed");
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ room_id: "room-1" });
  });

  it("loads normalized amenities and room counts from the public endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [{ name: "Wi-Fi", room_count: 7 }] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createApi().amenities.list();
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe("/api/v1/amenities");
    expect(result.data).toEqual([{ name: "Wi-Fi", roomCount: 7 }]);
  });

  it("uses /rooms/search query names and preserves pagination metadata", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "room-1",
            room_number: "101",
            room_type: "DELUXE",
            price_per_night: 0,
            capacity: 2,
            size_sqm: 0,
            bed_type: "King",
            view_label: "City",
            equipment: ["Wi-Fi"],
            active: false,
            featured: false,
          },
        ],
        meta: { page: 2, limit: 9, total: 12 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().rooms.search({
      checkIn: "2028-03-02",
      checkOut: "2028-03-04",
      guests: 2,
      type: "deluxe",
      minPrice: 0,
      maxPrice: 2_000_000,
      page: 2,
      limit: 9,
    });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/v1/rooms/search");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      check_in: "2028-03-02",
      check_out: "2028-03-04",
      guests: "2",
      room_type: "deluxe",
      min_price: "0",
      max_price: "2000000",
      page: "2",
      limit: "9",
    });
    expect(result).toMatchObject({
      data: [
        {
          id: "room-1",
          type: "deluxe",
          pricePerNight: 0,
          size: 0,
          isBookable: false,
        },
      ],
      meta: { page: 2, limit: 9, total: 12 },
    });
  });

  it("sends only the strict booking body and the supplied idempotency key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          data: {
            id: "booking-1",
            booking_code: "CS-ABC123",
            room_id: "room-1",
            check_in_date: "2028-03-02",
            check_out_date: "2028-03-04",
            guests: 2,
            nights: 2,
            price_per_night: 1_000_000,
            total_price: 2_000_000,
            status: "CONFIRMED",
          },
        },
        201,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createApi().bookings.create(
      {
        roomId: "room-1",
        checkInDate: "2028-03-02",
        checkOutDate: "2028-03-04",
        guests: 2,
        specialRequests: "must not be sent",
        displayOnly: true,
      },
      { idempotencyKey: "booking-key-123" },
    );

    const [, options] = fetchMock.mock.calls[0];
    expect(Object.fromEntries(options.headers.entries())).toMatchObject({
      "idempotency-key": "booking-key-123",
    });
    expect(JSON.parse(options.body)).toEqual({
      room_id: "room-1",
      check_in_date: "2028-03-02",
      check_out_date: "2028-03-04",
      guests: 2,
    });
  });

  it("allow-lists admin room fields and toggles with { active }", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { data: { id: "room-1", room_number: "101", active: true } },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: { id: "room-1", room_number: "101", active: false },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const rooms = createApi().rooms;

    await rooms.create({
      roomNumber: "101",
      name: "Deluxe",
      type: "deluxe",
      pricePerNight: 1_000_000,
      capacity: 2,
      size: 30,
      bed: "King",
      view: "City",
      floor: 1,
      featured: false,
      description: "",
      palette: [],
      amenities: ["Wi-Fi"],
      isBookable: true,
      specialRequests: "not allowed",
    });
    await rooms.toggleBookable("room-1", false);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      room_number: "101",
      name: "Deluxe",
      room_type: "deluxe",
      price_per_night: 1_000_000,
      capacity: 2,
      size_sqm: 30,
      bed_type: "King",
      view_label: "City",
      floor: 1,
      featured: false,
      description: "",
      palette: [],
      equipment: ["Wi-Fi"],
      active: true,
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      active: false,
    });
  });

  it("loads the complete admin room inventory from the admin endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          { id: "room-1", room_number: "101", active: true },
          { id: "room-2", room_number: "102", active: false },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().rooms.adminList();

    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe(
      "/api/v1/admin/rooms",
    );
    expect(result.data).toEqual([
      expect.objectContaining({ id: "room-1", isBookable: true }),
      expect.objectContaining({ id: "room-2", isBookable: false }),
    ]);
  });

  it("loads confirmed future room bookings for the deactivation warning", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [
      { id: "booking-1", booking_code: "CS-101", check_in_date: "2028-03-02", check_out_date: "2028-03-04" },
    ] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().rooms.futureBookings("room-1");

    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe(
      "/api/v1/admin/rooms/room-1/future-bookings",
    );
    expect(result).toEqual([{
      id: "booking-1",
      bookingCode: "CS-101",
      checkInDate: "2028-03-02",
      checkOutDate: "2028-03-04",
    }]);
  });

  it("maps admin booking filters to the backend snake_case query contract", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [],
        meta: { page: 2, limit: 20, total: 0 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createApi().bookings.adminList({
      status: "confirmed",
      roomId: "11111111-1111-4111-8111-111111111111",
      userId: "22222222-2222-4222-8222-222222222222",
      page: 2,
      limit: 20,
    });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/v1/admin/bookings");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: "confirmed",
      room_id: "11111111-1111-4111-8111-111111111111",
      user_id: "22222222-2222-4222-8222-222222222222",
      page: "2",
      limit: "20",
    });
  });

  it("registers once when backend returns a user without a token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          data: {
            id: "user-1",
            email: "khanh@example.com",
            full_name: "Khánh",
            role: "CUSTOMER",
            status: "ACTIVE",
          },
        },
        201,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().identity.register({
      email: "khanh@example.com",
      password: "Password123!",
      fullName: "Khánh",
      phone: "0901234567",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "khanh@example.com",
      password: "Password123!",
      full_name: "Khánh",
    });
    expect(result).toMatchObject({
      registrationSucceeded: true,
      requiresLogin: true,
      accessToken: null,
    });
  });

  it("keeps the room review summary next to data/meta and maps review fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "review-1",
            booking_id: "booking-1",
            room_id: "room-1",
            room_name: "Deluxe",
            rating: 5,
            title: "",
            comment: "Rất tốt",
            reviewer_name: "Minh Anh",
            status: "VISIBLE",
            created_at: "2028-01-01T10:00:00.000Z",
            updated_at: "2028-01-01T10:00:00.000Z",
          },
        ],
        meta: { page: 1, limit: 5, total: 1 },
        summary: {
          average_rating: 4.5,
          review_count: 2,
          distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().reviews.listForRoom("room-1", {
      rating: 5,
      page: 1,
      limit: 5,
    });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/v1/rooms/room-1/reviews");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      rating: "5",
      page: "1",
      limit: "5",
    });
    expect(result.data[0]).toMatchObject({
      id: "review-1",
      bookingId: "booking-1",
      reviewerName: "Minh Anh",
      status: "visible",
      rating: 5,
    });
    expect(result.meta).toMatchObject({ total: 1 });
    expect(result.summary).toEqual({
      averageRating: 4.5,
      reviewCount: 2,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 },
    });
  });

  it("sends only strict review bodies and uses the documented review endpoints", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            data: {
              id: "review-1",
              rating: 4,
              reviewer_name: "An",
              status: "VISIBLE",
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "review-1",
            rating: 3,
            reviewer_name: "An",
            status: "VISIBLE",
          },
        }),
      )
      .mockResolvedValueOnce({
        status: 204,
        ok: true,
        headers: { get: () => null },
        json: vi.fn(),
      })
      .mockResolvedValueOnce(
        jsonResponse({ data: { id: "review-1", status: "HIDDEN" } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ data: [], meta: { page: 1, limit: 20, total: 0 } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { reviews } = createApi();

    await reviews.create("booking-1", {
      rating: "4",
      title: "Ổn",
      comment: "",
      displayName: "An",
      bookingId: "not-allowed",
      status: "HIDDEN",
    });
    await reviews.update("review-1", { rating: 3 });
    await reviews.remove("review-1");
    await reviews.adminSetStatus("review-1", "hidden");
    await reviews.adminList({
      status: "hidden",
      roomId: "room-1",
      rating: 2,
      page: 2,
      limit: 20,
    });

    const [create, update, remove, setStatus, adminList] = fetchMock.mock.calls;
    expect(new URL(create[0]).pathname).toBe(
      "/api/v1/bookings/booking-1/review",
    );
    expect(create[1].method).toBe("POST");
    expect(JSON.parse(create[1].body)).toEqual({
      rating: 4,
      title: "Ổn",
      comment: "",
      display_name: "An",
    });
    expect(new URL(update[0]).pathname).toBe("/api/v1/reviews/review-1");
    expect(update[1].method).toBe("PATCH");
    expect(JSON.parse(update[1].body)).toEqual({ rating: 3 });
    expect(new URL(remove[0]).pathname).toBe("/api/v1/reviews/review-1");
    expect(remove[1].method).toBe("DELETE");
    expect(new URL(setStatus[0]).pathname).toBe(
      "/api/v1/admin/reviews/review-1/status",
    );
    expect(JSON.parse(setStatus[1].body)).toEqual({ status: "HIDDEN" });
    expect(Object.fromEntries(new URL(adminList[0]).searchParams)).toEqual({
      status: "hidden",
      room_id: "room-1",
      rating: "2",
      page: "2",
      limit: "20",
    });
  });

  it("exposes the review state the backend attaches to booking detail", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: {
          id: "booking-1",
          booking_code: "CS-ABC123",
          room_id: "room-1",
          status: "CONFIRMED",
          check_in_date: "2028-03-02",
          check_out_date: "2028-03-04",
          can_review: false,
          review_id: "review-1",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const booking = await createApi().bookings.getById("booking-1");

    expect(booking).toMatchObject({ canReview: false, reviewId: "review-1" });
  });

  it("uses notification filters, unread-count, and PATCH /read-all endpoints", async () => {
    const request = vi.fn(async (path) => {
      if (path === "/api/v1/notifications") {
        return {
          data: [{ id: "n-1", type: "BOOKING_CREATED", read_at: null }],
          meta: { page: 1, limit: 20, total: 1, unread_count: 1 },
        };
      }
      if (path === "/api/v1/notifications/unread-count") {
        return { unread_count: 3 };
      }
      if (path === "/api/v1/notifications/read-all") {
        return { updated_count: 3, unread_count: 0 };
      }
      return { id: "n-1", read_at: "2026-12-05T10:00:00.000Z" };
    });

    const notifications = createNotificationsHttpApi(request);
    const list = await notifications.mine({
      status: "unread",
      type: "booking_created",
      page: 1,
      limit: 20,
    });
    const unread = await notifications.unreadCount();
    const readAll = await notifications.markAllRead();

    expect(list.data[0]).toMatchObject({ id: "n-1", read: false });
    expect(list.meta).toMatchObject({ total: 1, unreadCount: 1 });
    expect(unread).toBe(3);
    expect(readAll).toMatchObject({
      updatedCount: 3,
      unreadCount: 0,
      failedCount: 0,
    });
    expect(request.mock.calls).toEqual([
      [
        "/api/v1/notifications",
        { query: { status: "unread", type: "BOOKING_CREATED", page: 1, limit: 20 } },
      ],
      ["/api/v1/notifications/unread-count"],
      ["/api/v1/notifications/read-all", { method: "PATCH" }],
    ]);
  });

  it("maps CloudStay 2.0 identity profile, password, staff, dashboard, audit, and settings contracts", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "u-1",
            email: "user@cloudstay.vn",
            full_name: "Nguyễn An",
            phone: "0901234567",
            preferred_language: "en",
            role: "USER",
            status: "ACTIVE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ data: { updated: true, reauthentication_required: true } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            data: {
              id: "staff-1",
              email: "staff@cloudstay.vn",
              full_name: "Lê Tân",
              role: "RECEPTIONIST",
              status: "ACTIVE",
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            summary: { total_users: 10, total_customers: 7, total_staff: 2, total_admins: 1, active_users: 9, locked_users: 1 },
            role_breakdown: { USER: 5, CUSTOMER: 2, ADMIN: 1 },
            registrations_by_day: [{ date: "2026-12-05", count: 2 }],
            recent_users: [],
            recent_audit_logs: [],
            notifications: { unread_count: null, available: false },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: [{ key: "hotel_name", value: "CloudStay Saigon", is_public: true }],
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { identity } = createApi();

    const updatedProfile = await identity.updateMe({
      fullName: "Nguyễn An",
      phone: "",
      avatarUrl: null,
      preferredLanguage: "en",
    });
    const pwRes = await identity.changePassword({
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword1!",
    });
    const staff = await identity.createStaff({
      email: "staff@cloudstay.vn",
      password: "Password123!",
      fullName: "Lê Tân",
      role: "receptionist",
    });
    const dash = await identity.getDashboard({ days: 7 });
    const settings = await identity.updateAdminSettings({
      hotelName: "CloudStay Saigon",
      invalidUnknownKey: "ignored",
    });

    expect(updatedProfile.role).toBe("customer");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      full_name: "Nguyễn An",
      phone: null,
      avatar_url: null,
      preferred_language: "en",
    });
    expect(pwRes).toEqual({ updated: true, reauthenticationRequired: true });
    expect(staff.role).toBe("receptionist");
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toMatchObject({
      email: "staff@cloudstay.vn",
      role: "RECEPTIONIST",
    });
    expect(dash.roleBreakdown.customer).toBe(7);
    expect(dash.notifications).toEqual({ unreadCount: null, available: false });
    expect(settings.data[0]).toMatchObject({ key: "hotel_name", value: "CloudStay Saigon" });
    expect(JSON.parse(fetchMock.mock.calls[4][1].body)).toEqual({
      hotel_name: "CloudStay Saigon",
    });
  });

  it("maps K13/K14 support tickets and K17 FAQ/CMS HTTP contracts accurately", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            data: {
              id: "t-1",
              ticket_code: "SUP-ABC123",
              category: "COMPLAINT",
              priority: "HIGH",
              booking_code: "CS-101",
              status: "OPEN",
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "t-1",
            ticket_code: "SUP-ABC123",
            status: "IN_PROGRESS",
            assigned_to: "sup-1",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            data: {
              message: { id: "m-1", sender_role: "SUPPORT", body: "Đã tiếp nhận" },
              ticket: { id: "t-1", status: "IN_PROGRESS", messages: [] },
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: { id: "t-1", status: "RESOLVED", resolution_note: "Hoàn tất" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: [
            { id: "faq-1", category: "BOOKING", question: "Q1?", answer: "A1", is_published: true, sort_order: 1 },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: { id: "faq-1", is_published: false },
        }),
      );

    vi.stubGlobal("fetch", fetchMock);
    const { support, content } = createApi();

    const created = await support.createTicket({
      category: "complaint",
      bookingCode: "CS-101",
      subject: "Vấn đề phòng",
      description: "Mô tả chi tiết vượt quá mười ký tự.",
    });
    const claimed = await support.claim("t-1");
    const replied = await support.reply("t-1", { body: "Đã tiếp nhận" });
    const resolved = await support.updateStatus("t-1", {
      status: "RESOLVED",
      resolutionNote: "Hoàn tất",
    });
    const publicFaqs = await content.listPublicFaqs({ category: "booking" });
    const hiddenFaq = await content.adminUpdateFaq("faq-1", { isPublished: false });

    expect(created).toMatchObject({
      ticketCode: "SUP-ABC123",
      category: "COMPLAINT",
      priority: "HIGH",
      bookingCode: "CS-101",
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      category: "COMPLAINT",
      booking_code: "CS-101",
      subject: "Vấn đề phòng",
      description: "Mô tả chi tiết vượt quá mười ký tự.",
    });
    expect(claimed.status).toBe("IN_PROGRESS");
    expect(replied.message.senderRole).toBe("support");
    expect(resolved.resolutionNote).toBe("Hoàn tất");
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({
      status: "RESOLVED",
      resolution_note: "Hoàn tất",
    });
    expect(publicFaqs.data[0]).toMatchObject({ id: "faq-1", isPublished: true, sortOrder: 1 });
    expect(hiddenFaq.isPublished).toBe(false);
  });

  it("maps K03 forgot/reset password, K05 avatar upload/remove, and customer ticket close HTTP contracts", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ data: { accepted: true, message: "Nếu email tồn tại..." } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ data: { reset: true, reauthentication_required: true } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "u-1",
            email: "guest@cloudstay.vn",
            full_name: "Guest",
            avatar_url: "https://cdn.example/avatar.png",
            role: "CUSTOMER",
            status: "ACTIVE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "u-1",
            email: "guest@cloudstay.vn",
            full_name: "Guest",
            avatar_url: null,
            role: "CUSTOMER",
            status: "ACTIVE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: { id: "t-1", ticket_code: "SUP-ABC123", status: "CLOSED" },
        }),
      );

    vi.stubGlobal("fetch", fetchMock);
    const { identity, support } = createApi();

    const forgotRes = await identity.forgotPassword({ email: "Guest@CloudStay.vn" });
    const resetRes = await identity.resetPassword({
      token: "valid-reset-token-at-least-twenty-chars",
      newPassword: "NewPassword123!",
    });
    const fakePng = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "av.png", {
      type: "image/png",
    });
    const uploadedUser = await identity.uploadAvatar(fakePng);
    const removedUser = await identity.removeAvatar();
    const closedTicket = await support.closeTicket("t-1", { note: "Xong rồi" });

    expect(forgotRes.accepted).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "guest@cloudstay.vn" });
    expect(resetRes).toEqual({ reset: true, reauthenticationRequired: true });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      token: "valid-reset-token-at-least-twenty-chars",
      new_password: "NewPassword123!",
    });
    expect(fetchMock.mock.calls[2][1].body).toBeInstanceOf(FormData);
    expect(uploadedUser.avatarUrl).toBe("https://cdn.example/avatar.png");
    expect(fetchMock.mock.calls[3][1].method).toBe("DELETE");
    expect(removedUser.avatarUrl).toBeNull();
    expect(closedTicket.status).toBe("CLOSED");
  });
});
