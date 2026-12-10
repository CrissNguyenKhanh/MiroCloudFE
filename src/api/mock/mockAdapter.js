import { validateAvatarFile } from "../../features/platform/auth/passwordUtils";
import { DEMO_ACCOUNTS } from "../../data/mockData";
import {
  ACCOUNT_ROLES,
  normalizeRole,
  STAFF_ROLES,
} from "../../shared/auth/rbac";
import {
  addDays,
  calculateNights,
  canCustomerCancel,
  rangesOverlap,
  todayISO,
  validateStay,
} from "../../utils/date";
import { isReviewableBooking, REVIEW_LIMITS } from "../../utils/review";
import { changeAppLanguage, LANGUAGE_STORAGE_KEY } from "../../i18n";
import { ApiError } from "../errors";
import { clearApiSession, getApiSession, setApiSession } from "../session";
import { readMockState, resetMockState, updateMockState } from "./store";

const registeredCredentials = new Map();
const mockPasswordOverrides = new Map();
const mockResetTokens = new Map();
const ACTIVE_BOOKING_STATUSES = new Set(["pending", "confirmed"]);
const MOCK_MEDIA_TYPES = new Map([
  ["image/jpeg", "image"],
  ["image/png", "image"],
  ["image/webp", "image"],
  ["video/mp4", "video"],
  ["video/webm", "video"],
]);
const MOCK_MEDIA_LIMITS = {
  image: 5 * 1024 * 1024,
  video: 30 * 1024 * 1024,
  count: 20,
};

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function createId(prefix) {
  const suffix = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${suffix}`;
}

function normalizeEmail(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function normalizeText(value) {
  return String(value ?? "").trim();
}

function apiError(message, status, code, details) {
  return new ApiError(message, { status, code, details });
}

function requireUser() {
  const user = getApiSession().user;
  if (!user) {
    throw apiError("Vui lòng đăng nhập để tiếp tục.", 401, "AUTH_REQUIRED");
  }
  return user;
}

function requireAdmin() {
  const user = requireUser();
  if (user.role !== "admin") {
    throw apiError(
      "Bạn không có quyền thực hiện thao tác này.",
      403,
      "ADMIN_REQUIRED",
    );
  }
  return user;
}

function requireRoomManager() {
  const user = requireUser();
  if (user.role !== "admin" && user.role !== "manager") {
    throw apiError("Bạn không có quyền quản lý phòng.", 403, "FORBIDDEN");
  }
  return user;
}

function findRoom(state, roomId) {
  const room = state.rooms.find(({ id }) => id === roomId);
  if (!room) throw apiError("Không tìm thấy phòng.", 404, "ROOM_NOT_FOUND");
  return room;
}

function findBooking(state, bookingId) {
  const booking = state.bookings.find(({ id }) => id === bookingId);
  if (!booking)
    throw apiError("Không tìm thấy đơn đặt phòng.", 404, "BOOKING_NOT_FOUND");
  return booking;
}

function ensureBookingAccess(booking, user) {
  if (user.role !== "admin" && booking.userId !== user.id) {
    throw apiError(
      "Bạn không có quyền xem đơn đặt phòng này.",
      403,
      "BOOKING_FORBIDDEN",
    );
  }
}

function compareNewest(first, second) {
  return String(second.createdAt ?? "").localeCompare(
    String(first.createdAt ?? ""),
  );
}

function collection(data, meta = null) {
  return { data: clone(data), meta: clone(meta) };
}

function paginated(data, filters = {}, defaultLimit = 10) {
  const requestedPage = Number(filters.page);
  const requestedLimit = Number(filters.limit);
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? requestedLimit
      : defaultLimit;
  const start = (page - 1) * limit;
  return collection(data.slice(start, start + limit), {
    page,
    limit,
    total: data.length,
  });
}

function latestPayment(state, bookingId) {
  return (state.payments ?? [])
    .filter((payment) => payment.bookingId === bookingId)
    .sort(compareNewest)[0] ?? null;
}

function paymentStatusFor(state, bookingId) {
  return latestPayment(state, bookingId)?.status ?? "unpaid";
}

function canCancelBooking(state, booking, { asAdmin = false } = {}) {
  return (
    ACTIVE_BOOKING_STATUSES.has(booking.status) &&
    paymentStatusFor(state, booking.id) !== "succeeded" &&
    (asAdmin || canCustomerCancel(booking))
  );
}

function canRescheduleBooking(state, booking) {
  const stay = state.stays?.find((item) => item.bookingId === booking.id && item.status === 'CHECKED_IN');
  const currentlyStaying = Boolean(stay) || (booking.status === 'confirmed'
    && booking.checkInDate <= todayISO() && booking.checkOutDate > todayISO());
  return booking.status === 'confirmed' && !currentlyStaying && canCustomerCancel(booking);
}

// Mirrors backend ReviewService.reviewState: attached to booking detail only.
function reviewStateFor(state, booking) {
  const review = state.reviews.find(
    ({ bookingId }) => bookingId === booking.id,
  );
  return {
    canReview: !review && isReviewableBooking(booking),
    reviewId: review?.id ?? null,
  };
}

function presentBooking(
  state,
  booking,
  {
    includeUser = false,
    allowAdminCancellation = false,
    includeReviewState = false,
  } = {},
) {
  const room = state.rooms.find(({ id }) => id === booking.roomId) ?? null;
  const user = includeUser
    ? (state.users.find(({ id }) => id === booking.userId) ?? null)
    : undefined;

  return clone({
    ...booking,
    room,
    stayStatus: state.stays?.find((stay) => stay.bookingId === booking.id && stay.status === 'CHECKED_IN')?.status ??
      (booking.status === 'confirmed' && booking.checkInDate <= todayISO() && booking.checkOutDate > todayISO() ? 'CHECKED_IN' : 'NOT_CHECKED_IN'),
    paymentStatus: paymentStatusFor(state, booking.id),
    ...(includeUser ? { user } : {}),
    canCancel: canCancelBooking(state, booking, {
      asAdmin: allowAdminCancellation,
    }),
    ...(includeReviewState ? reviewStateFor(state, booking) : {}),
    canReschedule: canRescheduleBooking(state, booking),
  });
}

function hasBookingConflict(
  state,
  roomId,
  checkInDate,
  checkOutDate,
  ignoredBookingId,
) {
  return state.bookings.some(
    (booking) =>
      booking.id !== ignoredBookingId &&
      booking.roomId === roomId &&
      ACTIVE_BOOKING_STATUSES.has(booking.status) &&
      rangesOverlap(
        checkInDate,
        checkOutDate,
        booking.checkInDate,
        booking.checkOutDate,
      ),
  );
}

function hasMaintenanceConflict(state, roomId, checkInDate, checkOutDate) {
  return (state.maintenanceRequests ?? []).some((request) => request.roomId === roomId &&
    ['OPEN', 'IN_PROGRESS'].includes(request.status) && request.blockStartDate &&
    rangesOverlap(checkInDate, checkOutDate, request.blockStartDate, request.blockEndDate ?? '9999-12-31'))
}

function validateDatePair(filters) {
  const checkIn = filters.checkIn ?? filters.checkInDate;
  const checkOut = filters.checkOut ?? filters.checkOutDate;

  if (!checkIn && !checkOut) return { checkIn: null, checkOut: null };

  const errors = validateStay({
    checkIn,
    checkOut,
    guests: filters.guests ?? 1,
    minDate: filters.minDate ?? todayISO(),
  });
  if (Object.keys(errors).length) {
    throw apiError(
      "Thông tin tìm kiếm chưa hợp lệ.",
      400,
      "VALIDATION_ERROR",
      errors,
    );
  }

  return { checkIn, checkOut };
}

function roomMatchesText(room, query) {
  if (!query) return true;
  const haystack = [
    room.name,
    room.roomNumber,
    room.type,
    room.view,
    ...(room.amenities ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase("vi");
  return haystack.includes(String(query).trim().toLocaleLowerCase("vi"));
}

function readRoomFilters(filters = {}, { admin = false } = {}) {
  const guests =
    filters.guests === undefined || filters.guests === ""
      ? null
      : Number(filters.guests);
  const minPrice =
    filters.minPrice === undefined || filters.minPrice === ""
      ? null
      : Number(filters.minPrice);
  const maxPrice =
    filters.maxPrice === undefined || filters.maxPrice === ""
      ? null
      : Number(filters.maxPrice);

  if (guests !== null && (!Number.isInteger(guests) || guests < 1)) {
    throw apiError(
      "Số khách phải là số nguyên dương.",
      400,
      "VALIDATION_ERROR",
      {
        guests: "Số khách phải là số nguyên dương.",
      },
    );
  }
  if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) {
    throw apiError("Mức giá tối thiểu không hợp lệ.", 400, "VALIDATION_ERROR", {
      minPrice: "Mức giá tối thiểu không hợp lệ.",
    });
  }
  if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
    throw apiError("Mức giá tối đa không hợp lệ.", 400, "VALIDATION_ERROR", {
      maxPrice: "Mức giá tối đa không hợp lệ.",
    });
  }
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    throw apiError("Khoảng giá chưa hợp lệ.", 400, "VALIDATION_ERROR", {
      maxPrice: "Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.",
    });
  }

  const dates = admin
    ? { checkIn: null, checkOut: null }
    : validateDatePair({ ...filters, guests: guests ?? 1 });
  return { guests, minPrice, maxPrice, ...dates };
}

function filterRooms(state, filters = {}, options = {}) {
  const { guests, minPrice, maxPrice, checkIn, checkOut } = readRoomFilters(
    filters,
    options,
  );
  const type = normalizeText(filters.roomType ?? filters.type).toLowerCase();
  const amenities = (
    Array.isArray(filters.amenities)
      ? filters.amenities
      : String(filters.amenities ?? "").split(",")
  )
    .map((item) => normalizeText(item))
    .filter(Boolean);
  const requestedBookable =
    filters.isBookable === undefined || filters.isBookable === ""
      ? null
      : filters.isBookable === true || filters.isBookable === "true";

  return state.rooms.filter((room) => {
    if (!options.admin && !room.isBookable) return false;
    if (
      options.admin &&
      requestedBookable !== null &&
      room.isBookable !== requestedBookable
    )
      return false;
    if (
      filters.featured !== undefined &&
      room.featured !==
        (filters.featured === true || filters.featured === "true")
    )
      return false;
    if (type && room.type.toLowerCase() !== type) return false;
    if (
      amenities.length &&
      !amenities.every((item) => (room.amenities ?? []).includes(item))
    )
      return false;
    if (guests !== null && room.capacity < guests) return false;
    if (minPrice !== null && room.pricePerNight < minPrice) return false;
    if (maxPrice !== null && room.pricePerNight > maxPrice) return false;
    if (!roomMatchesText(room, filters.query ?? filters.search)) return false;
    if (checkIn && (hasBookingConflict(state, room.id, checkIn, checkOut) || hasMaintenanceConflict(state, room.id, checkIn, checkOut)))
      return false;
    return true;
  });
}

function validateRoomPayload(payload, { partial = false } = {}) {
  const errors = {};
  const name = normalizeText(payload.name);
  const roomNumber = normalizeText(payload.roomNumber);
  const type = normalizeText(payload.type).toLowerCase();
  const pricePerNight = Number(payload.pricePerNight);
  const capacity = Number(payload.capacity);

  if (!partial || payload.name !== undefined) {
    if (!name) errors.name = "Vui lòng nhập tên phòng.";
  }
  if (!partial || payload.roomNumber !== undefined) {
    if (!roomNumber) errors.roomNumber = "Vui lòng nhập số phòng.";
  }
  if (!partial || payload.type !== undefined) {
    if (!type) errors.type = "Vui lòng chọn loại phòng.";
  }
  if (!partial || payload.pricePerNight !== undefined) {
    if (!Number.isFinite(pricePerNight) || pricePerNight <= 0) {
      errors.pricePerNight = "Giá mỗi đêm phải lớn hơn 0.";
    }
  }
  if (!partial || payload.capacity !== undefined) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      errors.capacity = "Sức chứa phải là số nguyên dương.";
    }
  }
  if (payload.amenities !== undefined && !Array.isArray(payload.amenities)) {
    errors.amenities = "Danh sách tiện nghi không hợp lệ.";
  }

  if (Object.keys(errors).length) {
    throw apiError(
      "Thông tin phòng chưa hợp lệ.",
      400,
      "VALIDATION_ERROR",
      errors,
    );
  }

  return {
    ...(payload.name !== undefined || !partial ? { name } : {}),
    ...(payload.roomNumber !== undefined || !partial ? { roomNumber } : {}),
    ...(payload.type !== undefined || !partial ? { type } : {}),
    ...(payload.pricePerNight !== undefined || !partial
      ? { pricePerNight }
      : {}),
    ...(payload.capacity !== undefined || !partial ? { capacity } : {}),
  };
}

function makeNotification(userId, { title, message, type }) {
  return {
    id: createId("notification"),
    userId,
    title,
    message,
    type,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

function bookingFingerprint(payload) {
  return JSON.stringify({
    roomId: payload.roomId,
    checkInDate: payload.checkInDate,
    checkOutDate: payload.checkOutDate,
    guests: payload.guests,
  });
}

function normalizeBookingPayload(payload = {}) {
  return {
    roomId: normalizeText(payload.roomId),
    checkInDate: payload.checkInDate ?? payload.checkIn,
    checkOutDate: payload.checkOutDate ?? payload.checkOut,
    guests: Number(payload.guests),
    specialRequests: normalizeText(payload.specialRequests),
  };
}

async function cancelMockBooking(
  bookingId,
  options = {},
  { admin = false } = {},
) {
  const user = admin ? requireAdmin() : requireUser();
  const reason = normalizeText(
    typeof options === "string" ? options : options.reason,
  );
  if (admin && reason.length < 2) {
    throw apiError("Vui lòng nhập lý do hủy.", 400, "VALIDATION_ERROR", {
      reason: "required",
    });
  }
  let cancelledBooking;

  updateMockState((state) => {
    const booking = findBooking(state, bookingId);
    if (!admin && booking.userId !== user.id) {
      throw apiError(
        "Bạn không có quyền hủy đơn đặt phòng này.",
        403,
        "BOOKING_FORBIDDEN",
      );
    }
    if (booking.status === "cancelled") {
      cancelledBooking = booking;
      return state;
    }
    if (!ACTIVE_BOOKING_STATUSES.has(booking.status)) {
      throw apiError(
        "Đơn này không còn có thể hủy.",
        409,
        "BOOKING_NOT_CANCELLABLE",
      );
    }
    if (paymentStatusFor(state, booking.id) === "succeeded") {
      throw apiError(
        "Đặt phòng đã thanh toán, cần hoàn tiền trước khi hủy",
        409,
        "PAID_BOOKING_CANNOT_CANCEL",
      );
    }
    if (!admin && !canCustomerCancel(booking)) {
      throw apiError(
        "Đã quá thời hạn hủy đơn này.",
        409,
        "CANCELLATION_WINDOW_PASSED",
      );
    }

    booking.status = "cancelled";
    booking.cancelledAt = new Date().toISOString();
    booking.cancelledBy = user.id;
    booking.cancellationReason = reason || null;
    cancelledBooking = booking;

    const room = state.rooms.find(({ id }) => id === booking.roomId);
    state.notifications.push(
      makeNotification(booking.userId, {
        title: "Đã hủy đặt phòng",
        message: `Đơn ${booking.code}${room ? ` cho phòng ${room.name}` : ""} đã được hủy.`,
        type: "booking_cancelled",
      }),
    );
    return state;
  });

  return presentBooking(readMockState(), cancelledBooking, {
    includeUser: admin,
    allowAdminCancellation: admin,
  });
}

async function rescheduleMockBooking(bookingId, { checkInDate, checkOutDate } = {}) {
  const user = requireUser();
  let updatedBooking;
  updateMockState((state) => {
    const booking = findBooking(state, bookingId);
    if (booking.userId !== user.id) {
      throw apiError('Không tìm thấy lịch đặt.', 404, 'BOOKING_NOT_FOUND');
    }
    if (booking.status !== 'confirmed') {
      throw apiError('Đơn đặt phòng không thể đổi lịch ở trạng thái hiện tại.', 409, 'BOOKING_NOT_RESCHEDULABLE');
    }
    if (state.stays?.some((stay) => stay.bookingId === bookingId && ['CHECKED_IN', 'CHECKED_OUT'].includes(stay.status))) {
      throw apiError('Không thể đổi lịch khi kỳ lưu trú đã bắt đầu hoặc kết thúc.', 409, 'STAY_ALREADY_ACTIVE');
    }
    if (booking.checkInDate === checkInDate && booking.checkOutDate === checkOutDate) {
      updatedBooking = booking;
      return state;
    }
    if (!canCustomerCancel(booking)) {
      throw apiError('Đã quá hạn đổi lịch: cần đổi trước 14:00 ngày trước khi nhận phòng.', 409, 'RESCHEDULE_WINDOW_PASSED');
    }
    const room = state.rooms.find((item) => item.id === booking.roomId && item.isBookable);
    if (!room) throw apiError('Không tìm thấy phòng đang hoạt động.', 404, 'ROOM_NOT_FOUND');
    const errors = validateStay({ checkIn: checkInDate, checkOut: checkOutDate, guests: booking.guests, maxGuests: room.capacity });
    if (Object.keys(errors).length) throw apiError('Thông tin ngày đổi lịch chưa hợp lệ.', 400, 'VALIDATION_ERROR', errors);
    const paymentStatus = paymentStatusFor(state, bookingId);
    if (paymentStatus === 'pending') throw apiError('Thanh toán đang được xử lý, vui lòng thử lại sau.', 409, 'PAYMENT_IN_PROGRESS');
    const nights = calculateNights(checkInDate, checkOutDate);
    if (paymentStatus === 'succeeded' && nights !== Number(booking.nights)) {
      throw apiError('Số đêm mới làm thay đổi tổng tiền; cần điều chỉnh thanh toán trước khi đổi lịch.', 409, 'RESCHEDULE_REQUIRES_PAYMENT_ADJUSTMENT');
    }
    if (hasBookingConflict(state, booking.roomId, checkInDate, checkOutDate, bookingId)
      || hasMaintenanceConflict(state, booking.roomId, checkInDate, checkOutDate)) {
      throw apiError('Phòng đã được đặt trong khoảng thời gian này.', 409, 'ROOM_UNAVAILABLE');
    }
    Object.assign(booking, {
      checkInDate,
      checkOutDate,
      nights,
      totalPrice: nights * Number(booking.nightlyRate),
      updatedAt: new Date().toISOString(),
    });
    updatedBooking = booking;
    return state;
  });
  return presentBooking(readMockState(), updatedBooking, { includeReviewState: true });
}

function validateReviewPayload(payload = {}, { partial = false } = {}) {
  const errors = {};
  const values = {};

  if (!partial || payload.rating !== undefined) {
    const rating = Number(payload.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      errors.rating = "Điểm đánh giá phải từ 1 đến 5 sao.";
    } else {
      values.rating = rating;
    }
  }
  if (!partial || payload.title !== undefined) {
    const title = normalizeText(payload.title);
    if (title.length > REVIEW_LIMITS.title)
      errors.title = `Tiêu đề tối đa ${REVIEW_LIMITS.title} ký tự.`;
    else values.title = title;
  }
  if (!partial || payload.comment !== undefined) {
    const comment = normalizeText(payload.comment);
    if (comment.length > REVIEW_LIMITS.comment)
      errors.comment = `Nội dung tối đa ${REVIEW_LIMITS.comment} ký tự.`;
    else values.comment = comment;
  }
  const rawName = payload.displayName ?? payload.reviewerName;
  if (!partial || rawName !== undefined) {
    const name = normalizeText(rawName ?? "Khách lưu trú");
    if (!name || name.length > REVIEW_LIMITS.displayName) {
      errors.displayName = `Tên hiển thị phải từ 1 đến ${REVIEW_LIMITS.displayName} ký tự.`;
    } else {
      values.reviewerName = name;
    }
  }
  if (partial && !Object.keys(errors).length && !Object.keys(values).length) {
    errors.payload = "Cần ít nhất một trường cập nhật.";
  }

  if (Object.keys(errors).length) {
    throw apiError(
      "Dữ liệu đầu vào không hợp lệ",
      400,
      "VALIDATION_ERROR",
      errors,
    );
  }
  return values;
}

function presentReview(state, review, { admin = false } = {}) {
  const room = state.rooms.find(({ id }) => id === review.roomId);
  const { userId, bookingCode: code, ...publicFields } = review;
  return clone({
    ...publicFields,
    roomName: room?.name ?? "",
    ...(admin ? { userId, bookingCode: code } : {}),
  });
}

function summarizeReviews(reviews) {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.forEach(({ rating }) => {
    distribution[rating] += 1;
  });
  const total = reviews.reduce((sum, { rating }) => sum + rating, 0);
  return {
    averageRating: reviews.length
      ? Math.round((total / reviews.length) * 10) / 10
      : 0,
    reviewCount: reviews.length,
    distribution,
  };
}

function findOwnReview(state, reviewId, user) {
  const review = state.reviews.find(({ id }) => id === reviewId);
  if (!review || review.userId !== user.id) {
    throw apiError("Không tìm thấy đánh giá", 404, "REVIEW_NOT_FOUND");
  }
  return review;
}

function bookingCode() {
  const random = Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()
    .padEnd(6, "0");
  return `CS-${random}`;
}

function sanitizeUser(user) {
  if (!user) return null;
  return clone({
    ...user,
    role: normalizeRole(user.role) ?? "customer",
    status: String(user.status ?? "active").toLowerCase(),
    phone: user.phone ?? null,
    avatarUrl: user.avatarUrl ?? null,
    preferredLanguage: user.preferredLanguage ?? "vi",
  });
}

function appendMockAudit(state, { actor, action, targetType, targetId, metadata = {} }) {
  state.auditLogs ??= [];
  state.auditLogs.unshift({
    id: createId("audit"),
    actorId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    actorName: actor?.fullName ?? null,
    actorRole: actor?.role ?? null,
    action,
    targetType,
    targetId: targetId ? String(targetId) : null,
    requestId: `mock-req-${Date.now().toString(36)}`,
    metadata: clone(metadata),
    createdAt: new Date().toISOString(),
  });
}

function presentMockTicket(state, ticket, { includeDetails = false, actorId = null } = {}) {
  const customer = state.users.find((u) => u.id === ticket.customerId);
  const assignee = ticket.assignedTo
    ? state.users.find((u) => u.id === ticket.assignedTo)
    : null;
  const messages = Array.isArray(ticket.messages) ? ticket.messages : [];
  const history = Array.isArray(ticket.history) ? ticket.history : [];
  const lastReadAt =
    actorId && ticket.reads && ticket.reads[actorId]
      ? ticket.reads[actorId]
      : null;
  const unreadCount = actorId
    ? messages.filter(
        (m) =>
          m.senderId !== actorId &&
          (!lastReadAt || String(m.createdAt) > String(lastReadAt)),
      ).length
    : Number(ticket.unreadCount ?? 0);
  const lastMsg = messages.length ? messages[messages.length - 1] : null;
  const base = {
    ...ticket,
    channel: ticket.channel || "TICKET",
    customerName: customer?.fullName ?? null,
    customerEmail: customer?.email ?? null,
    assignedToName: assignee?.fullName ?? null,
    assignedToEmail: assignee?.email ?? null,
    unreadCount,
    lastMessageAt: lastMsg?.createdAt ?? ticket.lastMessageAt ?? ticket.updatedAt ?? null,
    lastMessagePreview: lastMsg?.body ? String(lastMsg.body).slice(0, 140) : null,
    messageCount: messages.length,
  };
  if (!includeDetails) {
    const { messages: _m, history: _h, reads: _r, ...summary } = base;
    return clone(summary);
  }
  const { reads: _r, ...detail } = base;
  return clone({ ...detail, messages, history });
}

function filterMockTickets(state, filters = {}) {
  const channel = filters.channel && filters.channel !== "all" ? String(filters.channel).toUpperCase() : null;
  const unreadOnly = Boolean(filters.unreadOnly ?? filters.unread_only);
  const status = filters.status && filters.status !== "all" ? String(filters.status).toUpperCase() : null;
  const category = filters.category && filters.category !== "all" ? String(filters.category).toUpperCase() : null;
  const priority = filters.priority && filters.priority !== "all" ? String(filters.priority).toUpperCase() : null;
  const assigned = filters.assigned && filters.assigned !== "all" ? String(filters.assigned) : null;
  const q = normalizeText(filters.q ?? filters.search ?? filters.query).toLowerCase();
  const statusRank = { OPEN: 1, IN_PROGRESS: 2, RESOLVED: 3, CLOSED: 4 };
  const readActorId = filters.customerId || filters.actorId || null;

  return (state.supportTickets ?? [])
    .map((ticket) => presentMockTicket(state, ticket, { actorId: readActorId }))
    .filter((ticket) => {
      if (filters.customerId && ticket.customerId !== filters.customerId) return false;
      if (channel && ticket.channel !== channel) return false;
      if (unreadOnly && !(ticket.unreadCount > 0)) return false;
      if (status && ticket.status !== status) return false;
      if (category && ticket.category !== category) return false;
      if (priority && ticket.priority !== priority) return false;
      if (assigned === "mine" && ticket.assignedTo !== filters.actorId) return false;
      if (assigned === "unassigned" && ticket.assignedTo !== null) return false;
      if (assigned && assigned !== "mine" && assigned !== "unassigned" && ticket.assignedTo !== assigned) return false;
      if (
        q &&
        !`${ticket.ticketCode} ${ticket.subject} ${ticket.bookingCode ?? ""} ${ticket.customerName ?? ""} ${ticket.customerEmail ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const rankDiff = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return String(b.lastMessageAt ?? b.updatedAt ?? "").localeCompare(String(a.lastMessageAt ?? a.updatedAt ?? ""));
    });
}

