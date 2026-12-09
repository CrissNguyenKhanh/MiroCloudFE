import { apiConfig } from "../config";
import { ApiError } from "../errors";
import { normalizeRole } from "../../shared/auth/rbac";
import { calculateNights, canCustomerCancel } from "../../utils/date";

export function resolveAvatarUrl(value) {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/v1/avatars/")) {
    const base = apiConfig.identityBaseUrl ?? "";
    return base ? `${base}${trimmed}` : trimmed;
  }
  return trimmed;
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function snakeToCamel(key) {
  return key.replace(/_([a-z0-9])/g, (_match, character) =>
    character.toUpperCase(),
  );
}

function camelToSnake(key) {
  return key
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function mapKeys(value, keyMapper) {
  if (Array.isArray(value))
    return value.map((item) => mapKeys(item, keyMapper));
  if (!isPlainObject(value)) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      keyMapper(key),
      mapKeys(item, keyMapper),
    ]),
  );
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function numberOrOriginal(value) {
  if (value === undefined || value === null || value === "") return value;
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
}

function booleanOrOriginal(value) {
  if (value === undefined || value === null || value === "") return value;
  if (typeof value === "boolean") return value;
  if (value === "true" || value === 1 || value === "1") return true;
  if (value === "false" || value === 0 || value === "0") return false;
  return value;
}

export function fromApi(value) {
  return mapKeys(value, snakeToCamel);
}

export function toApi(value) {
  return mapKeys(value, camelToSnake);
}

function unwrapEntity(payload, keys) {
  const mapped = fromApi(payload);
  if (!isPlainObject(mapped)) return mapped;

  for (const key of keys) {
    if (isPlainObject(mapped[key])) return mapped[key];
  }
  return mapped;
}

export function asCollection(payload, keys = []) {
  const mapped = fromApi(payload);
  let source = mapped;
  let meta = null;

  if (isPlainObject(mapped) && hasOwn(mapped, "data")) {
    source = mapped.data;
    meta = mapped.meta ?? null;
  }

  if (Array.isArray(source)) return { data: source, meta };
  if (source === null || source === undefined) return { data: [], meta };

  const candidates = [...keys, "items", "content", "results"];
  for (const key of candidates) {
    if (Array.isArray(source?.[key])) {
      return { data: source[key], meta: source.meta ?? meta };
    }
  }

  throw new ApiError("Máy chủ trả về danh sách không đúng định dạng.", {
    code: "INVALID_RESPONSE",
    details: payload,
  });
}

export function normalizeUser(payload) {
  const user = unwrapEntity(payload, ["user", "account"]);
  if (!isPlainObject(user)) return user ?? null;

  const hasRole = user.role !== undefined && user.role !== null;
  const normalizedRole = hasRole ? normalizeRole(String(user.role)) : undefined;

  return {
    ...user,
    fullName: user.fullName ?? user.name,
    phone: user.phone ?? null,
    avatarUrl: resolveAvatarUrl(user.avatarUrl ?? null),
    preferredLanguage: user.preferredLanguage ?? "vi",
    authProvider: user.authProvider ?? "LOCAL",
    role: hasRole ? normalizedRole : user.role,
    status:
      typeof user.status === "string" ? user.status.toLowerCase() : user.status,
  };
}

export function normalizeAuditLog(payload) {
  const log = fromApi(payload);
  if (!isPlainObject(log)) return log ?? null;
  return {
    ...log,
    actorRole: log.actorRole ? normalizeRole(String(log.actorRole)) : null,
    metadata: isPlainObject(log.metadata) ? log.metadata : {},
  };
}

export function normalizeAdminSetting(payload) {
  const setting = fromApi(payload);
  if (!isPlainObject(setting)) return setting ?? null;
  return {
    ...setting,
    isPublic: Boolean(setting.isPublic),
  };
}

