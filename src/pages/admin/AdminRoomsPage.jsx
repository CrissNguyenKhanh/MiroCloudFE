import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Images, Plus, Search, ToggleLeft, ToggleRight, X } from 'lucide-react';
import { api } from '../../api';
import { getErrorMessage } from '../../api/errors';
import { ROOM_TYPES } from '../../data/mockData';
import { EmptyState, ErrorState, FieldError, LoadingState } from '../../components/common/States';
import AdminMediaManager from '../../components/media/AdminMediaManager';
import { useToast } from '../../contexts/ToastContext';
import useDialogAccessibility from '../../hooks/useDialogAccessibility';
import { formatCurrency } from '../../utils/date';
import '../../styles/amenity-editor.css';

const emptyForm = {
  name: '', roomNumber: '', type: 'deluxe', pricePerNight: 1500000, capacity: 2,
  size: 32, floor: 1, bed: '1 giường King', view: 'Thành phố', description: '', amenities: ['Wi-Fi tốc độ cao', 'Smart TV']
};

export default function AdminRoomsPage() {
  useCommerceTranslation("commerce");
  const [rooms, setRooms] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [mediaRoom, setMediaRoom] = useState(null);
  const [amenityDraft, setAmenityDraft] = useState('');
  const [amenitySuggestions, setAmenitySuggestions] = useState([]);
  const { showToast } = useToast();
  const roomFormRef = useDialogAccessibility({
    open: formOpen,
    onClose: () => setFormOpen(false),
    closeDisabled: saving
  });

  const loadRooms = useCallback(async () => {
    setStatus('loading');
    try {
      const result = await api.rooms.adminList();
      setRooms(result.data);
      setStatus('success');
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus('error');
    }
  }, []);

  useEffect(() => {loadRooms();}, [loadRooms]);
  useEffect(() => {api.amenities?.list?.().then((result) => setAmenitySuggestions(result?.data ?? [])).catch(() => setAmenitySuggestions([]));}, []);

  const filtered = useMemo(() => rooms.filter((room) => {
    const matchesQuery = [room.name, room.roomNumber, room.type].join(' ').toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? room.isBookable : !room.isBookable);
    return matchesQuery && matchesStatus;
  }), [query, rooms, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormErrors({});
    setAmenityDraft('');
    setFormOpen(true);
  };

  const openEdit = (room) => {
    setEditingId(room.id);
    setForm({
      name: room.name ?? '', roomNumber: room.roomNumber ?? '', type: room.type ?? 'deluxe', pricePerNight: room.pricePerNight ?? '',
      capacity: room.capacity ?? '', size: room.size ?? '', floor: room.floor ?? '', bed: room.bed ?? '', view: room.view ?? '',
      description: room.description ?? '', amenities: [...(room.amenities ?? [])],
      featured: Boolean(room.featured), active: room.isBookable !== false, palette: room.palette ?? []
    });
    setFormErrors({});
    setAmenityDraft('');
    setFormOpen(true);
  };

  const update = (event) => {
    const { name, value, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'number' ? value === '' ? '' : Number(value) : value }));
    setFormErrors((current) => ({ ...current, [name]: undefined }));
  };

  const addAmenities = (raw = amenityDraft) => {
    const tokens = String(raw).split(',').map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean);
    setForm((current) => {
      const next = [...current.amenities];
      for (const item of tokens) if (!next.some((existing) => existing.toLocaleLowerCase('vi') === item.toLocaleLowerCase('vi'))) next.push(item);
      return { ...current, amenities: next };
    });
    setAmenityDraft('');
    setFormErrors((current) => ({ ...current, amenities: undefined }));
  };

  const save = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length > 100) nextErrors.name = commerceI18n.t("commerce:m1b31772594");
    if (form.roomNumber.trim().length > 20) nextErrors.roomNumber = commerceI18n.t("commerce:m9ca3bb068e");
    if (form.type.trim().length > 50) nextErrors.type = commerceI18n.t("commerce:m692b7154c3");
    if (!Number.isInteger(form.pricePerNight) || form.pricePerNight < 0 || form.pricePerNight > 1_000_000_000) nextErrors.pricePerNight = commerceI18n.t("commerce:m089d0bdc33");
    if (form.capacity > 1000) nextErrors.capacity = commerceI18n.t("commerce:m4c2dace3f8");
    if (form.size !== '' && (!Number.isInteger(form.size) || form.size < 1 || form.size > 10000)) nextErrors.size = commerceI18n.t("commerce:m1d8748c952");
    if (form.floor !== '' && (!Number.isInteger(form.floor) || form.floor < 0 || form.floor > 200)) nextErrors.floor = commerceI18n.t("commerce:m54bbb12397");
    if (form.bed.length > 100) nextErrors.bed = commerceI18n.t("commerce:m7b7d5f53c6");
    if (form.view.length > 100) nextErrors.view = commerceI18n.t("commerce:mfccfb39fd5");
    if (form.description.length > 2000) nextErrors.description = commerceI18n.t("commerce:m56b700471f");
    const amenities = form.amenities.map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (amenities.length > 100 || amenities.some((item) => item.length > 100)) nextErrors.amenities = commerceI18n.t("commerce:mc06246de99");
    if (!form.name.trim()) nextErrors.name = commerceI18n.t("commerce:m24150daede");
    if (form.name.trim().length < 2) nextErrors.name = commerceI18n.t("commerce:m9e169728c8");
    if (!form.roomNumber.trim()) nextErrors.roomNumber = commerceI18n.t("commerce:m662cfdfccd");
    if (!Number.isInteger(form.capacity) || form.capacity < 1) nextErrors.capacity = commerceI18n.t("commerce:mf83d534103");
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    const payload = {
      name: form.name,
      roomNumber: form.roomNumber,
      type: form.type,
      pricePerNight: form.pricePerNight,
      capacity: form.capacity,
      size: form.size === '' ? undefined : form.size,
      floor: form.floor === '' ? undefined : form.floor,
      bed: form.bed,
      view: form.view,
      description: form.description,
      featured: Boolean(form.featured),
      active: form.active !== false,
      palette: form.palette ?? [],
      amenities
    };
    try {
      if (editingId) {
        const updated = await api.rooms.update(editingId, payload);
        setRooms((current) => current.map((room) => room.id === editingId ? updated : room));
        showToast(commerceI18n.t("commerce:m70b00f0158"));
      } else {
        const created = await api.rooms.create(payload);
        setRooms((current) => [...current, created]);
        showToast(commerceI18n.t("commerce:m08bf18c235"));
      }
      setFormOpen(false);
    } catch (saveError) {
      if (saveError.details) setFormErrors(saveError.details);
      showToast(getErrorMessage(saveError), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (room) => {
    try {
      if (room.isBookable) {
        const futureBookings = await api.rooms.futureBookings(room.id);
        if (futureBookings.length > 0) {
          const details = futureBookings.slice(0, 5).map((booking) => `${booking.bookingCode}: ${booking.checkInDate} – ${booking.checkOutDate}`).join('\n');
          const remaining = futureBookings.length > 5 ? commerceI18n.t("commerce:mf97f6f57e9", { value0: futureBookings.length - 5 }) : '';
          if (!window.confirm(commerceI18n.t("commerce:m883c14188a", { value0: futureBookings.length, value1: details, value2: remaining }))) return;
        }
      }
      const updated = await api.rooms.toggleBookable(room.id, !room.isBookable);
      setRooms((current) => current.map((item) => item.id === room.id ? updated : item));
      showToast(updated.isBookable ? commerceI18n.t("commerce:m072ff33f50") : commerceI18n.t("commerce:m80d0f83164")

      );
    } catch (toggleError) {
      showToast(getErrorMessage(toggleError), 'error');
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page__header admin-page__header--actions">
        <div><span className="eyebrow">Room inventory</span><h1>{commerceI18n.t("commerce:mb8449ceb0f")}</h1><p>{commerceI18n.t("commerce:m85241ed2ff")}</p></div>
        <button className="button button--copper" type="button" onClick={openCreate}><Plus />{" "}{commerceI18n.t("commerce:m5e8b0df630")}</button>
      </header>

      <div className="admin-toolbar">
        <label className="search-input"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={commerceI18n.t("commerce:m3eb1bb6198")} aria-label={commerceI18n.t("commerce:m731717b0e5")} /></label>
        <label>{commerceI18n.t("commerce:mfa369313d3")}<select aria-label="Room status filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">{commerceI18n.t("commerce:mf7a578dcbd")}</option><option value="active">{commerceI18n.t("commerce:m0067953f6f")}</option><option value="inactive">{commerceI18n.t("commerce:mcf1bea79ba")}</option></select></label>
        <span>{filtered.length} / {rooms.length}{" "}{commerceI18n.t("commerce:m86f6edbb7e")}</span>
      </div>

      {status === 'loading' && <LoadingState label={commerceI18n.t("commerce:m606d508b30")} />}
      {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
      {status === 'success' && rooms.length === 0 && <EmptyState title={commerceI18n.t("commerce:m886c579409")} message={commerceI18n.t("commerce:mdfd19cfb7e")} />}
      {status === 'success' && rooms.length > 0 && filtered.length === 0 && <EmptyState title={commerceI18n.t("commerce:m19154890b6")} message={commerceI18n.t("commerce:m7286bb51a2")} />}
      {status === 'success' && filtered.length > 0 &&
      <div className="admin-panel admin-panel--flush">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>{commerceI18n.t("commerce:m736517a901")}</th><th>{commerceI18n.t("commerce:m1364c07fb4")}</th><th>{commerceI18n.t("commerce:m8fcc26d9be")}</th><th>{commerceI18n.t("commerce:m516a605afe")}</th><th>{commerceI18n.t("commerce:me03c1401e3")}</th><th><span className="sr-only">{commerceI18n.t("commerce:mfed024b82c")}</span></th></tr></thead>
              <tbody>
                {filtered.map((room) =>
              <tr key={room.id}>
                    <td><div className="room-table-name"><span style={{ background: room.palette?.[0] }} /> <div><strong>{room.name}</strong><small>{commerceI18n.t("commerce:m736517a901")}{" "}{room.roomNumber}{" "}{commerceI18n.t("commerce:m0561782535")}{" "}{room.floor}</small></div></div></td>
                    <td className="capitalize">{room.type}</td>
                    <td>{room.capacity}{" "}{commerceI18n.t("commerce:m5682784510")}</td>
                    <td>{formatCurrency(room.pricePerNight)}</td>
                    <td><span className={`availability-pill${room.isBookable ? ' availability-pill--on' : ''}`}>{room.isBookable ? commerceI18n.t("commerce:m0067953f6f") : commerceI18n.t("commerce:mcf1bea79ba")}</span></td>
                    <td><div className="table-actions"><button type="button" onClick={() => setMediaRoom(room)} aria-label={commerceI18n.t("commerce:m145703cd9e", { value0: room.name })}><Images /></button><button type="button" onClick={() => openEdit(room)} aria-label={commerceI18n.t("commerce:mc6dad1e2cf", { value0: room.name })}><Edit3 /></button><button type="button" onClick={() => toggle(room)} aria-label={room.isBookable ? commerceI18n.t("commerce:m6f92e64db3", { value0: room.name }) : commerceI18n.t("commerce:ma63684ac01", { value0: room.name })}>{room.isBookable ? <ToggleRight /> : <ToggleLeft />}</button></div></td>
                  </tr>
              )}
              </tbody>
            </table>
          </div>
        </div>
      }

      {formOpen &&
      <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && setFormOpen(false)}>
          <section ref={roomFormRef} tabIndex={-1} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="room-form-title">
            <div className="admin-modal__header"><div><span className="eyebrow">{editingId ? commerceI18n.t("commerce:mb59e6523fc") : commerceI18n.t("commerce:m130d760c9f")}</span><h2 id="room-form-title">{editingId ? commerceI18n.t("commerce:m2650d3586c") : commerceI18n.t("commerce:m5e8b0df630")}</h2></div><button className="icon-button" type="button" onClick={() => setFormOpen(false)} aria-label={commerceI18n.t("commerce:md2b73ab2ad")} disabled={saving}><X /></button></div>
            <form className="stack-form" onSubmit={save} noValidate>
              <div className="form-grid form-grid--two">
                <label>{commerceI18n.t("commerce:mec36429c34")}<input name="name" maxLength={100} value={form.name} onChange={update} /><FieldError>{formErrors.name}</FieldError></label>
                <label>{commerceI18n.t("commerce:m69cd9ab7a9")}<input name="roomNumber" maxLength={20} value={form.roomNumber} onChange={update} /><FieldError>{formErrors.roomNumber}</FieldError></label>
                <label>{commerceI18n.t("commerce:md60e593cf7")}<select name="type" value={form.type} onChange={update}>{ROOM_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}</select><FieldError>{formErrors.type}</FieldError></label>
                <label>{commerceI18n.t("commerce:m21f55faef9")}<input type="number" min="0" max="1000000000" step="1" name="pricePerNight" value={form.pricePerNight} onChange={update} /><FieldError>{formErrors.pricePerNight}</FieldError></label>
                <label>{commerceI18n.t("commerce:m8fcc26d9be")}<input type="number" min="1" max="1000" name="capacity" value={form.capacity} onChange={update} /><FieldError>{formErrors.capacity}</FieldError></label>
                <label>{commerceI18n.t("commerce:m02fcac2d9c")}<input type="number" min="1" max="10000" name="size" value={form.size} onChange={update} /><FieldError>{formErrors.size}</FieldError></label>
                <label>{commerceI18n.t("commerce:mfb14b79ffe")}<input type="number" min="0" max="200" name="floor" value={form.floor} onChange={update} /><FieldError>{formErrors.floor}</FieldError></label>
                <label>{commerceI18n.t("commerce:mfd86362f6c")}<input name="bed" maxLength={100} value={form.bed} onChange={update} /><FieldError>{formErrors.bed}</FieldError></label>
              </div>
              <label>{commerceI18n.t("commerce:m8579fd48f1")}<input name="view" maxLength={100} value={form.view} onChange={update} /><FieldError>{formErrors.view}</FieldError></label>
              <div className="amenity-editor"><label htmlFor="amenity-entry">{commerceI18n.t("commerce:m523692796e")}</label><div className="amenity-entry"><input id="amenity-entry" value={amenityDraft} maxLength={100} onChange={(event) => setAmenityDraft(event.target.value)} onKeyDown={(event) => {if (event.key === 'Enter' || event.key === ',') {event.preventDefault();addAmenities();}}} placeholder={commerceI18n.t("commerce:md727c7385f")} /><button type="button" className="button button--ghost" onClick={() => addAmenities()} disabled={!amenityDraft.trim()}>{commerceI18n.t("commerce:mcc88682f18")}</button></div>
                {form.amenities.length > 0 && <div className="amenity-tags">{form.amenities.map((amenity, index) => <span className="amenity-tag" key={`${amenity}-${index}`}>{amenity}<button type="button" aria-label={commerceI18n.t("commerce:m98d78cb532", { value0: amenity })} onClick={() => setForm((current) => ({ ...current, amenities: current.amenities.filter((_, itemIndex) => itemIndex !== index) }))}>{commerceI18n.t("commerce:m67fba2f357")}</button></span>)}</div>}
                {amenitySuggestions.length > 0 && <div className="amenity-suggestions"><small>{commerceI18n.t("commerce:md36fd8ec1f")}</small>{amenitySuggestions.filter((item) => !form.amenities.some((amenity) => amenity.toLocaleLowerCase('vi') === item.name.toLocaleLowerCase('vi'))).slice(0, 8).map((item) => <button type="button" key={item.name} onClick={() => addAmenities(item.name)}>{item.name} <small>{item.roomCount}</small></button>)}</div>}
                <FieldError>{formErrors.amenities}</FieldError></div>
              <label>{commerceI18n.t("commerce:m7ee34367c0")}<textarea rows="3" maxLength={2000} name="description" value={form.description} onChange={update} /><FieldError>{formErrors.description}</FieldError></label>
              <div className="admin-modal__actions"><button type="button" className="button button--ghost" onClick={() => setFormOpen(false)} disabled={saving}>{commerceI18n.t("commerce:m34ca764caf")}</button><button className="button button--navy" type="submit" disabled={saving}>{saving ? commerceI18n.t("commerce:mb98712c006") : commerceI18n.t("commerce:m8009044864")}</button></div>
            </form>
          </section>
        </div>
      }
      {mediaRoom && <AdminMediaManager room={mediaRoom} onClose={() => setMediaRoom(null)} />}
    </div>);

}