function validatePhoneValue(phone) {
  if (phone === null || phone === undefined || phone === "") return null;
  const trimmed = String(phone).trim();
  if (!/^[0-9+\-\s()]{8,20}$/.test(trimmed)) {
    throw apiError("Số điện thoại không hợp lệ", 400, "VALIDATION_ERROR", {
      phone: "Số điện thoại phải gồm 8–20 ký tự số, khoảng trắng hoặc dấu + - ( ).",
    });
  }
  return trimmed;
}

function validateAvatarUrlValue(url) {
  if (url === null || url === undefined || url === "") return null;
  const trimmed = String(url).trim();
  if (trimmed.length > 500) {
    throw apiError("Avatar URL quá dài", 400, "VALIDATION_ERROR", {
      avatarUrl: "Avatar URL tối đa 500 ký tự.",
    });
  }
  if (/^\/api\/v1\/avatars\/[A-Za-z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
    return trimmed;
  } catch {
    throw apiError("Avatar URL không hợp lệ", 400, "VALIDATION_ERROR", {
      avatarUrl: "Avatar URL phải sử dụng giao thức http hoặc https.",
    });
  }
}

function hasOtherActiveAdmin(users, excludeUserId) {
  return users.some(
    (candidate) =>
      candidate.id !== excludeUserId &&
      normalizeRole(candidate.role) === "admin" &&
      String(candidate.status ?? "active").toLowerCase() === "active",
  );
}

function getMockPasswordForEmail(email) {
  const normalized = normalizeEmail(email);
  if (mockPasswordOverrides.has(normalized)) {
    return mockPasswordOverrides.get(normalized);
  }
  const demo = DEMO_ACCOUNTS.find(
    (account) => normalizeEmail(account.email) === normalized,
  );
  if (demo) return demo.password;
  return registeredCredentials.get(normalized)?.password ?? null;
}

export function createMockApi() {
  return {
    identity: {
      async login(credentials = {}) {
        const email = normalizeEmail(credentials.email);
        const password = String(credentials.password ?? "");
        const state = readMockState();
        const user = state.users.find(
          (candidate) => normalizeEmail(candidate.email) === email,
        );
        const expectedPassword = getMockPasswordForEmail(email);

        if (!user || expectedPassword === null || expectedPassword !== password) {
          throw apiError(
            "Email hoặc mật khẩu không đúng.",
            401,
            "INVALID_CREDENTIALS",
          );
        }

        if (String(user.status ?? "active").toLowerCase() === "locked") {
          throw apiError("Tài khoản đã bị khóa.", 403, "ACCOUNT_LOCKED");
        }

        const sanitized = sanitizeUser(user);
        const session = {
          accessToken: `mock-token-${sanitized.id}-${Date.now()}`,
          user: sanitized,
        };
        setApiSession(session);
        return clone(session);
      },

      async register(payload = {}) {
        const fullName = normalizeText(payload.fullName ?? payload.name);
        const email = normalizeEmail(payload.email);
        const password = String(payload.password ?? "");
        const phone = normalizeText(payload.phone);
        const errors = {};

        if (fullName.length < 2)
          errors.fullName = "Họ tên phải có ít nhất 2 ký tự.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          errors.email = "Email không hợp lệ.";
        if (password.length < 8 || password.length > 72)
          errors.password = "Mật khẩu phải từ 8 đến 72 ký tự.";
        if (Object.keys(errors).length) {
          throw apiError(
            "Thông tin đăng ký chưa hợp lệ.",
            400,
            "VALIDATION_ERROR",
            errors,
          );
        }

        const state = readMockState();
        if (state.users.some((user) => normalizeEmail(user.email) === email)) {
          throw apiError(
            "Email này đã được sử dụng.",
            409,
            "EMAIL_ALREADY_EXISTS",
          );
        }

        const now = new Date().toISOString();
        const user = {
          id: createId("user"),
          fullName,
          email,
          phone: phone || null,
          avatarUrl: null,
          preferredLanguage: "vi",
          role: "customer",
          status: "active",
          createdAt: now,
          updatedAt: now,
        };
        updateMockState((draft) => {
          draft.users.push(user);
          return draft;
        });
        // Credentials stay in memory only; mock localStorage never contains passwords.
        registeredCredentials.set(email, { password, userId: user.id });

        return {
          accessToken: null,
          user: sanitizeUser(user),
          registrationSucceeded: true,
          requiresLogin: true,
        };
      },

      async me() {
        const current = requireUser();
        const fresh = readMockState().users.find(({ id }) => id === current.id);
        return sanitizeUser(fresh ?? current);
      },

      async updateMe(patch = {}) {
        const current = requireUser();
        const updates = {};
        if (patch.fullName !== undefined) {
          const name = normalizeText(patch.fullName);
          if (name.length < 2 || name.length > 100) {
            throw apiError("Họ tên phải từ 2 đến 100 ký tự.", 400, "VALIDATION_ERROR", {
              fullName: "Họ tên phải từ 2 đến 100 ký tự.",
            });
          }
          updates.fullName = name;
        }
        if (patch.phone !== undefined) {
          updates.phone = validatePhoneValue(patch.phone);
        }
        if (patch.avatarUrl !== undefined) {
          updates.avatarUrl = validateAvatarUrlValue(patch.avatarUrl);
        }
        if (patch.preferredLanguage !== undefined) {
          if (!["vi", "en"].includes(patch.preferredLanguage)) {
            throw apiError("Ngôn ngữ không hợp lệ.", 400, "VALIDATION_ERROR");
          }
          updates.preferredLanguage = patch.preferredLanguage;
        }
        if (Object.keys(updates).length === 0) {
          throw apiError("Cần cung cấp ít nhất một trường để cập nhật.", 400, "VALIDATION_ERROR");
        }

        let updated;
        updateMockState((state) => {
          const target = state.users.find(({ id }) => id === current.id);
          if (!target) {
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          }
          Object.assign(target, updates, { updatedAt: new Date().toISOString() });
          updated = sanitizeUser(target);
          return state;
        });
        setApiSession({ accessToken: getApiSession().accessToken, user: updated });
        return clone(updated);
      },

      async changePassword(payload = {}) {
        const current = requireUser();
        const currentPassword = String(payload.currentPassword ?? "");
        const newPassword = String(payload.newPassword ?? "");
        const expected = getMockPasswordForEmail(current.email);

        if (!currentPassword || expected !== currentPassword) {
          throw apiError("Mật khẩu hiện tại không đúng", 401, "INVALID_CURRENT_PASSWORD");
        }
        if (newPassword.length < 8 || newPassword.length > 72) {
          throw apiError("Mật khẩu mới phải từ 8 đến 72 ký tự.", 400, "VALIDATION_ERROR", {
            newPassword: "Mật khẩu mới phải từ 8 đến 72 ký tự.",
          });
        }
        if (newPassword === currentPassword) {
          throw apiError("Mật khẩu mới phải khác mật khẩu hiện tại", 400, "VALIDATION_ERROR", {
            newPassword: "Mật khẩu mới phải khác mật khẩu hiện tại",
          });
        }

        mockPasswordOverrides.set(normalizeEmail(current.email), newPassword);
        updateMockState((state) => {
          const target = state.users.find(({ id }) => id === current.id);
          if (target) target.updatedAt = new Date().toISOString();
          appendMockAudit(state, {
            actor: current,
            action: "USER_PASSWORD_CHANGED",
            targetType: "user",
            targetId: current.id,
            metadata: { sessionVersion: 2 },
          });
          return state;
        });

        return {
          updated: true,
          reauthenticationRequired: true,
        };
      },

      async forgotPassword(payload = {}) {
        const email = normalizeEmail(typeof payload === "string" ? payload : payload.email);
        if (!/^\S+@\S+\.\S+$/.test(email)) {
          throw apiError("Vui lòng nhập email hợp lệ.", 400, "VALIDATION_ERROR", {
            email: "Vui lòng nhập email hợp lệ.",
          });
        }
        const state = readMockState();
        const user = state.users.find((u) => normalizeEmail(u.email) === email);
        if (user && String(user.status ?? "active").toLowerCase() !== "locked") {
          for (const [key, entry] of mockResetTokens.entries()) {
            if (entry.userId === user.id) mockResetTokens.delete(key);
          }
          mockResetTokens.set(createId("mock-reset"), {
            userId: user.id,
            email,
            expiresAt: Date.now() + 15 * 60 * 1000,
          });
        }
        return {
          accepted: true,
          message:
            "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi.",
        };
      },

      async resetPassword(payload = {}) {
        const token = normalizeText(payload.token);
        const newPassword = String(payload.newPassword ?? payload.new_password ?? "");
        if (token.length < 20) {
          throw apiError(
            "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
            400,
            "INVALID_RESET_TOKEN",
          );
        }
        if (newPassword.length < 8 || newPassword.length > 72) {
          throw apiError("Mật khẩu mới phải từ 8 đến 72 ký tự.", 400, "VALIDATION_ERROR", {
            newPassword: "Mật khẩu mới phải từ 8 đến 72 ký tự.",
          });
        }

        const record = mockResetTokens.get(token);
        if (!record || record.expiresAt <= Date.now()) {
          throw apiError(
            "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
            400,
            "INVALID_RESET_TOKEN",
          );
        }

        mockResetTokens.delete(token);
        mockPasswordOverrides.set(record.email, newPassword);
        updateMockState((state) => {
          const target = state.users.find((u) => u.id === record.userId);
          if (target) target.updatedAt = new Date().toISOString();
          return state;
        });

        return {
          reset: true,
          reauthenticationRequired: true,
        };
      },

      async getGoogleStatus() {
        return {
          enabled: false,
          mode: null,
          clientId: null,
        };
      },

      async getGoogleAuthUrl() {
        throw apiError(
          "Đăng nhập Google chưa được cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.",
          503,
          "GOOGLE_OAUTH_NOT_CONFIGURED",
        );
      },

      async completeGoogleCallback() {
        throw apiError(
          "Đăng nhập Google chưa được cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.",
          503,
          "GOOGLE_OAUTH_NOT_CONFIGURED",
        );
      },

      async loginWithGoogleCredential() {
        throw apiError(
          "Đăng nhập Google chưa được cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.",
          503,
          "GOOGLE_OAUTH_NOT_CONFIGURED",
        );
      },

      async uploadAvatar(file) {
        const current = requireUser();
        const validationMessage = await validateAvatarFile(file);
        if (validationMessage) {
          throw apiError(validationMessage, 415, "UNSUPPORTED_MEDIA_TYPE");
        }
        const avatarUrl =
          typeof URL?.createObjectURL === "function"
            ? URL.createObjectURL(file)
            : `https://example.com/mock-avatars/${current.id}.png`;

        let updated;
        updateMockState((state) => {
          const target = state.users.find(({ id }) => id === current.id);
          if (!target) {
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          }
          target.avatarUrl = avatarUrl;
          target.updatedAt = new Date().toISOString();
          appendMockAudit(state, {
            actor: current,
            action: "USER_AVATAR_UPDATED",
            targetType: "user",
            targetId: current.id,
            metadata: { hasAvatar: true },
          });
          updated = sanitizeUser(target);
          return state;
        });
        setApiSession({ accessToken: getApiSession().accessToken, user: updated });
        return clone(updated);
      },

      async removeAvatar() {
        const current = requireUser();
        let updated;
        updateMockState((state) => {
          const target = state.users.find(({ id }) => id === current.id);
          if (!target) {
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          }
          target.avatarUrl = null;
          target.updatedAt = new Date().toISOString();
          appendMockAudit(state, {
            actor: current,
            action: "USER_AVATAR_REMOVED",
            targetType: "user",
            targetId: current.id,
            metadata: { hasAvatar: false },
          });
          updated = sanitizeUser(target);
          return state;
        });
        setApiSession({ accessToken: getApiSession().accessToken, user: updated });
        return clone(updated);
      },

      async adminListUsers(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const q = normalizeText(filters.q ?? filters.search ?? filters.query).toLowerCase();
        const roleFilter = filters.role && filters.role !== "all" ? normalizeRole(filters.role) : null;
        const statusFilter =
          filters.status && filters.status !== "all"
            ? normalizeText(filters.status).toLowerCase()
            : null;
        const sort = filters.sort || "created_at_desc";

        const filtered = state.users
          .map(sanitizeUser)
          .filter((user) => {
            if (q && !`${user.fullName} ${user.email}`.toLowerCase().includes(q)) {
              return false;
            }
            if (roleFilter && user.role !== roleFilter) return false;
            if (statusFilter && user.status !== statusFilter) return false;
            return true;
          })
          .sort((a, b) => {
            if (sort === "created_at_asc") {
              return String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""));
            }
            if (sort === "full_name_asc") {
              return String(a.fullName ?? "").localeCompare(String(b.fullName ?? ""), "vi");
            }
            if (sort === "email_asc") {
              return String(a.email ?? "").localeCompare(String(b.email ?? ""));
            }
            return String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
          });

        return paginated(filtered, filters, 20);
      },

      async adminGetUser(userId) {
        requireAdmin();
        const user = readMockState().users.find(({ id }) => id === userId);
        if (!user) throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
        return sanitizeUser(user);
      },

      async updateUserStatus(userId, requestedStatus) {
        const actor = requireAdmin();
        const normalized = normalizeText(
          typeof requestedStatus === "object"
            ? requestedStatus.status
            : requestedStatus,
        ).toLowerCase();
        if (!["active", "locked"].includes(normalized)) {
          throw apiError(
            "Trạng thái tài khoản không hợp lệ.",
            400,
            "VALIDATION_ERROR",
          );
        }
        let updated;
        updateMockState((state) => {
          const user = state.users.find(({ id }) => id === userId);
          if (!user)
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          if (actor.id === userId && normalized === "locked") {
            throw apiError(
              "Không thể tự khóa tài khoản đang sử dụng",
              409,
              "SELF_LOCK_FORBIDDEN",
            );
          }
          if (
            normalizeRole(user.role) === "admin" &&
            String(user.status ?? "active").toLowerCase() === "active" &&
            normalized === "locked" &&
            !hasOtherActiveAdmin(state.users, userId)
          ) {
            throw apiError(
              "Không thể khóa hoặc hạ quyền quản trị viên hoạt động cuối cùng",
              409,
              "LAST_ADMIN_PROTECTED",
            );
          }
          const prevStatus = String(user.status ?? "active").toUpperCase();
          user.status = normalized;
          user.updatedAt = new Date().toISOString();
          if (prevStatus !== normalized.toUpperCase()) {
            appendMockAudit(state, {
              actor,
              action: normalized === "locked" ? "USER_LOCKED" : "USER_UNLOCKED",
              targetType: "user",
              targetId: userId,
              metadata: {
                previousStatus: prevStatus,
                newStatus: normalized.toUpperCase(),
              },
            });
          }
          updated = sanitizeUser(user);
          return state;
        });
        return clone(updated);
      },

      async updateUserRole(userId, requestedRole) {
        const actor = requireAdmin();
        const normalized = normalizeRole(
          typeof requestedRole === "object" ? requestedRole.role : requestedRole,
        );
        if (!normalized || !ACCOUNT_ROLES.includes(normalized)) {
          throw apiError("Vai trò không hợp lệ.", 400, "VALIDATION_ERROR");
        }
        let updated;
        updateMockState((state) => {
          const user = state.users.find(({ id }) => id === userId);
          if (!user)
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          const prevRole = normalizeRole(user.role) ?? "customer";
          if (actor.id === userId && normalized !== "admin") {
            throw apiError(
              "Không thể tự thay đổi vai trò quản trị của chính mình",
              409,
              "SELF_ROLE_CHANGE_FORBIDDEN",
            );
          }
          if (
            prevRole === "admin" &&
            String(user.status ?? "active").toLowerCase() === "active" &&
            normalized !== "admin" &&
            !hasOtherActiveAdmin(state.users, userId)
          ) {
            throw apiError(
              "Không thể khóa hoặc hạ quyền quản trị viên hoạt động cuối cùng",
              409,
              "LAST_ADMIN_PROTECTED",
            );
          }
          user.role = normalized;
          user.updatedAt = new Date().toISOString();
          if (prevRole !== normalized) {
            appendMockAudit(state, {
              actor,
              action: "USER_ROLE_CHANGED",
              targetType: "user",
              targetId: userId,
              metadata: {
                previousRole: prevRole.toUpperCase(),
                newRole: normalized.toUpperCase(),
              },
            });
          }
          updated = sanitizeUser(user);
          return state;
        });
        return clone(updated);
      },

      async createStaff(payload = {}) {
        const actor = requireAdmin();
        const email = normalizeEmail(payload.email);
        const password = String(payload.password ?? "");
        const fullName = normalizeText(payload.fullName ?? payload.full_name);
        const role = normalizeRole(payload.role);
        const preferredLanguage = payload.preferredLanguage ?? "vi";
        const errors = {};

        if (fullName.length < 2 || fullName.length > 100) {
          errors.fullName = "Họ tên phải từ 2 đến 100 ký tự.";
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.email = "Email không hợp lệ.";
        }
        if (password.length < 8 || password.length > 72) {
          errors.password = "Mật khẩu ban đầu phải từ 8 đến 72 ký tự.";
        }
        if (!role || !STAFF_ROLES.includes(role)) {
          errors.role = "Vai trò nhân viên không hợp lệ.";
        }
        if (Object.keys(errors).length) {
          throw apiError("Thông tin nhân viên chưa hợp lệ.", 400, "VALIDATION_ERROR", errors);
        }
        const phone = validatePhoneValue(payload.phone);

        let created;
        updateMockState((state) => {
          if (state.users.some((u) => normalizeEmail(u.email) === email)) {
            throw apiError("Email đã được sử dụng", 409, "EMAIL_ALREADY_EXISTS");
          }
          const now = new Date().toISOString();
          const newStaff = {
            id: createId("staff"),
            fullName,
            email,
            phone,
            avatarUrl: null,
            preferredLanguage,
            role,
            status: "active",
            createdAt: now,
            updatedAt: now,
          };
          state.users.push(newStaff);
          appendMockAudit(state, {
            actor,
            action: "STAFF_CREATED",
            targetType: "user",
            targetId: newStaff.id,
            metadata: { role: role.toUpperCase() },
          });
          created = sanitizeUser(newStaff);
          return state;
        });
        registeredCredentials.set(email, { password, userId: created.id });
        return clone(created);
      },

      async updateStaff(userId, patch = {}) {
        const actor = requireAdmin();
        const nextRole =
          patch.role !== undefined ? normalizeRole(patch.role) : undefined;
        if (patch.role !== undefined && (!nextRole || !STAFF_ROLES.includes(nextRole))) {
          throw apiError("Vai trò nhân viên không hợp lệ.", 400, "VALIDATION_ERROR");
        }
        const nextStatus =
          patch.status !== undefined
            ? normalizeText(patch.status).toLowerCase()
            : undefined;
        if (nextStatus !== undefined && !["active", "locked"].includes(nextStatus)) {
          throw apiError("Trạng thái không hợp lệ.", 400, "VALIDATION_ERROR");
        }

        let updated;
        updateMockState((state) => {
          const target = state.users.find(({ id }) => id === userId);
          if (!target) {
            throw apiError("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
          }
          const currentRole = normalizeRole(target.role) ?? "customer";
          if (currentRole === "admin") {
            throw apiError(
              "Không thể chỉnh sửa tài khoản quản trị hệ thống qua API nhân viên",
              409,
              "ADMIN_PROTECTED",
            );
          }
          if (!STAFF_ROLES.includes(currentRole) && !nextRole) {
            throw apiError(
              "Tài khoản này không thuộc nhóm nhân viên",
              409,
              "NOT_STAFF_ACCOUNT",
            );
          }
          if (actor.id === userId && nextStatus === "locked") {
            throw apiError(
              "Không thể tự khóa tài khoản đang sử dụng",
              409,
              "SELF_LOCK_FORBIDDEN",
            );
          }
          if (patch.fullName !== undefined) {
            const name = normalizeText(patch.fullName);
            if (name.length < 2 || name.length > 100) {
              throw apiError("Họ tên phải từ 2 đến 100 ký tự.", 400, "VALIDATION_ERROR");
            }
            target.fullName = name;
          }
          if (patch.phone !== undefined) {
            target.phone = validatePhoneValue(patch.phone);
          }
          if (patch.preferredLanguage !== undefined) {
            target.preferredLanguage = patch.preferredLanguage;
          }
          if (nextRole !== undefined) target.role = nextRole;
          if (nextStatus !== undefined) target.status = nextStatus;
          target.updatedAt = new Date().toISOString();

          appendMockAudit(state, {
            actor,
            action: "STAFF_UPDATED",
            targetType: "user",
            targetId: userId,
            metadata: { changedFields: Object.keys(patch) },
          });
          updated = sanitizeUser(target);
          return state;
        });
        return clone(updated);
      },

      async getDashboard({ days = 30 } = {}) {
        const actor = requireAdmin();
        const state = readMockState();
        const users = state.users.map(sanitizeUser);
        const roleBreakdown = Object.fromEntries(
          ACCOUNT_ROLES.map((role) => [role, 0]),
        );
        users.forEach((user) => {
          if (roleBreakdown[user.role] !== undefined) {
            roleBreakdown[user.role] += 1;
          }
        });

        const cutoffMs = Date.now() - Number(days || 30) * 86_400_000;
        const byDay = new Map();
        users.forEach((user) => {
          if (!user.createdAt) return;
          const time = new Date(user.createdAt).getTime();
          if (Number.isNaN(time) || time < cutoffMs) return;
          const day = user.createdAt.slice(0, 10);
          byDay.set(day, (byDay.get(day) ?? 0) + 1);
        });
        const registrationsByDay = [...byDay.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, count]) => ({ date, count }));

        const unreadCount = (state.notifications ?? []).filter(
          (n) => (n.adminVisible || n.userId === actor.id) && !n.read,
        ).length;

        return clone({
          summary: {
            totalUsers: users.length,
            totalCustomers: roleBreakdown.customer,
            totalStaff:
              roleBreakdown.receptionist +
              roleBreakdown.housekeeping +
              roleBreakdown.support +
              roleBreakdown.manager,
            totalAdmins: roleBreakdown.admin,
            activeUsers: users.filter((u) => u.status === "active").length,
            lockedUsers: users.filter((u) => u.status === "locked").length,
          },
          roleBreakdown,
          registrationsByDay,
          recentUsers: [...users]
            .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
            .slice(0, 5),
          recentAuditLogs: [...(state.auditLogs ?? [])]
            .sort(compareNewest)
            .slice(0, 10),
          notifications: {
            unreadCount,
            available: true,
          },
        });
      },

      async listAuditLogs(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const action = filters.action && filters.action !== "all"
          ? String(filters.action).trim().toUpperCase()
          : null;
        const actorId = normalizeText(filters.actorId);
        const targetType = filters.targetType && filters.targetType !== "all"
          ? normalizeText(filters.targetType)
          : null;
        const targetId = normalizeText(filters.targetId);
        const fromMs = filters.from ? new Date(filters.from).getTime() : null;
        const toMs = filters.to ? new Date(filters.to).getTime() : null;

        const filtered = (state.auditLogs ?? [])
          .filter((log) => {
            if (action && log.action !== action) return false;
            if (actorId && log.actorId !== actorId) return false;
            if (targetType && log.targetType !== targetType) return false;
            if (targetId && log.targetId !== targetId) return false;
            const time = new Date(log.createdAt).getTime();
            if (fromMs && Number.isFinite(fromMs) && time < fromMs) return false;
            if (toMs && Number.isFinite(toMs) && time > toMs) return false;
            return true;
          })
          .sort(compareNewest);

        return paginated(filtered, filters, 20);
      },

      async getPublicSettings() {
        const settings = readMockState().settings ?? [];
        const map = {};
        settings
          .filter((item) => item.isPublic)
          .forEach((item) => {
            const camelKey = item.key.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
            map[camelKey] = clone(item.value);
          });
        return map;
      },

      async listAdminSettings() {
        requireAdmin();
        return collection(readMockState().settings ?? []);
      },

      async updateAdminSettings(updates = {}) {
        const actor = requireAdmin();
        const keys = Object.keys(updates).filter((k) => updates[k] !== undefined);
        if (keys.length === 0) {
          throw apiError("Cần cung cấp ít nhất một cấu hình để cập nhật.", 400, "VALIDATION_ERROR");
        }
        let updatedRows;
        updateMockState((state) => {
          state.settings ??= [];
          const now = new Date().toISOString();
          const snakeMap = {
            systemName: "system_name",
            hotelName: "hotel_name",
            contactHotline: "contact_hotline",
            contactEmail: "contact_email",
            hotelAddress: "hotel_address",
            defaultLanguage: "default_language",
            timezone: "timezone",
            defaultCheckInTime: "default_check_in_time",
            defaultCheckOutTime: "default_check_out_time",
            supportHours: "support_hours",
            publicPolicies: "public_policies",
          };
          const updatedKeys = [];
          for (const [key, value] of Object.entries(updates)) {
            if (value === undefined) continue;
            const dbKey = snakeMap[key] ?? key;
            updatedKeys.push(dbKey);
            const existing = state.settings.find((item) => item.key === dbKey);
            if (existing) {
              existing.value = clone(value);
              existing.updatedBy = actor.id;
              existing.updatedAt = now;
            } else {
              state.settings.push({
                key: dbKey,
                value: clone(value),
                isPublic: true,
                description: "",
                updatedBy: actor.id,
                updatedAt: now,
              });
            }
          }
          appendMockAudit(state, {
            actor,
            action: "SETTING_UPDATED",
            targetType: "system_settings",
            targetId: "global",
            metadata: { updatedKeys },
          });
          updatedRows = state.settings;
          return state;
        });
        return collection(updatedRows);
      },
    },

    amenities: {
      async list() {
        const grouped = new Map()
        for (const room of readMockState().rooms.filter((item) => item.isBookable)) {
          const seen = new Set()
          for (const raw of room.amenities ?? []) {
            const name = String(raw).trim().replace(/\s+/g, ' ')
            const key = name.toLocaleLowerCase('vi')
            if (!name || seen.has(key)) continue
            seen.add(key)
            const item = grouped.get(key) ?? { name, roomCount: 0, spellings: new Map() }
            item.roomCount += 1
            item.spellings.set(name, (item.spellings.get(name) ?? 0) + 1)
            grouped.set(key, item)
          }
        }
        const data = [...grouped.values()].map(({ name, roomCount, spellings }) => ({
          name: [...spellings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? name,
          roomCount,
        })).sort((a, b) => b.roomCount - a.roomCount || a.name.localeCompare(b.name))
        return { data }
      },
    },

    rooms: {
      async list() {
        const rooms = readMockState().rooms.filter((room) => room.isBookable);
        return collection(rooms);
      },

      async amenities() {
        const names = readMockState()
          .rooms.filter((room) => room.isBookable)
          .flatMap((room) => room.amenities ?? []);
        return [...new Set(names)].sort((a, b) => a.localeCompare(b, "vi"));
      },

      async search(filters = {}) {
        const state = readMockState();
        const rooms = filterRooms(state, filters).sort(
          (a, b) => a.pricePerNight - b.pricePerNight,
        );
        const result = paginated(rooms, filters, 12);
        const { checkIn, checkOut } = validateDatePair(filters);
        if (checkIn && checkOut) {
          const nights = calculateNights(checkIn, checkOut);
          Object.assign(result.meta, { checkIn, checkOut, nights });
          // Giống backend thật: phòng trong kết quả kèm số đêm, tổng giá và còn trống.
          result.data = result.data.map((room) => ({
            ...room,
            nights,
            totalPrice: room.pricePerNight * nights,
            available: true,
          }));
        }
        return result;
      },

      async getById(roomId, filters = {}) {
        const state = readMockState();
        const room = clone(findRoom(state, roomId));
        const { checkIn, checkOut } = validateDatePair(filters);
        if (checkIn && checkOut) {
          const nights = calculateNights(checkIn, checkOut);
          room.stay = {
            checkIn,
            checkOut,
            nights,
            totalPrice: room.pricePerNight * nights,
            available: !hasBookingConflict(state, roomId, checkIn, checkOut) && !hasMaintenanceConflict(state, roomId, checkIn, checkOut),
          };
        }
        return room;
      },

      async unavailableDates(roomId, filters = {}) {
        const state = readMockState();
        findRoom(state, roomId);
        const from = filters.from ?? todayISO();
        const to = filters.to ?? addDays(from, 90);
        const bookings = state.bookings.filter(
          (booking) =>
            booking.roomId === roomId &&
            ACTIVE_BOOKING_STATUSES.has(booking.status) &&
            rangesOverlap(from, to, booking.checkInDate, booking.checkOutDate),
        );
        const maintenance = (state.maintenanceRequests ?? []).filter((request) => request.roomId === roomId &&
          ['OPEN', 'IN_PROGRESS'].includes(request.status) && request.blockStartDate &&
          rangesOverlap(from, to, request.blockStartDate, request.blockEndDate ?? '9999-12-31'))
        const unavailableDates = [];
        [...bookings.map((booking) => ({ from: booking.checkInDate, to: booking.checkOutDate })),
          ...maintenance.map((request) => ({ from: request.blockStartDate, to: request.blockEndDate ?? '9999-12-31' }))].forEach((range) => {
          let date = range.from < from ? from : range.from;
          const end = range.to > to ? to : range.to;
          while (date < end) {
            unavailableDates.push(date);
            date = addDays(date, 1);
          }
        });
        return {
          roomId,
          from,
          to,
          bookedRanges: [...bookings.map((booking) => ({
            checkIn: booking.checkInDate,
            checkOut: booking.checkOutDate,
          })), ...maintenance.map((request) => ({ checkIn: request.blockStartDate,
            checkOut: request.blockEndDate ?? null, maintenanceRequestId: request.id }))],
          unavailableDates: [...new Set(unavailableDates)].sort(),
        };
      },

      async alternatives(roomId, filters = {}) {
        const state = readMockState();
        const room = findRoom(state, roomId);
        const { checkIn, checkOut } = validateDatePair(filters);
        const nights = calculateNights(checkIn, checkOut);
        const available = !hasBookingConflict(state, roomId, checkIn, checkOut) && !hasMaintenanceConflict(state, roomId, checkIn, checkOut);
        const otherRooms = available
          ? []
          : filterRooms(state, filters)
              .filter((candidate) => candidate.id !== roomId)
              .slice(0, 5)
              .map((candidate) => ({
                ...candidate,
                nights,
                totalPrice: candidate.pricePerNight * nights,
                available: true,
              }));
        return {
          requested: {
            checkIn,
            checkOut,
            nights,
            totalPrice: room.pricePerNight * nights,
            available,
          },
          sameRoomRanges: [],
          otherRooms,
        };
      },

      async similar(roomId, filters = {}) {
        const state = readMockState()
        const source = findRoom(state, roomId)
        const { checkIn, checkOut } = validateDatePair(filters)
        const limit = Math.min(8, Math.max(1, Number(filters.limit) || 4))
        return state.rooms.filter((room) => room.id !== source.id && room.isBookable &&
          (!checkIn || (!hasBookingConflict(state, room.id, checkIn, checkOut) && !hasMaintenanceConflict(state, room.id, checkIn, checkOut))))
          .sort((left, right) => Number(right.roomType === source.roomType) - Number(left.roomType === source.roomType) ||
            Math.abs(left.pricePerNight - source.pricePerNight) - Math.abs(right.pricePerNight - source.pricePerNight) ||
            Math.abs(left.capacity - source.capacity) - Math.abs(right.capacity - source.capacity) ||
            String(left.roomNumber).localeCompare(String(right.roomNumber)))
          .slice(0, limit).map((room) => clone(room))
      },

      async wishlist() {
        const user = requireUser()
        const state = readMockState()
        const saved = state.roomWishlist ?? []
        return collection(saved
          .filter((entry) => entry.userId === user.id)
          .sort((left, right) => right.savedAt.localeCompare(left.savedAt))
          .map((entry) => state.rooms.find((room) => room.id === entry.roomId && room.isBookable))
          .filter(Boolean))
      },

      async addToWishlist(roomId) {
        const user = requireUser()
        let savedRoom
        updateMockState((state) => {
          const room = findRoom(state, roomId)
          if (!room.isBookable) throw apiError('Phòng hiện không hoạt động.', 404, 'ROOM_NOT_FOUND')
          state.roomWishlist ??= []
          if (!state.roomWishlist.some((entry) => entry.userId === user.id && entry.roomId === roomId)) {
            state.roomWishlist.push({ userId: user.id, roomId, savedAt: new Date().toISOString() })
          }
          savedRoom = clone(room)
          return state
        })
        return savedRoom
      },

      async removeFromWishlist(roomId) {
        const user = requireUser()
        updateMockState((state) => {
          state.roomWishlist = (state.roomWishlist ?? []).filter((entry) => entry.userId !== user.id || entry.roomId !== roomId)
          return state
        })
      },

      async recentlyViewed() {
        const user = requireUser()
        const state = readMockState()
        return collection((state.recentlyViewedRooms ?? [])
          .filter((entry) => entry.userId === user.id)
          .sort((left, right) => right.viewedAt.localeCompare(left.viewedAt))
          .map((entry) => state.rooms.find((room) => room.id === entry.roomId && room.isBookable))
          .filter(Boolean))
      },

      async recordRecentlyViewed(roomId) {
        const user = requireUser()
        updateMockState((state) => {
          const room = findRoom(state, roomId)
          if (!room.isBookable) throw apiError('Phòng hiện không hoạt động.', 404, 'ROOM_NOT_FOUND')
          state.recentlyViewedRooms ??= []
          const viewedAt = new Date().toISOString()
          const existing = state.recentlyViewedRooms.find((entry) => entry.userId === user.id && entry.roomId === roomId)
          if (existing) existing.viewedAt = viewedAt
          else state.recentlyViewedRooms.push({ userId: user.id, roomId, viewedAt })
          const userViews = state.recentlyViewedRooms
            .filter((entry) => entry.userId === user.id)
            .sort((left, right) => right.viewedAt.localeCompare(left.viewedAt))
            .slice(0, 20)
          const retained = new Set(userViews.map((entry) => entry.roomId))
          state.recentlyViewedRooms = state.recentlyViewedRooms.filter((entry) => entry.userId !== user.id || retained.has(entry.roomId))
          return state
        })
      },

      async adminList(filters = {}) {
        requireRoomManager();
        const state = readMockState();
        return collection(
          filterRooms(state, filters, { admin: true }).sort((a, b) =>
            a.roomNumber.localeCompare(b.roomNumber),
          ),
        );
      },

      async create(payload = {}) {
        requireRoomManager();
        const normalized = validateRoomPayload(payload);
        let createdRoom;

        updateMockState((state) => {
          if (
            state.rooms.some(
              (room) => room.roomNumber === normalized.roomNumber,
            )
          ) {
            throw apiError(
              "Số phòng này đã tồn tại.",
              409,
              "ROOM_NUMBER_EXISTS",
            );
          }
          createdRoom = {
            id: createId("room"),
            ...normalized,
            size: Number(payload.size) || 0,
            floor: Number(payload.floor) || 0,
            featured: Boolean(payload.featured),
            isBookable: payload.isBookable !== false,
            amenities: clone(payload.amenities ?? []),
            description: normalizeText(payload.description),
            bed: normalizeText(payload.bed),
            view: normalizeText(payload.view),
            palette: clone(
              payload.palette ?? ["#8aa6b1", "#eee4d2", "#315565"],
            ),
          };
          state.rooms.push(createdRoom);
          return state;
        });

        return clone(createdRoom);
      },

      async update(roomId, payload = {}) {
        requireRoomManager();
        const normalized = validateRoomPayload(payload, { partial: true });
        let updatedRoom;

        updateMockState((state) => {
          const room = findRoom(state, roomId);
          if (
            normalized.roomNumber &&
            state.rooms.some(
              ({ id, roomNumber }) =>
                id !== roomId && roomNumber === normalized.roomNumber,
            )
          ) {
            throw apiError(
              "Số phòng này đã tồn tại.",
              409,
              "ROOM_NUMBER_EXISTS",
            );
          }

          const safeFields = [
            "size",
            "floor",
            "featured",
            "isBookable",
            "amenities",
            "description",
            "bed",
            "view",
            "palette",
          ];
          safeFields.forEach((field) => {
            if (payload[field] !== undefined)
              room[field] = clone(payload[field]);
          });
          Object.assign(room, normalized);
          updatedRoom = room;
          return state;
        });

        return clone(updatedRoom);
      },

      async toggleBookable(roomId, requestedValue) {
        requireRoomManager();
        let updatedRoom;
        const explicitValue =
          typeof requestedValue === "object" && requestedValue !== null
            ? requestedValue.isBookable
            : requestedValue;

        updateMockState((state) => {
          const room = findRoom(state, roomId);
          room.isBookable =
            explicitValue === undefined
              ? !room.isBookable
              : Boolean(explicitValue);
          updatedRoom = room;
          return state;
        });
        return clone(updatedRoom);
      },

      async futureBookings(roomId) {
        requireRoomManager();
        const state = readMockState();
        const today = todayISO();
        return state.bookings
          .filter((booking) => booking.roomId === roomId
            && booking.status === "confirmed"
            && booking.checkOutDate >= today)
          .map((booking) => ({
            id: booking.id,
            bookingCode: booking.bookingCode,
            checkInDate: booking.checkInDate,
            checkOutDate: booking.checkOutDate,
          }));
      },
    },

    media: {
      async listForRoom(roomId) {
        const state = readMockState();
        const room = findRoom(state, roomId);
        if (!room.isBookable)
          throw apiError("Không tìm thấy phòng.", 404, "ROOM_NOT_FOUND");
        return collection(
          (state.media ?? [])
            .filter((item) => item.roomId === roomId)
            .sort((left, right) =>
              Number(right.isCover) - Number(left.isCover) ||
              left.sortOrder - right.sortOrder,
            ),
        );
      },

      async adminList(roomId) {
        requireRoomManager();
        const state = readMockState();
        findRoom(state, roomId);
        return collection(
          (state.media ?? [])
            .filter((item) => item.roomId === roomId)
            .sort((left, right) =>
              Number(right.isCover) - Number(left.isCover) ||
              left.sortOrder - right.sortOrder,
            ),
        );
      },

      async upload(roomId, { file, altText = "" } = {}) {
        requireRoomManager();
        if (!file) throw apiError("Cần chọn tệp ảnh hoặc video.", 400, "FILE_REQUIRED");
        const mediaType = MOCK_MEDIA_TYPES.get(file.type);
        if (!mediaType)
          throw apiError(
            "Chỉ nhận ảnh JPEG, PNG, WebP hoặc video MP4, WebM.",
            415,
            "UNSUPPORTED_MEDIA_TYPE",
          );
        if (file.size > MOCK_MEDIA_LIMITS[mediaType])
          throw apiError("Tệp vượt quá dung lượng cho phép.", 413, "FILE_TOO_LARGE");
        if (String(altText).trim().length > 200)
          throw apiError("Alt text tối đa 200 ký tự.", 400, "VALIDATION_ERROR");

        let created;
        updateMockState((state) => {
          findRoom(state, roomId);
          state.media ??= [];
          const roomMedia = state.media.filter((item) => item.roomId === roomId);
          if (roomMedia.length >= MOCK_MEDIA_LIMITS.count)
            throw apiError("Mỗi phòng tối đa 20 ảnh và video.", 409, "MEDIA_LIMIT_REACHED");
          const id = createId("media");
          const now = new Date().toISOString();
          created = {
            id,
            roomId,
            mediaType,
            url:
              typeof URL?.createObjectURL === "function"
                ? URL.createObjectURL(file)
                : `blob:cloudstay-mock/${id}`,
            thumbnailUrl: null,
            format: file.name?.split(".").pop()?.toLowerCase() ?? null,
            bytes: file.size,
            width: null,
            height: null,
            durationSeconds: null,
            altText: String(altText).trim(),
            sortOrder: Math.max(0, ...roomMedia.map((item) => item.sortOrder)) + 1,
            isCover:
              mediaType === "image" && !roomMedia.some((item) => item.isCover),
            createdAt: now,
            updatedAt: now,
          };
          state.media.push(created);
          return state;
        });
        return clone(created);
      },

      async replaceFile(roomId, mediaId, { file, altText } = {}) {
        requireRoomManager();
        if (!file) throw apiError("Cần chọn tệp ảnh hoặc video.", 400, "FILE_REQUIRED");
        const mediaType = MOCK_MEDIA_TYPES.get(file.type);
        if (!mediaType)
          throw apiError("Định dạng tệp không được hỗ trợ.", 415, "UNSUPPORTED_MEDIA_TYPE");
        if (file.size > MOCK_MEDIA_LIMITS[mediaType])
          throw apiError("Tệp vượt quá dung lượng cho phép.", 413, "FILE_TOO_LARGE");
        let updated;
        updateMockState((state) => {
          findRoom(state, roomId);
          const media = (state.media ?? []).find(
            (item) => item.id === mediaId && item.roomId === roomId,
          );
          if (!media)
            throw apiError("Không tìm thấy ảnh/video.", 404, "MEDIA_NOT_FOUND");
          const wasCover = media.isCover;
          Object.assign(media, {
            mediaType,
            url:
              typeof URL?.createObjectURL === "function"
                ? URL.createObjectURL(file)
                : `blob:cloudstay-mock/${mediaId}`,
            format: file.name?.split(".").pop()?.toLowerCase() ?? null,
            bytes: file.size,
            ...(altText !== undefined ? { altText: String(altText).trim() } : {}),
            isCover: mediaType === "image" ? media.isCover : false,
            updatedAt: new Date().toISOString(),
          });
          if (wasCover && mediaType === "video") {
            const next = state.media.find(
              (item) => item.roomId === roomId && item.id !== mediaId && item.mediaType === "image",
            );
            if (next) next.isCover = true;
          } else if (
            mediaType === "image" &&
            !state.media.some((item) => item.roomId === roomId && item.isCover)
          ) {
            media.isCover = true;
          }
          updated = media;
          return state;
        });
        return { data: clone(updated), storageCleanupPending: false };
      },

      async update(roomId, mediaId, patch = {}) {
        requireRoomManager();
        if (patch.altText !== undefined && String(patch.altText).trim().length > 200)
          throw apiError("Alt text tối đa 200 ký tự.", 400, "VALIDATION_ERROR");
        if (
          patch.sortOrder !== undefined &&
          (!Number.isInteger(Number(patch.sortOrder)) || Number(patch.sortOrder) < 1 || Number(patch.sortOrder) > 10000)
        ) throw apiError("Thứ tự phải từ 1 đến 10000.", 400, "VALIDATION_ERROR");
        let updated;
        updateMockState((state) => {
          findRoom(state, roomId);
          const media = (state.media ?? []).find(
            (item) => item.id === mediaId && item.roomId === roomId,
          );
          if (!media)
            throw apiError("Không tìm thấy ảnh/video.", 404, "MEDIA_NOT_FOUND");
          if (patch.isCover === true && media.mediaType !== "image")
            throw apiError("Chỉ ảnh mới có thể làm ảnh bìa.", 422, "COVER_MUST_BE_IMAGE");
          if (patch.isCover === true) {
            state.media
              .filter((item) => item.roomId === roomId)
              .forEach((item) => { item.isCover = false; });
          }
          const wasCover = media.isCover;
          if (patch.altText !== undefined) media.altText = String(patch.altText).trim();
          if (patch.sortOrder !== undefined) media.sortOrder = Number(patch.sortOrder);
          if (patch.isCover !== undefined) media.isCover = Boolean(patch.isCover);
          if (patch.isCover === false && wasCover) {
            const next = state.media.find(
              (item) =>
                item.roomId === roomId &&
                item.id !== mediaId &&
                item.mediaType === "image",
            );
            if (next) next.isCover = true;
          }
          media.updatedAt = new Date().toISOString();
          updated = media;
          return state;
        });
        return clone(updated);
      },

      async remove(roomId, mediaId) {
        requireRoomManager();
        let removed;
        updateMockState((state) => {
          findRoom(state, roomId);
          const index = (state.media ?? []).findIndex(
            (item) => item.id === mediaId && item.roomId === roomId,
          );
          if (index < 0)
            throw apiError("Không tìm thấy ảnh/video.", 404, "MEDIA_NOT_FOUND");
          [removed] = state.media.splice(index, 1);
          if (removed.isCover) {
            const next = state.media.find(
              (item) => item.roomId === roomId && item.mediaType === "image",
            );
            if (next) next.isCover = true;
          }
          return state;
        });
        return {
          data: { id: removed.id, deleted: true },
          storageCleanupPending: false,
        };
      },
    },

    bookings: {
      async create(payload = {}, options = {}) {
        const user = requireUser();
        const normalized = normalizeBookingPayload(payload);
        const idempotencyKey =
          normalizeText(options.idempotencyKey ?? payload.idempotencyKey) ||
          null;
        let createdBooking;

        updateMockState((state) => {
          if (idempotencyKey) {
            const existing = state.bookings.find(
              (booking) =>
                booking.userId === user.id &&
                booking.idempotencyKey === idempotencyKey,
            );
            if (existing) {
              if (
                bookingFingerprint(existing) !== bookingFingerprint(normalized)
              ) {
                throw apiError(
                  "Khóa chống trùng đã được dùng cho một yêu cầu đặt phòng khác.",
                  409,
                  "IDEMPOTENCY_KEY_REUSED",
                );
              }
              createdBooking = existing;
              return state;
            }
          }

          const room = findRoom(state, normalized.roomId);
          if (!room.isBookable) {
            throw apiError(
              "Phòng này hiện không nhận đặt chỗ.",
              409,
              "ROOM_NOT_BOOKABLE",
            );
          }
          const errors = validateStay({
            checkIn: normalized.checkInDate,
            checkOut: normalized.checkOutDate,
            guests: normalized.guests,
            maxGuests: room.capacity,
          });
          if (Object.keys(errors).length) {
            throw apiError(
              "Thông tin đặt phòng chưa hợp lệ.",
              400,
              "VALIDATION_ERROR",
              errors,
            );
          }
          if (
            (hasBookingConflict(
              state,
              room.id,
              normalized.checkInDate,
              normalized.checkOutDate,
            ) || hasMaintenanceConflict(state, room.id, normalized.checkInDate, normalized.checkOutDate))
          ) {
            throw apiError(
              "Phòng vừa được khách khác đặt trong khoảng thời gian này.",
              409,
              "ROOM_UNAVAILABLE",
            );
          }

          const nights = calculateNights(
            normalized.checkInDate,
            normalized.checkOutDate,
          );
          createdBooking = {
            id: createId("booking"),
            code: bookingCode(),
            userId: user.id,
            roomId: room.id,
            checkInDate: normalized.checkInDate,
            checkOutDate: normalized.checkOutDate,
            guests: normalized.guests,
            nights,
            nightlyRate: room.pricePerNight,
            totalPrice: nights * room.pricePerNight,
            specialRequests: normalized.specialRequests,
            status: "confirmed",
            createdAt: new Date().toISOString(),
            cancellationReason: null,
            idempotencyKey,
          };
          state.bookings.push(createdBooking);
          state.notifications.push(
            makeNotification(user.id, {
              title: "Đặt phòng thành công",
              message: `Đơn ${createdBooking.code} cho phòng ${room.name} đã được xác nhận.`,
              type: "booking_confirmed",
            }),
          );
          return state;
        });

        return presentBooking(readMockState(), createdBooking);
      },

      async mine(filters = {}) {
        const user = requireUser();
        const state = readMockState();
        const status = normalizeText(filters.status).toLowerCase();
        const bookings = state.bookings
          .filter((booking) => booking.userId === user.id)
          .filter((booking) => !status || booking.status === status)
          .sort(compareNewest)
          .map((booking) => presentBooking(state, booking));
        return paginated(bookings, filters, 10);
      },

      async getById(bookingId) {
        const user = requireUser();
        const state = readMockState();
        const booking = findBooking(state, bookingId);
        ensureBookingAccess(booking, user);
        return presentBooking(state, booking, {
          includeUser: user.role === "admin",
          allowAdminCancellation: user.role === "admin",
          includeReviewState: true,
        });
      },

      reschedule(bookingId, dates) {
        return rescheduleMockBooking(bookingId, dates);
      },

      async createStayRequest(bookingId, payload = {}) {
        const user = requireUser()
        let created
        updateMockState((state) => {
          const booking = findBooking(state, bookingId)
          ensureBookingAccess(booking, user)
          const hasActiveStay = state.stays?.some((stay) => stay.bookingId === bookingId && stay.status === 'CHECKED_IN') ||
            (booking.status === 'confirmed' && booking.checkInDate <= todayISO() && booking.checkOutDate > todayISO())
          if (!hasActiveStay) throw apiError('Yêu cầu chỉ gửi được trong kỳ lưu trú đang hoạt động.', 409, 'STAY_NOT_CHECKED_IN')
          state.stayRequests ??= []
          state.operationLogs ??= []
          created = { id: createId('stay-request'), stayId: state.stays?.find((stay) => stay.bookingId === bookingId)?.id ?? `mock-stay-${bookingId}`,
            bookingId, roomId: booking.roomId, userId: user.id, category: payload.category, title: normalizeText(payload.title),
            notes: payload.notes ?? '', status: 'PENDING', handledBy: null, handledAt: null, createdAt: new Date().toISOString() }
          state.stayRequests.push(created)
          state.operationLogs.push({ id: createId('log'), actorId: user.id, actorRole: user.role, action: 'STAY_REQUEST_CREATED',
            entityType: 'STAY_REQUEST', entityId: created.id, roomId: booking.roomId, summary: 'Guest stay request created',
            metadata: { category: created.category }, createdAt: created.createdAt })
          return state
        })
        return clone(created)
      },

      async getStayRequests(bookingId) {
        const user = requireUser()
        const state = readMockState()
        const booking = findBooking(state, bookingId)
        ensureBookingAccess(booking, user)
        return clone((state.stayRequests ?? []).filter((request) => request.bookingId === bookingId && request.userId === user.id))
      },

      async adminList(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const status = normalizeText(filters.status).toLowerCase();
        const query = normalizeText(
          filters.query ?? filters.search,
        ).toLowerCase();
        const bookings = state.bookings
          .filter((booking) => !status || booking.status === status)
          .filter(
            (booking) => !filters.roomId || booking.roomId === filters.roomId,
          )
          .filter(
            (booking) => !filters.userId || booking.userId === filters.userId,
          )
          .filter((booking) => {
            if (!query) return true;
            const room = state.rooms.find(({ id }) => id === booking.roomId);
            const user = state.users.find(({ id }) => id === booking.userId);
            return [
              booking.code,
              room?.name,
              room?.roomNumber,
              user?.fullName,
              user?.email,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query);
          })
          .sort(compareNewest)
          .map((booking) =>
            presentBooking(state, booking, {
              includeUser: true,
              allowAdminCancellation: true,
            }),
          );
        return paginated(bookings, filters, 20);
      },

      cancelMine(bookingId, options = {}) {
        return cancelMockBooking(bookingId, options);
      },

      cancelAdmin(bookingId, options = {}) {
        return cancelMockBooking(bookingId, options, { admin: true });
      },

      cancel(bookingId, options = {}) {
        return options?.asAdmin || options?.admin
          ? cancelMockBooking(bookingId, options, { admin: true })
          : cancelMockBooking(bookingId, options);
      },

      async listOutbox() {
        requireAdmin();
        return collection([]);
      },

      async retryOutbox() {
        requireAdmin();
        return collection([]);
      },
    },

    payments: {
      async create(bookingId, { idempotencyKey, provider = "MOCK" } = {}) {
        const user = requireUser();
        const key = normalizeText(idempotencyKey);
        if (provider !== "MOCK" || key.length < 8)
          throw apiError("Yêu cầu thanh toán không hợp lệ.", 400, "VALIDATION_ERROR");
        let result;
        updateMockState((state) => {
          const booking = findBooking(state, bookingId);
          if (booking.userId !== user.id)
            throw apiError("Không tìm thấy lịch đặt.", 404, "BOOKING_NOT_FOUND");
          if (booking.status === "cancelled")
            throw apiError("Đặt phòng đã hủy không thể thanh toán.", 409, "BOOKING_NOT_PAYABLE");
          state.payments ??= [];
          const reused = state.payments.find(
            (payment) => payment.userId === user.id && payment.idempotencyKey === key,
          );
          if (reused && reused.bookingId !== bookingId)
            throw apiError("Idempotency-Key đã được dùng cho đặt phòng khác.", 409, "IDEMPOTENCY_KEY_REUSED");
          if (reused) {
            result = reused;
            return state;
          }
          const active = latestPayment(state, bookingId);
          if (active && ["pending", "succeeded"].includes(active.status)) {
            result = active;
            return state;
          }
          const now = new Date().toISOString();
          result = {
            id: createId("payment"),
            bookingId,
            userId: user.id,
            provider: "MOCK",
            amount: booking.totalPrice,
            currency: "VND",
            status: "succeeded",
            idempotencyKey: key,
            providerTransactionId: `MOCK-${createId("transaction")}`,
            failureReason: null,
            createdAt: now,
            updatedAt: now,
            paidAt: now,
          };
          state.payments.push(result);
          return state;
        });
        const { userId: _userId, idempotencyKey: _key, ...publicPayment } = result;
        return clone(publicPayment);
      },

      async getForBooking(bookingId) {
        const user = requireUser();
        const state = readMockState();
        const booking = findBooking(state, bookingId);
        if (booking.userId !== user.id)
          throw apiError("Không tìm thấy lịch đặt.", 404, "BOOKING_NOT_FOUND");
        const payment = latestPayment(state, bookingId);
        if (!payment) return null;
        const { userId: _userId, idempotencyKey: _key, ...publicPayment } = payment;
        return clone(publicPayment);
      },
    },

    reviews: {
      async listForRoom(roomId, filters = {}) {
        const state = readMockState();
        findRoom(state, roomId);
        const visible = state.reviews
          .filter(
            (review) => review.roomId === roomId && review.status === "visible",
          )
          .sort(compareNewest);
        const rating = Number(filters.rating);
        const filtered = rating
          ? visible.filter((review) => review.rating === rating)
          : visible;
        const result = paginated(
          filtered.map((review) => presentReview(state, review)),
          filters,
          10,
        );
        return { ...result, summary: summarizeReviews(visible) };
      },

      async mine(filters = {}) {
        const user = requireUser();
        const state = readMockState();
        const mine = state.reviews
          .filter((review) => review.userId === user.id)
          .sort(compareNewest)
          .map((review) => presentReview(state, review));
        return paginated(mine, filters, 10);
      },

      async getForBooking(bookingId) {
        const user = requireUser();
        const state = readMockState();
        const booking = state.bookings.find(({ id }) => id === bookingId);
        if (!booking || booking.userId !== user.id) {
          throw apiError("Không tìm thấy lịch đặt", 404, "BOOKING_NOT_FOUND");
        }
        const review = state.reviews.find(
          (item) => item.bookingId === bookingId,
        );
        if (!review)
          throw apiError(
            "Lịch đặt này chưa có đánh giá",
            404,
            "REVIEW_NOT_FOUND",
          );
        return presentReview(state, review);
      },

      async create(bookingId, payload = {}) {
        const user = requireUser();
        const values = validateReviewPayload(payload);
        let created;

        updateMockState((state) => {
          const booking = state.bookings.find(({ id }) => id === bookingId);
          if (!booking || booking.userId !== user.id) {
            throw apiError("Không tìm thấy lịch đặt", 404, "BOOKING_NOT_FOUND");
          }
          if (booking.status !== "confirmed") {
            throw apiError(
              "Lịch đặt đã hủy nên không thể đánh giá",
              409,
              "BOOKING_NOT_REVIEWABLE",
            );
          }
          if (!isReviewableBooking(booking)) {
            throw apiError(
              "Chỉ được đánh giá sau khi đã đến ngày trả phòng",
              409,
              "STAY_NOT_COMPLETED",
            );
          }
          if (state.reviews.some((review) => review.bookingId === booking.id)) {
            throw apiError(
              "Lịch đặt này đã được đánh giá",
              409,
              "REVIEW_ALREADY_EXISTS",
            );
          }
          const now = new Date().toISOString();
          created = {
            id: createId("review"),
            bookingId: booking.id,
            bookingCode: booking.code,
            roomId: booking.roomId,
            userId: user.id,
            ...values,
            status: "visible",
            createdAt: now,
            updatedAt: now,
          };
          state.reviews.push(created);
          return state;
        });

        return presentReview(readMockState(), created);
      },

      async update(reviewId, payload = {}) {
        const user = requireUser();
        const values = validateReviewPayload(payload, { partial: true });
        let updated;

        updateMockState((state) => {
          const review = findOwnReview(state, reviewId, user);
          Object.assign(review, values, {
            updatedAt: new Date().toISOString(),
          });
          updated = review;
          return state;
        });

        return presentReview(readMockState(), updated);
      },

      async remove(reviewId) {
        const user = requireUser();
        updateMockState((state) => {
          findOwnReview(state, reviewId, user);
          state.reviews = state.reviews.filter(({ id }) => id !== reviewId);
          return state;
        });
      },

      async adminList(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const status = normalizeText(filters.status).toLowerCase();
        const rating = Number(filters.rating);
        const reviews = state.reviews
          .filter((review) => !status || review.status === status)
          .filter(
            (review) => !filters.roomId || review.roomId === filters.roomId,
          )
          .filter((review) => !rating || review.rating === rating)
          .sort(compareNewest)
          .map((review) => presentReview(state, review, { admin: true }));
        return paginated(reviews, filters, 20);
      },

      async adminSetStatus(reviewId, requestedStatus) {
        requireAdmin();
        const status = normalizeText(requestedStatus).toLowerCase();
        if (!["visible", "hidden"].includes(status)) {
          throw apiError(
            "Dữ liệu đầu vào không hợp lệ",
            400,
            "VALIDATION_ERROR",
          );
        }
        let updated;
        updateMockState((state) => {
          const review = state.reviews.find(({ id }) => id === reviewId);
          if (!review)
            throw apiError("Không tìm thấy đánh giá", 404, "REVIEW_NOT_FOUND");
          review.status = status;
          review.updatedAt = new Date().toISOString();
          updated = review;
          return state;
        });
        return presentReview(readMockState(), updated, { admin: true });
      },
    },

    notifications: {
      async mine(filters = {}) {
        const user = requireUser();
        const isAdmin = normalizeRole(user.role) === "admin";
        const scoped = readMockState()
          .notifications.filter((notification) =>
            isAdmin
              ? notification.adminVisible || notification.userId === user.id
              : notification.userId === user.id,
          )
          .map((notification) => {
            if (isAdmin && notification.adminVisible) {
              const adminReadAt = notification.adminReadBy?.[user.id] ?? null;
              return {
                ...notification,
                read: Boolean(adminReadAt),
                readAt: adminReadAt,
              };
            }
            return notification;
          })
          .sort(compareNewest);

        const unreadCount = scoped.filter((item) => !item.read).length;
        const statusFilter = String(filters.status ?? "all").toLowerCase();
        const typeFilter = filters.type && filters.type !== "all"
          ? String(filters.type).trim().toLowerCase()
          : null;

        const filtered = scoped.filter((item) => {
          if (typeFilter && String(item.type ?? "").toLowerCase() !== typeFilter) {
            return false;
          }
          if (statusFilter === "unread") return !item.read;
          if (statusFilter === "read") return Boolean(item.read);
          return true;
        });

        const paged = paginated(filtered, filters, 50);
        paged.meta.unreadCount = unreadCount;
        return paged;
      },

      async unreadCount() {
        const user = requireUser();
        const isAdmin = normalizeRole(user.role) === "admin";
        return readMockState().notifications.filter((notification) => {
          if (isAdmin && notification.adminVisible) {
            return !notification.adminReadBy?.[user.id];
          }
          if (isAdmin && notification.userId === user.id) {
            return !notification.read;
          }
          return notification.userId === user.id && !notification.read;
        }).length;
      },

      async markRead(notificationId) {
        const user = requireUser();
        const isAdmin = normalizeRole(user.role) === "admin";
        let updatedNotification;
        updateMockState((state) => {
          const notification = state.notifications.find(
            ({ id }) => id === notificationId,
          );
          if (!notification) {
            throw apiError(
              "Không tìm thấy thông báo.",
              404,
              "NOTIFICATION_NOT_FOUND",
            );
          }
          const canAccess =
            notification.userId === user.id || (isAdmin && notification.adminVisible);
          if (!canAccess) {
            throw apiError(
              "Bạn không có quyền cập nhật thông báo này.",
              403,
              "NOTIFICATION_FORBIDDEN",
            );
          }
          const now = new Date().toISOString();
          if (isAdmin && notification.adminVisible) {
            notification.adminReadBy ??= {};
            notification.adminReadBy[user.id] ??= now;
            updatedNotification = {
              ...notification,
              read: true,
              readAt: notification.adminReadBy[user.id],
            };
          } else {
            notification.read = true;
            notification.readAt ??= now;
            updatedNotification = notification;
          }
          return state;
        });
        return clone(updatedNotification);
      },

      async markAllRead() {
        const user = requireUser();
        const isAdmin = normalizeRole(user.role) === "admin";
        const readAt = new Date().toISOString();
        let notifications;
        let updatedCount = 0;
        updateMockState((state) => {
          state.notifications.forEach((notification) => {
            if (isAdmin && notification.adminVisible) {
              notification.adminReadBy ??= {};
              if (!notification.adminReadBy[user.id]) {
                notification.adminReadBy[user.id] = readAt;
                updatedCount += 1;
              }
            } else if (notification.userId === user.id && !notification.read) {
              notification.read = true;
              notification.readAt = readAt;
              updatedCount += 1;
            }
          });
          notifications = state.notifications
            .filter((notification) =>
              isAdmin
                ? notification.adminVisible || notification.userId === user.id
                : notification.userId === user.id,
            )
            .map((notification) =>
              isAdmin && notification.adminVisible
                ? {
                    ...notification,
                    read: true,
                    readAt: notification.adminReadBy?.[user.id] ?? readAt,
                  }
                : notification,
            )
            .sort(compareNewest);
          return state;
        });
          return {
          ...collection(notifications),
          attemptedCount: updatedCount,
          updatedCount,
          unreadCount: 0,
          failedCount: 0,
          failures: [],
        };
      },
    },

    support: {
      async createTicket(payload = {}) {
        const user = requireUser();
        if (normalizeRole(user.role) !== "customer") {
          throw apiError("Chỉ tài khoản khách hàng mới có thể tạo yêu cầu hỗ trợ.", 403, "FORBIDDEN");
        }
        const channel = normalizeText(payload.channel || "TICKET").toUpperCase();
        const category = normalizeText(payload.category || "OTHER").toUpperCase();
        const validCategories = new Set(["BOOKING", "PAYMENT", "ACCOUNT", "SERVICE", "COMPLAINT", "OTHER"]);
        if (!validCategories.has(category)) {
          throw apiError("Phân loại yêu cầu không hợp lệ.", 400, "VALIDATION_ERROR");
        }
        const priority = normalizeText(
          payload.priority || (category === "COMPLAINT" ? "HIGH" : "NORMAL"),
        ).toUpperCase();
        const initialMessage = normalizeText(payload.initialMessage);
        const subject =
          normalizeText(payload.subject) ||
          (channel === "LIVE_CHAT" && initialMessage
            ? `Hỗ trợ trực tuyến: ${initialMessage.slice(0, 60)}`
            : "");
        const description =
          normalizeText(payload.description) ||
          (channel === "LIVE_CHAT" ? initialMessage : "");
        if (
          channel === "LIVE_CHAT"
            ? (!initialMessage && description.length < 1)
            : (subject.length < 5 || description.length < 10)
        ) {
          throw apiError(
            "Vui lòng nhập tiêu đề (từ 5 ký tự) và mô tả chi tiết (từ 10 ký tự).",
            400,
            "VALIDATION_ERROR",
          );
        }
        const now = new Date().toISOString();
        let created;
        updateMockState((state) => {
          state.supportTickets ??= [];
          const firstMessages =
            channel === "LIVE_CHAT" && initialMessage
              ? [
                  {
                    id: createId("tmsg"),
                    senderId: user.id,
                    senderRole: "customer",
                    senderName: user.fullName,
                    senderEmail: user.email,
                    body: initialMessage,
                    clientMessageId: payload.clientMessageId || null,
                    createdAt: now,
                  },
                ]
              : [];
          const ticket = {
            id: createId("ticket"),
            ticketCode: `SUP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
            channel,
            customerId: user.id,
            assignedTo: null,
            category,
            priority,
            bookingCode: normalizeText(payload.bookingCode) || null,
            subject,
            description,
            status: "OPEN",
            resolutionNote: null,
            resolvedAt: null,
            closedAt: null,
            lastMessageAt: now,
            createdAt: now,
            updatedAt: now,
            reads: { [user.id]: now },
            messages: firstMessages,
            history: [
              {
                id: createId("thist"),
                actorId: user.id,
                actorName: user.fullName,
                actorRole: "customer",
                action: "TICKET_CREATED",
                fromStatus: null,
                toStatus: "OPEN",
                note: `Phân loại: ${category}`,
                createdAt: now,
              },
            ],
          };
          state.supportTickets.unshift(ticket);
          created = ticket;
          return state;
        });
        return presentMockTicket(readMockState(), created, { includeDetails: channel === "LIVE_CHAT", actorId: user.id });
      },

      async unreadSummary() {
        const user = requireUser();
        const role = normalizeRole(user.role);
        const state = readMockState();
        const isStaff = ["support", "manager", "admin"].includes(role);
        const list = (state.supportTickets ?? []).filter((t) =>
          isStaff ? true : t.customerId === user.id,
        );
        let unreadMessages = 0;
        let unreadTickets = 0;
        for (const ticket of list) {
          const presented = presentMockTicket(state, ticket, { actorId: user.id });
          if (presented.unreadCount > 0) {
            unreadMessages += presented.unreadCount;
            unreadTickets += 1;
          }
        }
        return { unreadMessages, unreadTickets };
      },

      async markRead(ticketId) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        const now = new Date().toISOString();
        updateMockState((state) => {
          const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
          if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
          const canManage = ["support", "manager", "admin"].includes(role);
          if (!canManage && ticket.customerId !== user.id) {
            throw apiError("Bạn không có quyền truy cập yêu cầu hỗ trợ này.", 403, "FORBIDDEN");
          }
          ticket.reads ??= {};
          ticket.reads[user.id] = now;
          return state;
        });
        return { ticketId, unreadCount: 0, lastReadAt: now };
      },

      async listMessagesAfter(ticketId, { after, limit = 100 } = {}) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        const state = readMockState();
        const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
        if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
        const canManage = ["support", "manager", "admin"].includes(role);
        if (!canManage && ticket.customerId !== user.id) {
          throw apiError("Bạn không có quyền truy cập yêu cầu hỗ trợ này.", 403, "FORBIDDEN");
        }
        const messages = (ticket.messages ?? []).filter(
          (m) => !after || String(m.createdAt) > String(after),
        );
        return clone(messages.slice(0, limit));
      },

      async listMine(filters = {}) {
        const user = requireUser();
        if (normalizeRole(user.role) !== "customer") {
          throw apiError("Chỉ tài khoản khách hàng mới có thể xem danh sách cá nhân.", 403, "FORBIDDEN");
        }
        const state = readMockState();
        const list = filterMockTickets(state, { ...filters, customerId: user.id });
        return paginated(list, filters, 20);
      },

      async listAll(filters = {}) {
        const user = requireUser();
        if (!["support", "manager", "admin"].includes(normalizeRole(user.role))) {
          throw apiError("Bạn không có quyền truy cập hàng đợi hỗ trợ.", 403, "FORBIDDEN");
        }
        const state = readMockState();
        const list = filterMockTickets(state, { ...filters, actorId: user.id });
        return paginated(list, filters, 20);
      },

      async getById(ticketId) {
        const user = requireUser();
        const state = readMockState();
        const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
        if (!ticket) {
          throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
        }
        const role = normalizeRole(user.role);
        const canManage = ["support", "manager", "admin"].includes(role);
        if (!canManage && ticket.customerId !== user.id) {
          throw apiError("Bạn không có quyền truy cập yêu cầu hỗ trợ này.", 403, "FORBIDDEN");
        }
        return presentMockTicket(state, ticket, { includeDetails: true });
      },

      async claim(ticketId, payload = {}) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        if (!["support", "manager", "admin"].includes(role)) {
          throw apiError("Bạn không có quyền tiếp nhận yêu cầu hỗ trợ.", 403, "FORBIDDEN");
        }
        let updated;
        updateMockState((state) => {
          const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
          if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
          if (ticket.status === "CLOSED") throw apiError("Yêu cầu đã đóng, không thể tiếp nhận.", 409, "TICKET_CLOSED");
          const prevStatus = ticket.status;
          ticket.assignedTo = payload.assigneeId || user.id;
          if (ticket.status === "OPEN") ticket.status = "IN_PROGRESS";
          ticket.updatedAt = new Date().toISOString();
          ticket.history ??= [];
          ticket.history.push({
            id: createId("thist"),
            ticketId: ticket.id,
            actorId: user.id,
            actorName: user.fullName,
            actorRole: role,
            action: "TICKET_CLAIMED",
            fromStatus: prevStatus,
            toStatus: ticket.status,
            note: normalizeText(payload.note) || "Nhân viên hỗ trợ đã tiếp nhận yêu cầu",
            createdAt: ticket.updatedAt,
          });
          updated = ticket;
          return state;
        });
        return presentMockTicket(readMockState(), updated, { includeDetails: true });
      },

      async reply(ticketId, payload = {}) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        const body = normalizeText(payload.body);
        if (!body) throw apiError("Nội dung phản hồi không được để trống.", 400, "VALIDATION_ERROR");

        let createdMsg;
        let updatedTicket;
        let deduplicated = false;
        updateMockState((state) => {
          const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
          if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
          const canManage = ["support", "manager", "admin"].includes(role);
          if (!canManage && ticket.customerId !== user.id) {
            throw apiError("Bạn không có quyền phản hồi yêu cầu hỗ trợ này.", 403, "FORBIDDEN");
          }
          if (ticket.status === "CLOSED") {
            throw apiError("Yêu cầu đã đóng, không thể gửi thêm phản hồi.", 409, "TICKET_CLOSED");
          }
          if (role === "customer" && ticket.status === "RESOLVED") {
            throw apiError("Yêu cầu đã được giải quyết.", 409, "TICKET_RESOLVED");
          }
          const now = new Date().toISOString();
          const clientMessageId = normalizeText(payload.clientMessageId) || null;
          ticket.messages ??= [];
          if (clientMessageId) {
            const existing = ticket.messages.find(
              (m) => m.senderId === user.id && m.clientMessageId === clientMessageId,
            );
            if (existing) {
              createdMsg = existing;
              updatedTicket = ticket;
              deduplicated = true;
              return state;
            }
          }
          createdMsg = {
            id: createId("tmsg"),
            ticketId: ticket.id,
            senderId: user.id,
            senderRole: role,
            senderName: user.fullName,
            senderEmail: user.email,
            body,
            clientMessageId,
            createdAt: now,
          };
          ticket.messages.push(createdMsg);
          ticket.reads ??= {};
          ticket.reads[user.id] = now;
          ticket.lastMessageAt = now;
          const prevStatus = ticket.status;
          if (canManage && ticket.status === "OPEN") {
            ticket.status = "IN_PROGRESS";
            ticket.assignedTo ??= user.id;
          }
          ticket.updatedAt = now;
          ticket.history ??= [];
          ticket.history.push({
            id: createId("thist"),
            ticketId: ticket.id,
            actorId: user.id,
            actorName: user.fullName,
            actorRole: role,
            action: canManage ? "STAFF_REPLIED" : "CUSTOMER_REPLIED",
            fromStatus: prevStatus,
            toStatus: ticket.status,
            note: body.slice(0, 140),
            createdAt: now,
          });
          updatedTicket = ticket;
          return state;
        });
        return {
          outcome: deduplicated ? "DEDUPLICATED" : "CREATED",
          deduplicated,
          message: clone(createdMsg),
          ticket: presentMockTicket(readMockState(), updatedTicket, {
            includeDetails: true,
            actorId: user.id,
          }),
        };
      },

      async updateStatus(ticketId, payload = {}) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        if (!["support", "manager", "admin"].includes(role)) {
          throw apiError("Bạn không có quyền cập nhật trạng thái yêu cầu.", 403, "FORBIDDEN");
        }
        let updated;
        updateMockState((state) => {
          const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
          if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
          const prevStatus = ticket.status;
          const nextStatus = payload.status ? normalizeText(payload.status).toUpperCase() : ticket.status;
          if (payload.category) ticket.category = normalizeText(payload.category).toUpperCase();
          if (payload.priority) ticket.priority = normalizeText(payload.priority).toUpperCase();
          if (payload.resolutionNote !== undefined) ticket.resolutionNote = normalizeText(payload.resolutionNote) || null;
          ticket.status = nextStatus;
          const now = new Date().toISOString();
          if (nextStatus === "RESOLVED" && !ticket.resolvedAt) ticket.resolvedAt = now;
          if (nextStatus === "CLOSED") ticket.closedAt = now;
          if (nextStatus !== "CLOSED") ticket.closedAt = null;
          ticket.updatedAt = now;
          ticket.history ??= [];
          ticket.history.push({
            id: createId("thist"),
            ticketId: ticket.id,
            actorId: user.id,
            actorName: user.fullName,
            actorRole: role,
            action: prevStatus !== nextStatus ? "STATUS_CHANGED" : "TICKET_UPDATED",
            fromStatus: prevStatus,
            toStatus: nextStatus,
            note: normalizeText(payload.note) || ticket.resolutionNote || null,
            createdAt: now,
          });
          appendMockAudit(state, {
            actor: user,
            action: "SUPPORT_TICKET_STATUS_UPDATED",
            targetType: "support_ticket",
            targetId: ticket.id,
            metadata: { ticketCode: ticket.ticketCode, fromStatus: prevStatus, toStatus: nextStatus },
          });
          updated = ticket;
          return state;
        });
        return presentMockTicket(readMockState(), updated, { includeDetails: true });
      },

      async closeTicket(ticketId, payload = {}) {
        const user = requireUser();
        const role = normalizeRole(user.role);
        let updated;
        updateMockState((state) => {
          const ticket = (state.supportTickets ?? []).find((t) => t.id === ticketId);
          if (!ticket) throw apiError("Không tìm thấy yêu cầu hỗ trợ.", 404, "TICKET_NOT_FOUND");
          const canManage = ["support", "manager", "admin"].includes(role);
          if (!canManage && ticket.customerId !== user.id) {
            throw apiError("Bạn không có quyền đóng yêu cầu hỗ trợ này.", 403, "FORBIDDEN");
          }
          if (ticket.status === "CLOSED") {
            throw apiError("Yêu cầu hỗ trợ này đã được đóng trước đó.", 409, "TICKET_CLOSED");
          }
          const prevStatus = ticket.status;
          const now = new Date().toISOString();
          ticket.status = "CLOSED";
          ticket.closedAt = now;
          ticket.updatedAt = now;
          ticket.history ??= [];
          ticket.history.push({
            id: createId("thist"),
            ticketId: ticket.id,
            actorId: user.id,
            actorName: user.fullName,
            actorRole: role,
            action: "STATUS_CHANGED",
            fromStatus: prevStatus,
            toStatus: "CLOSED",
            note:
              normalizeText(payload.note) ||
              (role === "customer"
                ? "Khách hàng xác nhận đóng yêu cầu"
                : "Nhân viên hỗ trợ đã đóng yêu cầu"),
            createdAt: now,
          });
          appendMockAudit(state, {
            actor: user,
            action: "SUPPORT_TICKET_STATUS_UPDATED",
            targetType: "support_ticket",
            targetId: ticket.id,
            metadata: { ticketCode: ticket.ticketCode, fromStatus: prevStatus, toStatus: "CLOSED" },
          });
          updated = ticket;
          return state;
        });
        return presentMockTicket(readMockState(), updated, { includeDetails: true });
      },
    },

    content: {
      async listPublicFaqs(filters = {}) {
        const state = readMockState();
        const cat = filters.category && filters.category !== "all" ? String(filters.category).toUpperCase() : null;
        const q = normalizeText(filters.q).toLowerCase();
        const items = (state.faqs ?? [])
          .filter((f) => f.isPublished)
          .filter((f) => !cat || f.category === cat)
          .filter((f) => !q || `${f.question} ${f.answer}`.toLowerCase().includes(q))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        return collection(items);
      },

      async listPublicContents(filters = {}) {
        const state = readMockState();
        const type = filters.type && filters.type !== "all" ? String(filters.type).toUpperCase() : null;
        const items = (state.websiteContents ?? [])
          .filter((c) => c.isPublished)
          .filter((c) => !type || c.contentType === type)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        return collection(items);
      },

      async adminListFaqs(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const cat = filters.category && filters.category !== "all" ? String(filters.category).toUpperCase() : null;
        const q = normalizeText(filters.q).toLowerCase();
        const items = (state.faqs ?? [])
          .filter((f) => !cat || f.category === cat)
          .filter((f) => {
            if (filters.published === undefined || filters.published === "all") return true;
            return Boolean(f.isPublished) === (filters.published === true || filters.published === "true");
          })
          .filter((f) => !q || `${f.question} ${f.answer}`.toLowerCase().includes(q))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        return collection(items);
      },

      async adminCreateFaq(payload = {}) {
        const actor = requireAdmin();
        const question = normalizeText(payload.question);
        const answer = normalizeText(payload.answer);
        if (question.length < 5 || answer.length < 5) {
          throw apiError("Câu hỏi và câu trả lời phải có ít nhất 5 ký tự.", 400, "VALIDATION_ERROR");
        }
        const now = new Date().toISOString();
        let created;
        updateMockState((state) => {
          state.faqs ??= [];
          created = {
            id: createId("faq"),
            category: normalizeText(payload.category || "GENERAL").toUpperCase(),
            question,
            answer,
            sortOrder: Number(payload.sortOrder ?? 0) || 0,
            isPublished: payload.isPublished !== false,
            createdAt: now,
            updatedAt: now,
          };
          state.faqs.push(created);
          appendMockAudit(state, {
            actor,
            action: "FAQ_CREATED",
            targetType: "faq",
            targetId: created.id,
            metadata: { category: created.category, isPublished: created.isPublished },
          });
          return state;
        });
        return clone(created);
      },

      async adminUpdateFaq(id, patch = {}) {
        const actor = requireAdmin();
        let updated;
        updateMockState((state) => {
          const faq = (state.faqs ?? []).find((f) => f.id === id);
          if (!faq) throw apiError("Không tìm thấy mục FAQ.", 404, "FAQ_NOT_FOUND");
          if (patch.category !== undefined) faq.category = normalizeText(patch.category).toUpperCase();
          if (patch.question !== undefined) faq.question = normalizeText(patch.question);
          if (patch.answer !== undefined) faq.answer = normalizeText(patch.answer);
          if (patch.sortOrder !== undefined) faq.sortOrder = Number(patch.sortOrder) || 0;
          if (patch.isPublished !== undefined) faq.isPublished = Boolean(patch.isPublished);
          faq.updatedAt = new Date().toISOString();
          appendMockAudit(state, {
            actor,
            action: "FAQ_UPDATED",
            targetType: "faq",
            targetId: id,
            metadata: { isPublished: faq.isPublished },
          });
          updated = faq;
          return state;
        });
        return clone(updated);
      },

      async adminDeleteFaq(id) {
        const actor = requireAdmin();
        updateMockState((state) => {
          const idx = (state.faqs ?? []).findIndex((f) => f.id === id);
          if (idx === -1) throw apiError("Không tìm thấy mục FAQ.", 404, "FAQ_NOT_FOUND");
          state.faqs.splice(idx, 1);
          appendMockAudit(state, {
            actor,
            action: "FAQ_DELETED",
            targetType: "faq",
            targetId: id,
          });
          return state;
        });
        return { id, deleted: true };
      },

      async adminListContents(filters = {}) {
        requireAdmin();
        const state = readMockState();
        const type = filters.type && filters.type !== "all" ? String(filters.type).toUpperCase() : null;
        const items = (state.websiteContents ?? [])
          .filter((c) => !type || c.contentType === type)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        return collection(items);
      },

      async adminCreateContent(payload = {}) {
        const actor = requireAdmin();
        const slug = normalizeText(payload.slug).toLowerCase();
        const title = normalizeText(payload.title);
        const body = normalizeText(payload.body);
        if (!/^[a-z0-9-]+$/.test(slug) || title.length < 3 || body.length < 10) {
          throw apiError("Thông tin nội dung website chưa hợp lệ.", 400, "VALIDATION_ERROR");
        }
        const now = new Date().toISOString();
        let created;
        updateMockState((state) => {
          state.websiteContents ??= [];
          if (state.websiteContents.some((c) => c.slug === slug)) {
            throw apiError("Slug nội dung đã tồn tại.", 409, "CONTENT_SLUG_EXISTS");
          }
          created = {
            id: createId("content"),
            slug,
            contentType: normalizeText(payload.contentType || "POLICY").toUpperCase(),
            title,
            summary: normalizeText(payload.summary),
            body,
            sortOrder: Number(payload.sortOrder ?? 0) || 0,
            isPublished: payload.isPublished !== false,
            createdAt: now,
            updatedAt: now,
          };
          state.websiteContents.push(created);
          appendMockAudit(state, {
            actor,
            action: "CONTENT_CREATED",
            targetType: "website_content",
            targetId: created.id,
            metadata: { slug: created.slug, isPublished: created.isPublished },
          });
          return state;
        });
        return clone(created);
      },

      async adminUpdateContent(id, patch = {}) {
        const actor = requireAdmin();
        let updated;
        updateMockState((state) => {
          const item = (state.websiteContents ?? []).find((c) => c.id === id);
          if (!item) throw apiError("Không tìm thấy nội dung website.", 404, "CONTENT_NOT_FOUND");
          if (patch.contentType !== undefined) item.contentType = normalizeText(patch.contentType).toUpperCase();
          if (patch.title !== undefined) item.title = normalizeText(patch.title);
          if (patch.summary !== undefined) item.summary = normalizeText(patch.summary);
          if (patch.body !== undefined) item.body = normalizeText(patch.body);
          if (patch.sortOrder !== undefined) item.sortOrder = Number(patch.sortOrder) || 0;
          if (patch.isPublished !== undefined) item.isPublished = Boolean(patch.isPublished);
          item.updatedAt = new Date().toISOString();
          appendMockAudit(state, {
            actor,
            action: "CONTENT_UPDATED",
            targetType: "website_content",
            targetId: id,
            metadata: { slug: item.slug, isPublished: item.isPublished },
          });
          updated = item;
          return state;
        });
        return clone(updated);
      },
    },
  };
}

export const mockApi = createMockApi();

export function resetMockApi() {
  registeredCredentials.clear();
  mockPasswordOverrides.clear();
  mockResetTokens.clear();
  clearApiSession();
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("cloudstay.mock-session.v1");
      localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    }
  } catch {
    // The in-memory reset still succeeds when browser storage is unavailable.
  }
  void changeAppLanguage("vi", { persist: false });
  return resetMockState();
}