export function normalizeDashboardStats(payload) {
  const raw = fromApi(payload);
  if (!isPlainObject(raw)) return raw ?? null;

  const roleBreakdown = {};
  if (isPlainObject(raw.roleBreakdown)) {
    for (const [roleKey, count] of Object.entries(raw.roleBreakdown)) {
      const normalized = normalizeRole(roleKey) ?? roleKey.toLowerCase();
      roleBreakdown[normalized] = (roleBreakdown[normalized] ?? 0) + (Number(count) || 0);
    }
  }

  return {
    summary: {
      totalUsers: Number(raw.summary?.totalUsers) || 0,
      totalCustomers: Number(raw.summary?.totalCustomers) || 0,
      totalStaff: Number(raw.summary?.totalStaff) || 0,
      totalAdmins: Number(raw.summary?.totalAdmins) || 0,
      activeUsers: Number(raw.summary?.activeUsers) || 0,
      lockedUsers: Number(raw.summary?.lockedUsers) || 0,
    },
    roleBreakdown,
    registrationsByDay: Array.isArray(raw.registrationsByDay)
      ? raw.registrationsByDay.map((entry) => ({
          date: entry.date,
          count: Number(entry.count) || 0,
        }))
      : [],
    recentUsers: Array.isArray(raw.recentUsers)
      ? raw.recentUsers.map(normalizeUser)
      : [],
    recentAuditLogs: Array.isArray(raw.recentAuditLogs)
      ? raw.recentAuditLogs.map(normalizeAuditLog)
      : [],
    notifications: {
      unreadCount:
        typeof raw.notifications?.unreadCount === "number"
          ? raw.notifications.unreadCount
          : null,
      available: Boolean(raw.notifications?.available),
    },
  };
}

export function normalizeRoom(payload) {
  const room = unwrapEntity(payload, ["room"]);
  if (!isPlainObject(room)) return room ?? null;

  const stay = isPlainObject(room.stay)
    ? {
        ...room.stay,
        nights: numberOrOriginal(room.stay.nights),
        totalPrice: numberOrOriginal(room.stay.totalPrice),
        available: booleanOrOriginal(room.stay.available),
      }
    : room.stay;

  return {
    ...room,
    pricePerNight: numberOrOriginal(room.pricePerNight ?? room.price),
    capacity: numberOrOriginal(room.capacity ?? room.maxGuests),
    size: numberOrOriginal(room.size ?? room.sizeSqm),
    bed: room.bed ?? room.bedType,
    view: room.view ?? room.viewLabel,
    amenities: room.amenities ?? room.equipment ?? [],
    palette: room.palette ?? ["#9bb8b3", "#eadbc2", "#244f5d"],
    isBookable: booleanOrOriginal(room.isBookable ?? room.active),
    featured: booleanOrOriginal(room.featured),
    available: booleanOrOriginal(room.available),
    floor: numberOrOriginal(room.floor),
    nights: numberOrOriginal(room.nights),
    totalPrice: numberOrOriginal(room.totalPrice),
    stay,
    type:
      typeof (room.type ?? room.roomType) === "string"
        ? (room.type ?? room.roomType).toLowerCase()
        : (room.type ?? room.roomType),
  };
}

export function normalizeBooking(payload) {
  const booking = unwrapEntity(payload, ["booking"]);
  if (!isPlainObject(booking)) return booking ?? null;

  const status =
    typeof booking.status === "string"
      ? booking.status.toLowerCase()
      : booking.status;
  const checkInDate = booking.checkInDate ?? booking.checkIn;
  const checkOutDate = booking.checkOutDate ?? booking.checkOut;
  const paymentStatus =
    typeof booking.paymentStatus === "string"
      ? booking.paymentStatus.toLowerCase()
      : booking.paymentStatus;
  const room = booking.room
    ? normalizeRoom(booking.room)
    : booking.roomId || booking.roomName || booking.roomNumber
      ? normalizeRoom({
          id: booking.roomId,
          name: booking.roomName,
          roomNumber: booking.roomNumber,
          roomType: booking.roomType,
        })
      : booking.room;

  return {
    ...booking,
    code: booking.code ?? booking.bookingCode,
    roomId: booking.roomId ?? room?.id,
    checkInDate,
    checkOutDate,
    roomNumber: booking.roomNumber ?? room?.roomNumber,
    roomName: booking.roomName ?? room?.name,
    roomType: booking.roomType ?? room?.type,
    guests: numberOrOriginal(booking.guests ?? booking.guestCount),
    nights: numberOrOriginal(
      booking.nights ??
        (checkInDate && checkOutDate
          ? calculateNights(checkInDate, checkOutDate)
          : undefined),
    ),
    nightlyRate: numberOrOriginal(booking.nightlyRate ?? booking.pricePerNight),
    totalPrice: numberOrOriginal(
      booking.totalPrice ?? booking.totalAmount ?? booking.total,
    ),
    cancellationReason:
      booking.cancellationReason ?? booking.cancelReason ?? null,
    room,
    user: booking.user ? normalizeUser(booking.user) : booking.user,
    status,
    paymentStatus: paymentStatus ?? "unpaid",
    canReview: booleanOrOriginal(booking.canReview),
    canReschedule: booleanOrOriginal(booking.canReschedule),
    reviewId: booking.reviewId ?? null,
    canCancel:
      paymentStatus === "succeeded"
        ? false
        : canCustomerCancel({
            ...booking,
            canCancel: booleanOrOriginal(booking.canCancel),
            checkInDate,
            status,
          }),
  };
}

