import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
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
  Wifi } from
"lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams } from
"react-router-dom";
import { api, isMockMode } from "../api";
import { getErrorMessage } from "../api/errors";
import PriceSummary from "../components/bookings/PriceSummary";
import {
  ErrorState,
  FieldError,
  LoadingState } from
"../components/common/States";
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
  validateStay } from
"../utils/date";

const amenityIcons = [Wifi, Coffee, Bath, Sparkles];
const CALENDAR_DAYS = 90;

function readGuests(value) {
  if (value === null || value === "") return 2;
  return Number(value);
}

export default function RoomDetailPage() {
  useCommerceTranslation("commerce");
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const defaults = getDefaultStayRange();
  const [room, setRoom] = useState(null);
  const [availability, setAvailability] = useState({
    unavailableDates: [],
    bookedRanges: []
  });
  const [calendar, setCalendar] = useState({
    status: "loading",
    dates: [],
    from: "",
    to: ""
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
    guests: readGuests(searchParams.get("guests"))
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
    const detailFilters = canCheckStay ?
    { checkIn: stay.checkIn, checkOut: stay.checkOut } :
    {};
    const requests = [api.rooms.getById(roomId, detailFilters)];

    if (canCheckStay) {
      requests.push(
        api.rooms.unavailableDates(roomId, {
          from: stay.checkIn,
          to: stay.checkOut
        }),
        api.rooms.alternatives(roomId, stay)
      );
    }

    const [detailResult, datesResult, alternativesResult] =
    await Promise.allSettled(requests);
    if (requestId !== requestIdRef.current) return;

    if (detailResult.status === "rejected") {
      setError(
        getErrorMessage(detailResult.reason, commerceI18n.t("commerce:mb5a8df1d96"))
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
        datesResult.value ?? { unavailableDates: [], bookedRanges: [] }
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
    alternativesResult?.status === "rejected")
    {
      setAvailabilityWarning(commerceI18n.t("commerce:m196a1aa45c")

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
        checkIn: stay.checkIn, checkOut: stay.checkOut, limit: 4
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
    return () => {similarRequestRef.current += 1;};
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
        to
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
      guests: String(stay.guests)
    }).toString(),
    [stay]
  );

  const bookedRanges = availability.bookedRanges ?? [];
  const hasRangeConflict = bookedRanges.some((range) =>
  rangesOverlap(stay.checkIn, stay.checkOut, range.checkIn, range.checkOut)
  );
  const isUnavailable =
  room?.isBookable === false ||
  room?.stay?.available === false ||
  hasRangeConflict;

  const update = (event) => {
    const { name, value } = event.target;
    setStay((current) => ({
      ...current,
      [name]: name === "guests" ? Number(value) : value
    }));
    setErrors((current) => ({
      ...current,
      [name]: undefined,
      availability: undefined
    }));
  };

  const continueToCheckout = (event) => {
    event.preventDefault();
    const nextErrors = validateStay({
      ...stay,
      maxGuests: Math.min(Number(room.capacity) || 20, 20)
    });
    if (isUnavailable)
    nextErrors.availability = commerceI18n.t("commerce:m523b19df38");

    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length)
    navigate(`/checkout/${room.id}?${checkoutQuery}`);
  };

  if (status === "loading")
  return (
    <div className="page-state-wrap">
        <LoadingState label={commerceI18n.t("commerce:me0df37eb65")} />
      </div>);

  if (status === "error")
  return (
    <div className="page-state-wrap">
        <ErrorState message={error} onRetry={loadRoom} />
      </div>);


  const amenities = Array.isArray(room.amenities) ? room.amenities : [];
  const unavailableDates = availability.unavailableDates ?? [];
  const detailSearch = `?${checkoutQuery}`;
  const alternativeIds = new Set(alternatives.map((candidate) => candidate.id));
  const similarRooms = similar.rooms.filter((candidate) => candidate.id !== room.id && !alternativeIds.has(candidate.id)).slice(0, 4);

  return (
    <div className="page room-detail-page">
      <div className="container room-detail__breadcrumb">
        <Link to={`/rooms?${checkoutQuery}`}>
          <ChevronLeft size={17} />{" "}{commerceI18n.t("commerce:m3c27176676")}{" "}
        </Link>
      </div>
      <section className="container room-detail__hero">
        <RoomMediaGallery room={room} />
        <div className="room-detail__intro">
          <div>
            <span className="eyebrow">{" "}{commerceI18n.t("commerce:m736517a901")}{" "}
              {room.roomNumber || "—"}
              {room.floor !== undefined ? commerceI18n.t("commerce:m0c24ee8bfc", { value0: room.floor }) : ""}
            </span>
            <h1>{room.name}</h1>
            <p>{room.description || commerceI18n.t("commerce:mc7853d4527")}</p>
          </div>
          <div className="room-detail__rate">
            <strong>{formatCurrency(room.pricePerNight)}</strong>
            <span>{commerceI18n.t("commerce:mdfa141f734")}</span>
          </div>
          <CompareButton room={room} />
          <RoomSaveButton room={room} />
          {recentlyViewedError && <p role="alert">{recentlyViewedError}</p>}
        </div>
        <div className="room-detail__quick-facts">
          <span>
            <UsersRound /> <strong>{room.capacity}{" "}{commerceI18n.t("commerce:m5682784510")}</strong>
          </span>
          <span>
            <Maximize2 /> <strong>{room.size ?? "—"} m²</strong>
          </span>
          <span>
            <BedDouble /> <strong>{room.bed || commerceI18n.t("commerce:mded74ca25e")}</strong>
          </span>
          <span>
            <ShieldCheck /> <strong>{commerceI18n.t("commerce:m0d46ca6e6a")}</strong>
          </span>
        </div>
      </section>

      <section className="container room-detail__body">
        <div className="room-detail__content">
          <div className="content-block">
            <span className="eyebrow">{commerceI18n.t("commerce:m6139fbf083")}</span>
            <h2>{commerceI18n.t("commerce:m449f4469eb")}</h2>
            {amenities.length > 0 ?
            <div className="amenities-grid">
                {amenities.map((amenity, index) => {
                const Icon = amenityIcons[index % amenityIcons.length];
                return (
                  <span key={amenity}>
                      <Icon size={19} /> {amenity}
                    </span>);

              })}
              </div> :

            <p>{commerceI18n.t("commerce:m28a76bb543")}</p>
            }
          </div>

          <div className="content-block availability-block">
            <span className="eyebrow">{commerceI18n.t("commerce:m563e8a6639")}</span>
            <h2>
              {refreshing ? commerceI18n.t("commerce:m0797a21a5b") :

              isUnavailable ? commerceI18n.t("commerce:mf5775f794a") : commerceI18n.t("commerce:m1603766ce1")

              }
            </h2>
            <p>{" "}{commerceI18n.t("commerce:m9bd5f40ad2")}{" "}



            </p>
            {unavailableDates.length > 0 &&
            <div className="date-chips" aria-label={commerceI18n.t("commerce:mc7fcf12aa6")}>
                {unavailableDates.slice(0, 8).map((date) =>
              <span key={date}>{formatDateVN(date)}</span>
              )}
                {unavailableDates.length > 8 &&
              <span>+{unavailableDates.length - 8}{" "}{commerceI18n.t("commerce:m8ccdd04078")}</span>
              }
              </div>
            }
            <AvailabilityCalendar
              status={calendar.status}
              unavailableDates={calendar.dates}
              from={calendar.from}
              to={calendar.to}
              today={todayISO()}
              checkIn={stay.checkIn}
              checkOut={stay.checkOut}
              onRetry={loadCalendar} />

            {availabilityWarning &&
            <p className="inline-notice inline-notice--warning">
                {availabilityWarning}
              </p>
            }
          </div>

          <div className="content-block policies">
            <span className="eyebrow">{commerceI18n.t("commerce:mc227b3f10c")}</span>
            <h2>{commerceI18n.t("commerce:m27d6a0a86c")}</h2>
            <div className="policy-grid">
              <div>
                <strong>{commerceI18n.t("commerce:ma724f57b60")}</strong>
                <p>{" "}{commerceI18n.t("commerce:m8c1629aca0")}{" "}

                </p>
              </div>
              <div>
                <strong>{commerceI18n.t("commerce:m7dff5e13cb")}</strong>
                <p>
                  {isMockMode ? commerceI18n.t("commerce:mc0a4e32b9c") : commerceI18n.t("commerce:ma779e6010a")

                  }
                </p>
              </div>
              <div>
                <strong>{commerceI18n.t("commerce:m40aae8345d")}</strong>
                <p>{" "}{commerceI18n.t("commerce:mb691e71d1f")}{" "}


                </p>
              </div>
              <div>
                <strong>{commerceI18n.t("commerce:mdecb4f8118")}</strong>
                <p>{" "}{commerceI18n.t("commerce:m4443db8c21")}{" "}


                </p>
              </div>
            </div>
          </div>

          <RoomReviews roomId={roomId} />

          {isUnavailable && alternatives.length > 0 &&
          <div className="content-block">
              <span className="eyebrow">{commerceI18n.t("commerce:m6cc18de9b8")}</span>
              <h2>{commerceI18n.t("commerce:m37047695e7")}</h2>
              <div className="room-grid room-grid--results">
                {alternatives.slice(0, 3).map((alternative) =>
              <RoomCard
                room={alternative}
                key={alternative.id}
                search={detailSearch} />

              )}
              </div>
            </div>
          }

          {similar.status === "loading" && <div className="content-block" aria-live="polite"><p>{commerceI18n.t("commerce:m56aff0dc03")}</p></div>}
          {similar.status === "error" && <div className="content-block" role="status"><p>{commerceI18n.t("commerce:mc830eca03d")}{" "}<button className="text-link" type="button" onClick={loadSimilar}>{commerceI18n.t("commerce:me353f2f3d3")}</button></p></div>}
          {similar.status === "success" && similarRooms.length > 0 && <div className="content-block" aria-label={commerceI18n.t("commerce:m71a0fc04da")}>
            <span className="eyebrow">{commerceI18n.t("commerce:m07bbb0c3e3")}</span><h2>{commerceI18n.t("commerce:m71a0fc04da")}</h2>
            <div className="room-grid room-grid--results">{similarRooms.map((candidate) => <RoomCard room={candidate} key={candidate.id} search={detailSearch} />)}</div>
          </div>}
        </div>

        <aside className="booking-panel">
          <span className="eyebrow">{commerceI18n.t("commerce:m996c84f928")}</span>
          <h2>{commerceI18n.t("commerce:me974e0baf8")}</h2>
          <form onSubmit={continueToCheckout} noValidate>
            <div className="form-grid form-grid--two">
              <label>{" "}{commerceI18n.t("commerce:mcb8ace7067")}{" "}

                <input
                  type="date"
                  name="checkIn"
                  min={todayISO()}
                  value={stay.checkIn}
                  onChange={update}
                  aria-invalid={Boolean(errors.checkIn)} />

                <FieldError>{errors.checkIn}</FieldError>
              </label>
              <label>{" "}{commerceI18n.t("commerce:m1a20055dec")}{" "}

                <input
                  type="date"
                  name="checkOut"
                  min={stay.checkIn || todayISO()}
                  value={stay.checkOut}
                  onChange={update}
                  aria-invalid={Boolean(errors.checkOut)} />

                <FieldError>{errors.checkOut}</FieldError>
              </label>
            </div>
            <label>{" "}{commerceI18n.t("commerce:m25d8ebb96a")}{" "}

              <select
                name="guests"
                value={stay.guests}
                onChange={update}
                aria-invalid={Boolean(errors.guests)}>

                {Array.from(
                  { length: Math.min(Number(room.capacity) || 20, 20) },
                  (_, index) => index + 1
                ).map((count) =>
                <option key={count} value={count}>
                    {count}{" "}{commerceI18n.t("commerce:m5682784510")}{" "}
                </option>
                )}
              </select>
              <FieldError>{errors.guests}</FieldError>
            </label>
            <PriceSummary
              room={room}
              checkIn={stay.checkIn}
              checkOut={stay.checkOut} />

            {errors.availability &&
            <div className="form-alert form-alert--error" role="alert">
                {errors.availability}
              </div>
            }
            <button
              className="button button--copper button--full"
              type="submit"
              disabled={refreshing || isUnavailable || room.isBookable === false}>

              {refreshing ? commerceI18n.t("commerce:m05a0307a9e") :

              room.isBookable === false ? commerceI18n.t("commerce:thachRoomClosed") : isUnavailable ? commerceI18n.t("commerce:m2b5e1a5f33") : commerceI18n.t("commerce:mc618795c37")

              }
            </button>
            <p className="booking-panel__assurance">
              <Check size={15} />{" "}{commerceI18n.t("commerce:mf54f5b7f5c")}{" "}
              {!auth?.isAuthenticated && commerceI18n.t("commerce:thachLoginNext")}
            </p>
          </form>
        </aside>
      </section>
    </div>);

}
