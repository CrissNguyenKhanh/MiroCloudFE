import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bath,
  BedDouble,
  Check,
  ChevronLeft,
  Coffee,
  Maximize2,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Wifi,
} from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { api, isMockMode } from "../api";
import { getErrorMessage } from "../api/errors";
import PriceSummary from "../components/bookings/PriceSummary";
import {
  ErrorState,
  FieldError,
  LoadingState,
} from "../components/common/States";
import RoomReviews from "../components/reviews/RoomReviews";
import RoomMediaGallery from "../components/media/RoomMediaGallery";
import RoomCard from "../components/rooms/RoomCard";
import CompareButton from "../components/rooms/CompareButton";
import RoomSaveButton from "../components/rooms/RoomSaveButton";
import { useOptionalAuth } from "../contexts/AuthContext";
import AvailabilityCalendar from "../components/rooms/AvailabilityCalendar";
import {
  addDays,
  formatCurrency,
  formatDateVN,
  getDefaultStayRange,
  rangesOverlap,
  todayISO,
  validateStay,
} from "../utils/date";

const amenityIcons = [Wifi, Coffee, Bath, Sparkles];
const CALENDAR_DAYS = 90;

function readGuests(value) {
  if (value === null || value === "") return 2;
  return Number(value);
}

export default function RoomDetailPage() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const defaults = getDefaultStayRange();
  const [room, setRoom] = useState(null);
  const [availability, setAvailability] = useState({
    unavailableDates: [],
    bookedRanges: [],
  });
  const [calendar, setCalendar] = useState({
    status: "loading",
    dates: [],
    from: "",
    to: "",
  });
  const [alternatives, setAlternatives] = useState([]);
  const [similar, setSimilar] = useState({ status: "idle", rooms: [] });
  const [availabilityWarning, setAvailabilityWarning] = useState("");
  const [status, setStatus] = useState("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [stay, setStay] = useState({
    checkIn: searchParams.get("checkIn") || defaults.checkIn,
    checkOut: searchParams.get("checkOut") || defaults.checkOut,
    guests: readGuests(searchParams.get("guests")),
  });
  const [errors, setErrors] = useState({});
  const requestIdRef = useRef(0);
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const [recentlyViewedError, setRecentlyViewedError] = useState("");

  useEffect(() => {
    if (!auth?.isAuthenticated || !room?.id || typeof api.rooms.recordRecentlyViewed !== "function") return;
    let active = true;
    api.rooms.recordRecentlyViewed(room.id).then(() => {
      if (active) setRecentlyViewedError("");
    }).catch((recordError) => {
      if (active) setRecentlyViewedError(getErrorMessage(recordError));
    });
    return () => { active = false; };
  }, [auth?.isAuthenticated, room?.id]);

  const loadRoom = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setRefreshing(true);
    setError("");
    setAvailabilityWarning("");

    const basicErrors = validateStay({ ...stay, maxGuests: 20 });
    const canCheckStay = Object.keys(basicErrors).length === 0;
    const detailFilters = canCheckStay
      ? { checkIn: stay.checkIn, checkOut: stay.checkOut }
      : {};
    const requests = [api.rooms.getById(roomId, detailFilters)];

    if (canCheckStay) {
      requests.push(
        api.rooms.unavailableDates(roomId, {
          from: stay.checkIn,
          to: stay.checkOut,
        }),
        api.rooms.alternatives(roomId, stay),
      );
    }

    const [detailResult, datesResult, alternativesResult] =
      await Promise.allSettled(requests);
    if (requestId !== requestIdRef.current) return;

    if (detailResult.status === "rejected") {
      setError(
        getErrorMessage(detailResult.reason, "Không tìm thấy phòng này."),
      );
      setStatus("error");
      setRefreshing(false);
      return;
    }

    setRoom(detailResult.value);
    setStatus("success");
    if (!canCheckStay) {
      setAvailability({ unavailableDates: [], bookedRanges: [] });
      setAlternatives([]);
      setRefreshing(false);
      return;
    }

    if (datesResult?.status === "fulfilled") {
      setAvailability(
        datesResult.value ?? { unavailableDates: [], bookedRanges: [] },
      );
    } else {
      setAvailability({ unavailableDates: [], bookedRanges: [] });
    }
    if (alternativesResult?.status === "fulfilled") {
      setAlternatives(alternativesResult.value?.otherRooms ?? []);
    } else {
      setAlternatives([]);
    }
    if (
      datesResult?.status === "rejected" ||
      alternativesResult?.status === "rejected"
    ) {
      setAvailabilityWarning(
        "Một phần dữ liệu ngày kín hoặc phòng thay thế chưa tải được. Tình trạng cuối cùng vẫn được backend kiểm tra khi đặt.",
      );
    }
    setRefreshing(false);
  }, [roomId, stay.checkIn, stay.checkOut, stay.guests]);

  useEffect(() => {
    loadRoom();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadRoom]);

  const similarRequestRef = useRef(0);
  const loadSimilar = useCallback(async () => {
    const requestId = ++similarRequestRef.current;
    const validation = validateStay({ ...stay, maxGuests: 20 });
    if (Object.keys(validation).length) {
      setSimilar({ status: "empty", rooms: [] });
      return;
    }
    setSimilar((current) => ({ ...current, status: "loading" }));
    try {
      const result = await api.rooms.similar(roomId, {
        checkIn: stay.checkIn, checkOut: stay.checkOut, limit: 4,
      });
      if (requestId === similarRequestRef.current)
        setSimilar({ status: "success", rooms: result?.data ?? [] });
    } catch (similarError) {
      if (requestId === similarRequestRef.current)
        setSimilar({ status: "error", rooms: [], message: getErrorMessage(similarError) });
    }
  }, [roomId, stay.checkIn, stay.checkOut, stay.guests]);

  useEffect(() => {
    loadSimilar();
    return () => { similarRequestRef.current += 1; };
  }, [loadSimilar]);

  const calendarRequestRef = useRef(0);
  const loadCalendar = useCallback(async () => {
    const requestId = ++calendarRequestRef.current;
    const from = todayISO();
    const to = addDays(from, CALENDAR_DAYS);
    setCalendar({ status: "loading", dates: [], from, to });
    try {
      const result = await api.rooms.unavailableDates(roomId, { from, to });
      if (requestId !== calendarRequestRef.current) return;
      setCalendar({
        status: "success",
        dates: result?.unavailableDates ?? [],
        from,
        to,
      });
    } catch {
      if (requestId !== calendarRequestRef.current) return;
      setCalendar({ status: "error", dates: [], from, to });
    }
  }, [roomId]);

  useEffect(() => {
    loadCalendar();
    return () => {
      calendarRequestRef.current += 1;
    };
  }, [loadCalendar]);

  const checkoutQuery = useMemo(
    () =>
      new URLSearchParams({
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        guests: String(stay.guests),
      }).toString(),
    [stay],
  );

  const bookedRanges = availability.bookedRanges ?? [];
  const hasRangeConflict = bookedRanges.some((range) =>
    rangesOverlap(stay.checkIn, stay.checkOut, range.checkIn, range.checkOut),
  );
  const isUnavailable =
    room?.isBookable === false ||
    room?.stay?.available === false ||
    hasRangeConflict;

  const update = (event) => {
    const { name, value } = event.target;
    setStay((current) => ({
      ...current,
      [name]: name === "guests" ? Number(value) : value,
    }));
    setErrors((current) => ({
      ...current,
      [name]: undefined,
      availability: undefined,
    }));
  };

  const continueToCheckout = (event) => {
    event.preventDefault();
    const nextErrors = validateStay({
      ...stay,
      maxGuests: Math.min(Number(room.capacity) || 20, 20),
    });
    if (isUnavailable)
      nextErrors.availability =
        "Phòng không còn trống trong toàn bộ khoảng ngày đã chọn.";
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length)
      navigate(`/checkout/${room.id}?${checkoutQuery}`);
  };

  if (status === "loading")
    return (
      <div className="page-state-wrap">
        <LoadingState label="Đang mở cửa phòng…" />
      </div>
    );
  if (status === "error")
    return (
      <div className="page-state-wrap">
        <ErrorState message={error} onRetry={loadRoom} />
      </div>
    );

  const amenities = Array.isArray(room.amenities) ? room.amenities : [];
  const unavailableDates = availability.unavailableDates ?? [];
  const detailSearch = `?${checkoutQuery}`;
  const alternativeIds = new Set(alternatives.map((candidate) => candidate.id));
  const similarRooms = similar.rooms.filter((candidate) => candidate.id !== room.id && !alternativeIds.has(candidate.id)).slice(0, 4);

  return (
    <div className="page room-detail-page">
      <div className="container room-detail__breadcrumb">
        <Link to={`/rooms?${checkoutQuery}`}>
          <ChevronLeft size={17} /> Quay lại danh sách phòng
        </Link>
      </div>
      <section className="container room-detail__hero">
        <RoomMediaGallery room={room} />
        <div className="room-detail__intro">
          <div>
            <span className="eyebrow">
              Phòng {room.roomNumber || "—"}
              {room.floor !== undefined ? ` · Tầng ${room.floor}` : ""}
            </span>
            <h1>{room.name}</h1>
            <p>{room.description || "Thông tin mô tả đang được cập nhật."}</p>
          </div>
          <div className="room-detail__rate">
            <strong>{formatCurrency(room.pricePerNight)}</strong>
            <span>/ đêm</span>
          </div>
          <CompareButton room={room} />
          <RoomSaveButton room={room} />
          {recentlyViewedError && <p role="alert">{recentlyViewedError}</p>}
        </div>
        <div className="room-detail__quick-facts">
          <span>
            <UsersRound /> <strong>{room.capacity} khách</strong>
          </span>
          <span>
            <Maximize2 /> <strong>{room.size ?? "—"} m²</strong>
          </span>
          <span>
            <BedDouble /> <strong>{room.bed || "Đang cập nhật"}</strong>
          </span>
          <span>
            <ShieldCheck /> <strong>Backend xác nhận khi đặt</strong>
          </span>
        </div>
      </section>

      <section className="container room-detail__body">
        <div className="room-detail__content">
          <div className="content-block">
            <span className="eyebrow">Tiện nghi trong phòng</span>
            <h2>Mọi thứ bạn cần để thật sự nghỉ ngơi.</h2>
            {amenities.length > 0 ? (
              <div className="amenities-grid">
                {amenities.map((amenity, index) => {
                  const Icon = amenityIcons[index % amenityIcons.length];
                  return (
                    <span key={amenity}>
                      <Icon size={19} /> {amenity}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p>Danh sách tiện nghi đang được cập nhật.</p>
            )}
          </div>

          <div className="content-block availability-block">
            <span className="eyebrow">Tình trạng theo ngày</span>
            <h2>
              {refreshing
                ? "Đang kiểm tra khoảng ngày…"
                : isUnavailable
                  ? "Khoảng ngày này đã kín."
                  : "Khoảng ngày hiện đang còn trống."}
            </h2>
            <p>
              CloudStay kiểm tra cả khoảng lưu trú theo quy ước [ngày nhận, ngày
              trả). Input ngày của trình duyệt không khóa từng ngày kín riêng
              lẻ.
            </p>
            {unavailableDates.length > 0 && (
              <div className="date-chips" aria-label="Các ngày đã kín">
                {unavailableDates.slice(0, 8).map((date) => (
                  <span key={date}>{formatDateVN(date)}</span>
                ))}
                {unavailableDates.length > 8 && (
                  <span>+{unavailableDates.length - 8} ngày</span>
                )}
              </div>
            )}
            <AvailabilityCalendar
              status={calendar.status}
              unavailableDates={calendar.dates}
              from={calendar.from}
              to={calendar.to}
              today={todayISO()}
              checkIn={stay.checkIn}
              checkOut={stay.checkOut}
              onRetry={loadCalendar}
            />
            {availabilityWarning && (
              <p className="inline-notice inline-notice--warning">
                {availabilityWarning}
              </p>
            )}
          </div>

          <div className="content-block policies">
            <span className="eyebrow">Thông tin lưu trú</span>
            <h2>Một vài điều cần biết.</h2>
            <div className="policy-grid">
              <div>
                <strong>Nhận & trả phòng</strong>
                <p>
                  Nhận phòng từ 14:00. Trả phòng trước 12:00 ngày khởi hành.
                </p>
              </div>
              <div>
                <strong>Chính sách hủy</strong>
                <p>
                  {isMockMode
                    ? "Bản demo áp dụng quy tắc hủy mô phỏng."
                    : "Khách có thể hủy đến 14:00 ngày trước ngày nhận phòng; backend quyết định cuối cùng."}
                </p>
              </div>
              <div>
                <strong>Khoảng ngày</strong>
                <p>
                  Ngày trả phòng không tính là đêm lưu trú — áp dụng quy ước
                  [nhận, trả).
                </p>
              </div>
              <div>
                <strong>Giá phòng</strong>
                <p>
                  Giá trên giao diện là ước tính; giá cuối cùng đến từ hệ thống
                  đặt phòng.
                </p>
              </div>
            </div>
          </div>

          <RoomReviews roomId={roomId} />

          {isUnavailable && alternatives.length > 0 && (
            <div className="content-block">
              <span className="eyebrow">Phòng thay thế</span>
              <h2>Còn trống trong cùng khoảng ngày.</h2>
              <div className="room-grid room-grid--results">
                {alternatives.slice(0, 3).map((alternative) => (
                  <RoomCard
                    room={alternative}
                    key={alternative.id}
                    search={detailSearch}
                  />
                ))}
              </div>
            </div>
          )}

          {similar.status === "loading" && <div className="content-block" aria-live="polite"><p>Đang tải các phòng tương tự…</p></div>}
          {similar.status === "error" && <div className="content-block" role="status"><p>Chưa tải được phòng tương tự. <button className="text-link" type="button" onClick={loadSimilar}>Thử lại</button></p></div>}
          {similar.status === "success" && similarRooms.length > 0 && <div className="content-block" aria-label="Phòng tương tự">
            <span className="eyebrow">Có thể bạn cũng thích</span><h2>Phòng tương tự</h2>
            <div className="room-grid room-grid--results">{similarRooms.map((candidate) => <RoomCard room={candidate} key={candidate.id} search={detailSearch} />)}</div>
          </div>}
        </div>

        <aside className="booking-panel">
          <span className="eyebrow">Chọn kỳ nghỉ</span>
          <h2>Giữ phòng của bạn</h2>
          <form onSubmit={continueToCheckout} noValidate>
            <div className="form-grid form-grid--two">
              <label>
                Nhận phòng
                <input
                  type="date"
                  name="checkIn"
                  min={todayISO()}
                  value={stay.checkIn}
                  onChange={update}
                  aria-invalid={Boolean(errors.checkIn)}
                />
                <FieldError>{errors.checkIn}</FieldError>
              </label>
              <label>
                Trả phòng
                <input
                  type="date"
                  name="checkOut"
                  min={stay.checkIn || todayISO()}
                  value={stay.checkOut}
                  onChange={update}
                  aria-invalid={Boolean(errors.checkOut)}
                />
                <FieldError>{errors.checkOut}</FieldError>
              </label>
            </div>
            <label>
              Số khách
              <select
                name="guests"
                value={stay.guests}
                onChange={update}
                aria-invalid={Boolean(errors.guests)}
              >
                {Array.from(
                  { length: Math.min(Number(room.capacity) || 20, 20) },
                  (_, index) => index + 1,
                ).map((count) => (
                  <option key={count} value={count}>
                    {count} khách
                  </option>
                ))}
              </select>
              <FieldError>{errors.guests}</FieldError>
            </label>
            <PriceSummary
              room={room}
              checkIn={stay.checkIn}
              checkOut={stay.checkOut}
            />
            {errors.availability && (
              <div className="form-alert form-alert--error" role="alert">
                {errors.availability}
              </div>
            )}
            <button
              className="button button--copper button--full"
              type="submit"
              disabled={refreshing || isUnavailable}
            >
              {refreshing
                ? "Đang kiểm tra…"
                : isUnavailable
                  ? "Khoảng ngày đã kín"
                  : "Tiếp tục đặt phòng"}
            </button>
            <p className="booking-panel__assurance">
              <Check size={15} /> Bạn chưa bị tính phí ở bước này.
            </p>
          </form>
        </aside>
      </section>
    </div>
  );
}