export function normalizePayment(payload) {
  const payment = unwrapEntity(payload, ["payment"]);
  if (!isPlainObject(payment)) return payment ?? null;

  return {
    ...payment,
    amount: numberOrOriginal(payment.amount),
    status:
      typeof payment.status === "string"
        ? payment.status.toLowerCase()
        : payment.status,
    provider:
      typeof payment.provider === "string"
        ? payment.provider.toUpperCase()
        : payment.provider,
  };
}

export function normalizeMedia(payload) {
  const media = unwrapEntity(payload, ["media"]);
  if (!isPlainObject(media)) return media ?? null;

  return {
    ...media,
    mediaType:
      typeof media.mediaType === "string"
        ? media.mediaType.toLowerCase()
        : media.mediaType,
    bytes: numberOrOriginal(media.bytes),
    width: numberOrOriginal(media.width),
    height: numberOrOriginal(media.height),
    durationSeconds: numberOrOriginal(media.durationSeconds),
    sortOrder: numberOrOriginal(media.sortOrder),
    isCover: booleanOrOriginal(media.isCover),
    altText: media.altText ?? "",
  };
}

export function normalizeReview(payload) {
  const review = unwrapEntity(payload, ["review"]);
  if (!isPlainObject(review)) return review ?? null;

  return {
    ...review,
    rating: numberOrOriginal(review.rating),
    title: review.title ?? "",
    comment: review.comment ?? "",
    reviewerName: review.reviewerName ?? "Khách lưu trú",
    status:
      typeof review.status === "string"
        ? review.status.toLowerCase()
        : review.status,
  };
}

export function normalizeReviewSummary(payload) {
  const summary = fromApi(payload);
  const distribution = isPlainObject(summary?.distribution)
    ? summary.distribution
    : {};
  return {
    averageRating: Number(summary?.averageRating) || 0,
    reviewCount: Number(summary?.reviewCount) || 0,
    distribution: Object.fromEntries(
      [1, 2, 3, 4, 5].map((star) => [star, Number(distribution[star]) || 0]),
    ),
  };
}

export function normalizeNotification(payload) {
  const notification = unwrapEntity(payload, ["notification"]);
  if (!isPlainObject(notification)) return notification ?? null;

  const notificationPayload = fromApi(notification.payload);

  return {
    ...notification,
    payload: notificationPayload,
    title:
      notification.title ??
      (isPlainObject(notificationPayload)
        ? notificationPayload.title
        : undefined) ??
      "Thông báo từ CloudStay",
    message:
      notification.message ??
      (isPlainObject(notificationPayload)
        ? (notificationPayload.message ?? notificationPayload.body)
        : notificationPayload) ??
      "",
    createdAt: notification.createdAt ?? notification.sentAt,
    read: notification.read ?? Boolean(notification.readAt),
    type:
      typeof notification.type === "string"
        ? notification.type.toLowerCase()
        : notification.type,
  };
}

export function normalizeAuth(payload) {
  const mapped = fromApi(payload);
  const auth =
    mapped?.auth ?? mapped?.authentication ?? mapped?.session ?? mapped;
  const accessToken =
    auth?.accessToken ??
    auth?.token ??
    auth?.jwt ??
    auth?.access?.token ??
    mapped?.tokens?.accessToken ??
    mapped?.accessToken ??
    null;

  const userPayload =
    mapped?.user ??
    auth?.user ??
    mapped?.account ??
    (mapped?.id && (mapped?.email || mapped?.fullName || mapped?.role)
      ? mapped
      : null);

  return {
    accessToken,
    user: normalizeUser(userPayload),
  };
}

export function encodeId(value) {
  return encodeURIComponent(String(value));
}
