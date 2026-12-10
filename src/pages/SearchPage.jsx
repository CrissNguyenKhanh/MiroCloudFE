import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { getErrorMessage } from '../api/errors';
import { ROOM_TYPES } from '../data/mockData';
import RoomCard from '../components/rooms/RoomCard';
import CompareButton from '../components/rooms/CompareButton';
import SearchForm from '../components/rooms/SearchForm';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States';
import { formatCurrency, getDefaultStayRange } from '../utils/date';

const PAGE_SIZE = 9;
const MAX_AMENITIES = 10;

const PRICE_OPTIONS = [
{ value: '', get label() {return commerceI18n.t("commerce:md4160716c8");} },
{ value: '1500000', get label() {return commerceI18n.t("commerce:me8cbbf2736", { value0: formatCurrency(1500000) });} },
{ value: '2200000', get label() {return commerceI18n.t("commerce:me8cbbf2736", { value0: formatCurrency(2200000) });} },
{ value: '3000000', get label() {return commerceI18n.t("commerce:me8cbbf2736", { value0: formatCurrency(3000000) });} },
{ value: '4000000', get label() {return commerceI18n.t("commerce:me8cbbf2736", { value0: formatCurrency(4000000) });} }];


function readNumber(value, fallback) {
  if (value === null || value === '') return fallback;
  return Number(value);
}

function readPage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export default function SearchPage() {
  useCommerceTranslation("commerce");
  const defaults = getDefaultStayRange();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const searchValues = useMemo(() => ({
    checkIn: searchParams.get('checkIn') || defaults.checkIn,
    checkOut: searchParams.get('checkOut') || defaults.checkOut,
    guests: readNumber(searchParams.get('guests'), 2),
    type: searchParams.get('type') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    amenities: searchParams.get('amenities') || '',
    page: readPage(searchParams.get('page')),
  }), [paramsKey, defaults.checkIn, defaults.checkOut])
  const selectedAmenities = useMemo(
    () => searchValues.amenities.split(',').filter(Boolean),
    [searchValues.amenities],
  )

  const [rooms, setRooms] = useState([])
  const [meta, setMeta] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [mobileFilters, setMobileFilters] = useState(false)
  const [amenityOptions, setAmenityOptions] = useState([])
  const requestIdRef = useRef(0)

  // Danh sách tiện nghi chỉ để dựng bộ lọc: lỗi thì ẩn nhóm lọc, không chặn tìm phòng.
  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => api.rooms.amenities())
      .then((list) => { if (active) setAmenityOptions(Array.isArray(list) ? list : []) })
      .catch(() => { if (active) setAmenityOptions([]) })
    return () => { active = false }
  }, [])

  const loadRooms = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    setError('');
    try {
      const result = await api.rooms.search({ ...searchValues, limit: PAGE_SIZE });
      if (requestId !== requestIdRef.current) return;
      setRooms(result.data);
      setMeta(result.meta);
      setStatus('success');
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      setError(getErrorMessage(loadError));
      setStatus('error');
    }
  }, [
    searchValues.checkIn,
    searchValues.checkOut,
    searchValues.guests,
    searchValues.type,
    searchValues.maxPrice,
    searchValues.amenities,
    searchValues.page,
  ])

  useEffect(() => {
    loadRooms();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadRooms]);

  // Đổi trang thì cuộn lại đầu danh sách (không cuộn ở lần hiển thị đầu tiên).
  const resultsRef = useRef(null)
  const previousPageRef = useRef(null)
  useEffect(() => {
    if (previousPageRef.current !== null && previousPageRef.current !== searchValues.page) {
      resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }
    previousPageRef.current = searchValues.page
  }, [searchValues.page])

  const updateParams = (updates, { resetPage = false } = {}) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === '' || value === undefined || value === null) next.delete(key);else
      next.set(key, String(value));
    });
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const updateStay = (values) => updateParams(values, { resetPage: true })
  const updateFilter = (key, value) => updateParams({ [key]: value }, { resetPage: true })
  const toggleAmenity = (name) => {
    const next = selectedAmenities.includes(name)
      ? selectedAmenities.filter((item) => item !== name)
      : [...selectedAmenities, name]
    updateFilter('amenities', next.join(','))
  }

  const clearFilters = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('type')
    next.delete('maxPrice')
    next.delete('amenities')
    next.delete('page')
    setSearchParams(next)
  }

  const detailQuery = `?${new URLSearchParams({
    checkIn: searchValues.checkIn,
    checkOut: searchValues.checkOut,
    guests: String(searchValues.guests)
  })}`;
  const total = Number(meta?.total);
  const hasKnownTotal = Number.isFinite(total) && total >= 0;
  const resultCount = hasKnownTotal ? total : rooms.length;
  const totalPages = hasKnownTotal ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const hasPrevious = searchValues.page > 1;
  const hasNext = hasKnownTotal ?
  searchValues.page * PAGE_SIZE < total :
  rooms.length === PAGE_SIZE;

  return (
    <div className="page page--soft">
      <section className="search-page__top">
        <div className="container">
          <span className="eyebrow">{commerceI18n.t("commerce:m24dbac4207")}</span>
          <h1>{commerceI18n.t("commerce:meac30b80b1")}</h1>
          <SearchForm compact initialValues={searchValues} onSearch={updateStay} />
        </div>
      </section>

      <section className="section section--search-results" ref={resultsRef}>
        <div className="container">
          <div className="results-toolbar">
            <div>
              <span className="eyebrow">{commerceI18n.t("commerce:ma5eab8da89")}</span>
              <h2>{status === 'success' ? commerceI18n.t("commerce:mab98429ddd", { value0: resultCount }) : commerceI18n.t("commerce:m7369af8661")}</h2>
            </div>
            <button className="button button--outline filters-toggle" type="button" onClick={() => setMobileFilters(true)}>
              <SlidersHorizontal size={17} />{" "}{commerceI18n.t("commerce:m75051abc1e")}{" "}
            </button>
          </div>

          <div className="results-layout">
            <aside className={`filters-panel${mobileFilters ? ' filters-panel--open' : ''}`} aria-label={commerceI18n.t("commerce:md582cc5cbe")}>
              <div className="filters-panel__header">
                <h2>{commerceI18n.t("commerce:m75051abc1e")}</h2>
                <button className="icon-button" type="button" onClick={() => setMobileFilters(false)} aria-label={commerceI18n.t("commerce:m399f81c3c0")}><X /></button>
              </div>
              <div className="filter-group">
                <label htmlFor="room-type">{commerceI18n.t("commerce:md60e593cf7")}</label>
                <select id="room-type" value={searchValues.type} onChange={(event) => updateFilter('type', event.target.value)}>
                  <option value="">{commerceI18n.t("commerce:ma2822d88a4")}</option>
                  {ROOM_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label htmlFor="max-price">{commerceI18n.t("commerce:m21f55faef9")}</label>
                <select id="max-price" value={searchValues.maxPrice} onChange={(event) => updateFilter('maxPrice', event.target.value)}>
                  {PRICE_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                </select>
              </div>
              {amenityOptions.length > 0 && (
                <fieldset className="filter-group filter-group--amenities">
                  <legend>Tiện nghi</legend>
                  {amenityOptions.map((name) => {
                    const checked = selectedAmenities.includes(name)
                    return (
                      <label className="amenity-option" key={name}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && selectedAmenities.length >= MAX_AMENITIES}
                          onChange={() => toggleAmenity(name)}
                        />
                        <span>{name}</span>
                      </label>
                    )
                  })}
                </fieldset>
              )}
              <button className="text-button" type="button" onClick={clearFilters}>Xóa bộ lọc</button>
              <div className="filters-panel__note">
                <strong>{commerceI18n.t("commerce:m703ca08183")}</strong>
                <p>{commerceI18n.t("commerce:m21560937d8")}</p>
              </div>
            </aside>

            <div className="results-content">
              {status === 'loading' && <LoadingState label={commerceI18n.t("commerce:m16ed188f42")} />}
              {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
              {status === 'success' && rooms.length === 0 &&
              <EmptyState
                title={hasPrevious ? commerceI18n.t("commerce:madcdef47da") : commerceI18n.t("commerce:m56ca8817db")}
                message={hasPrevious ? commerceI18n.t("commerce:m9e16b1160f") : commerceI18n.t("commerce:m89d5f3b36b")}
                action={hasPrevious ?
                <button type="button" className="button button--navy" onClick={() => updateParams({ page: searchValues.page - 1 })}>{commerceI18n.t("commerce:md676ae2541")}</button> :
                <button type="button" className="button button--navy" onClick={clearFilters}>{commerceI18n.t("commerce:m91b03fb2c5")}</button>} />

              }
              {status === 'success' && rooms.length > 0 &&
              <>
                  <div className="room-grid room-grid--results">
                    {rooms.map((room) => <RoomCard room={room} key={room.id} search={detailQuery} actions={<CompareButton room={room} />} />)}
                  </div>
                  {(hasPrevious || hasNext) &&
                <nav className="pagination" aria-label={commerceI18n.t("commerce:m7faae2c22a")}>
                      <button className="button button--outline" type="button" disabled={!hasPrevious} onClick={() => updateParams({ page: searchValues.page - 1 })}>
                        <ChevronLeft size={17} />{" "}{commerceI18n.t("commerce:md676ae2541")}{" "}
                  </button>
                      <span>{commerceI18n.t("commerce:maec1223afa")}{" "}{searchValues.page}{totalPages ? " / " + totalPages : ""}</span>
                      <button className="button button--outline" type="button" disabled={!hasNext} onClick={() => updateParams({ page: searchValues.page + 1 })}>{" "}{commerceI18n.t("commerce:m48201dec5b")}{" "}
                    <ChevronRight size={17} />
                      </button>
                    </nav>
                }
                </>
              }
            </div>
          </div>
        </div>
      </section>
    </div>);

}
