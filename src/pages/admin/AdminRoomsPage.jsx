import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit3, Images, Plus, Search, ToggleLeft, ToggleRight, X } from 'lucide-react'
import { api } from '../../api'
import { getErrorMessage } from '../../api/errors'
import { ROOM_TYPES } from '../../data/mockData'
import { EmptyState, ErrorState, FieldError, LoadingState } from '../../components/common/States'
import AdminMediaManager from '../../components/media/AdminMediaManager'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { formatCurrency } from '../../utils/date'
import '../../styles/amenity-editor.css'

const emptyForm = {
  name: '', roomNumber: '', type: 'deluxe', pricePerNight: 1500000, capacity: 2,
  size: 32, floor: 1, bed: '1 giường King', view: 'Thành phố', description: '', amenities: ['Wi-Fi tốc độ cao', 'Smart TV'],
}

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [mediaRoom, setMediaRoom] = useState(null)
  const [amenityDraft, setAmenityDraft] = useState('')
  const [amenitySuggestions, setAmenitySuggestions] = useState([])
  const { showToast } = useToast()
  const roomFormRef = useDialogAccessibility({
    open: formOpen,
    onClose: () => setFormOpen(false),
    closeDisabled: saving,
  })

  const loadRooms = useCallback(async () => {
    setStatus('loading')
    try {
      const result = await api.rooms.adminList()
      setRooms(result.data)
      setStatus('success')
    } catch (loadError) {
      setError(getErrorMessage(loadError))
      setStatus('error')
    }
  }, [])

  useEffect(() => { loadRooms() }, [loadRooms])
  useEffect(() => { api.amenities?.list?.().then((result) => setAmenitySuggestions(result?.data ?? [])).catch(() => setAmenitySuggestions([])) }, [])

  const filtered = useMemo(() => rooms.filter((room) => {
    const matchesQuery = [room.name, room.roomNumber, room.type].join(' ').toLowerCase().includes(query.toLowerCase())
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? room.isBookable : !room.isBookable)
    return matchesQuery && matchesStatus
  }), [query, rooms, statusFilter])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setFormErrors({})
    setAmenityDraft('')
    setFormOpen(true)
  }

  const openEdit = (room) => {
    setEditingId(room.id)
    setForm({
      name: room.name ?? '', roomNumber: room.roomNumber ?? '', type: room.type ?? 'deluxe', pricePerNight: room.pricePerNight ?? '',
      capacity: room.capacity ?? '', size: room.size ?? '', floor: room.floor ?? '', bed: room.bed ?? '', view: room.view ?? '',
      description: room.description ?? '', amenities: [...(room.amenities ?? [])],
      featured: Boolean(room.featured), active: room.isBookable !== false, palette: room.palette ?? [],
    })
    setFormErrors({})
    setAmenityDraft('')
    setFormOpen(true)
  }

  const update = (event) => {
    const { name, value, type } = event.target
    setForm((current) => ({ ...current, [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value }))
    setFormErrors((current) => ({ ...current, [name]: undefined }))
  }

  const addAmenities = (raw = amenityDraft) => {
    const tokens = String(raw).split(',').map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean)
    setForm((current) => {
      const next = [...current.amenities]
      for (const item of tokens) if (!next.some((existing) => existing.toLocaleLowerCase('vi') === item.toLocaleLowerCase('vi'))) next.push(item)
      return { ...current, amenities: next }
    })
    setAmenityDraft('')
    setFormErrors((current) => ({ ...current, amenities: undefined }))
  }

  const save = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.name.trim().length > 100) nextErrors.name = 'Tên phòng tối đa 100 ký tự.'
    if (form.roomNumber.trim().length > 20) nextErrors.roomNumber = 'Số phòng tối đa 20 ký tự.'
    if (form.type.trim().length > 50) nextErrors.type = 'Hạng phòng tối đa 50 ký tự.'
    if (!Number.isInteger(form.pricePerNight) || form.pricePerNight < 0 || form.pricePerNight > 1_000_000_000) nextErrors.pricePerNight = 'Giá phải là số nguyên không quá 1.000.000.000.'
    if (form.capacity > 1000) nextErrors.capacity = 'Sức chứa tối đa 1.000.'
    if (form.size !== '' && (!Number.isInteger(form.size) || form.size < 1 || form.size > 10000)) nextErrors.size = 'Diện tích phải từ 1 đến 10.000 m².'
    if (form.floor !== '' && (!Number.isInteger(form.floor) || form.floor < 0 || form.floor > 200)) nextErrors.floor = 'Tầng phải từ 0 đến 200.'
    if (form.bed.length > 100) nextErrors.bed = 'Loại giường tối đa 100 ký tự.'
    if (form.view.length > 100) nextErrors.view = 'Hướng nhìn tối đa 100 ký tự.'
    if (form.description.length > 2000) nextErrors.description = 'Mô tả tối đa 2.000 ký tự.'
    const amenities = form.amenities.map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean)
    if (amenities.length > 100 || amenities.some((item) => item.length > 100)) nextErrors.amenities = 'Tối đa 100 tiện nghi, mỗi mục không quá 100 ký tự.'
    if (!form.name.trim()) nextErrors.name = 'Vui lòng nhập tên phòng.'
    if (form.name.trim().length < 2) nextErrors.name = 'Tên phòng tối thiểu 2 ký tự.'
    if (!form.roomNumber.trim()) nextErrors.roomNumber = 'Vui lòng nhập số phòng.'
    if (!Number.isInteger(form.capacity) || form.capacity < 1) nextErrors.capacity = 'Sức chứa không hợp lệ.'
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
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
      amenities,
    }
    try {
      if (editingId) {
        const updated = await api.rooms.update(editingId, payload)
        setRooms((current) => current.map((room) => room.id === editingId ? updated : room))
        showToast('Đã cập nhật thông tin phòng.')
      } else {
        const created = await api.rooms.create(payload)
        setRooms((current) => [...current, created])
        showToast('Đã thêm phòng mới.')
      }
      setFormOpen(false)
    } catch (saveError) {
      if (saveError.details) setFormErrors(saveError.details)
      showToast(getErrorMessage(saveError), 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (room) => {
    try {
      if (room.isBookable) {
        const futureBookings = await api.rooms.futureBookings(room.id)
        if (futureBookings.length > 0) {
          const details = futureBookings.slice(0, 5).map((booking) => `${booking.bookingCode}: ${booking.checkInDate} – ${booking.checkOutDate}`).join('\n')
          const remaining = futureBookings.length > 5 ? `\n… và ${futureBookings.length - 5} booking khác.` : ''
          if (!window.confirm(`Phòng có ${futureBookings.length} booking đã xác nhận còn hiệu lực:\n${details}${remaining}\n\nNgừng nhận booking mới; các booking này không bị hủy. Tiếp tục?`)) return
        }
      }
      const updated = await api.rooms.toggleBookable(room.id, !room.isBookable)
      setRooms((current) => current.map((item) => item.id === room.id ? updated : item))
      showToast(updated.isBookable
        ? 'Phòng đã nhận đặt trở lại.'
        : 'Phòng đã tạm ngừng kinh doanh. Các booking theo ngày không làm thay đổi trạng thái này.')
    } catch (toggleError) {
      showToast(getErrorMessage(toggleError), 'error')
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page__header admin-page__header--actions">
        <div><span className="eyebrow">Room inventory</span><h1>Quản lý phòng</h1><p>Thêm, chỉnh sửa và kiểm soát khả năng nhận đặt.</p></div>
        <button className="button button--copper" type="button" onClick={openCreate}><Plus /> Thêm phòng</button>
      </header>

      <div className="admin-toolbar">
        <label className="search-input"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên hoặc số phòng…" aria-label="Tìm phòng" /></label>
        <label>Lọc trạng thái<select aria-label="Room status filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Tất cả</option><option value="active">Đang nhận đặt</option><option value="inactive">Tạm ngừng</option></select></label>
        <span>{filtered.length} / {rooms.length} phòng</span>
      </div>

      {status === 'loading' && <LoadingState label="Đang tải danh sách phòng…" />}
      {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
      {status === 'success' && rooms.length === 0 && <EmptyState title="Chưa có phòng" message="Tạo phòng đầu tiên để bắt đầu quản lý kho phòng." />}
      {status === 'success' && rooms.length > 0 && filtered.length === 0 && <EmptyState title="Không tìm thấy phòng" message="Hãy thử tên hoặc số phòng khác." />}
      {status === 'success' && filtered.length > 0 && (
        <div className="admin-panel admin-panel--flush">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Phòng</th><th>Hạng</th><th>Sức chứa</th><th>Giá / đêm</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody>
                {filtered.map((room) => (
                  <tr key={room.id}>
                    <td><div className="room-table-name"><span style={{ background: room.palette?.[0] }} /> <div><strong>{room.name}</strong><small>Phòng {room.roomNumber} · Tầng {room.floor}</small></div></div></td>
                    <td className="capitalize">{room.type}</td>
                    <td>{room.capacity} khách</td>
                    <td>{formatCurrency(room.pricePerNight)}</td>
                    <td><span className={`availability-pill${room.isBookable ? ' availability-pill--on' : ''}`}>{room.isBookable ? 'Đang nhận đặt' : 'Tạm ngừng'}</span></td>
                    <td><div className="table-actions"><button type="button" onClick={() => setMediaRoom(room)} aria-label={`Quản lý ảnh/video ${room.name}`}><Images /></button><button type="button" onClick={() => openEdit(room)} aria-label={`Sửa ${room.name}`}><Edit3 /></button><button type="button" onClick={() => toggle(room)} aria-label={room.isBookable ? `Ngừng nhận đặt ${room.name}` : `Nhận đặt lại ${room.name}`}>{room.isBookable ? <ToggleRight /> : <ToggleLeft />}</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && setFormOpen(false)}>
          <section ref={roomFormRef} tabIndex={-1} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="room-form-title">
            <div className="admin-modal__header"><div><span className="eyebrow">{editingId ? 'Chỉnh sửa' : 'Phòng mới'}</span><h2 id="room-form-title">{editingId ? 'Cập nhật phòng' : 'Thêm phòng'}</h2></div><button className="icon-button" type="button" onClick={() => setFormOpen(false)} aria-label="Đóng" disabled={saving}><X /></button></div>
            <form className="stack-form" onSubmit={save} noValidate>
              <div className="form-grid form-grid--two">
                <label>Tên phòng<input name="name" maxLength={100} value={form.name} onChange={update} /><FieldError>{formErrors.name}</FieldError></label>
                <label>Số phòng<input name="roomNumber" maxLength={20} value={form.roomNumber} onChange={update} /><FieldError>{formErrors.roomNumber}</FieldError></label>
                <label>Hạng phòng<select name="type" value={form.type} onChange={update}>{ROOM_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}</select><FieldError>{formErrors.type}</FieldError></label>
                <label>Giá mỗi đêm<input type="number" min="0" max="1000000000" step="1" name="pricePerNight" value={form.pricePerNight} onChange={update} /><FieldError>{formErrors.pricePerNight}</FieldError></label>
                <label>Sức chứa<input type="number" min="1" max="1000" name="capacity" value={form.capacity} onChange={update} /><FieldError>{formErrors.capacity}</FieldError></label>
                <label>Diện tích (m²)<input type="number" min="1" max="10000" name="size" value={form.size} onChange={update} /><FieldError>{formErrors.size}</FieldError></label>
                <label>Tầng<input type="number" min="0" max="200" name="floor" value={form.floor} onChange={update} /><FieldError>{formErrors.floor}</FieldError></label>
                <label>Loại giường<input name="bed" maxLength={100} value={form.bed} onChange={update} /><FieldError>{formErrors.bed}</FieldError></label>
              </div>
              <label>Hướng nhìn<input name="view" maxLength={100} value={form.view} onChange={update} /><FieldError>{formErrors.view}</FieldError></label>
              <div className="amenity-editor"><label htmlFor="amenity-entry">Tiện nghi</label><div className="amenity-entry"><input id="amenity-entry" value={amenityDraft} maxLength={100} onChange={(event) => setAmenityDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addAmenities() } }} placeholder="Nhập rồi nhấn Enter" /><button type="button" className="button button--ghost" onClick={() => addAmenities()} disabled={!amenityDraft.trim()}>Thêm</button></div>
                {form.amenities.length > 0 && <div className="amenity-tags">{form.amenities.map((amenity, index) => <span className="amenity-tag" key={`${amenity}-${index}`}>{amenity}<button type="button" aria-label={`Xóa ${amenity}`} onClick={() => setForm((current) => ({ ...current, amenities: current.amenities.filter((_, itemIndex) => itemIndex !== index) }))}>×</button></span>)}</div>}
                {amenitySuggestions.length > 0 && <div className="amenity-suggestions"><small>Gợi ý</small>{amenitySuggestions.filter((item) => !form.amenities.some((amenity) => amenity.toLocaleLowerCase('vi') === item.name.toLocaleLowerCase('vi'))).slice(0, 8).map((item) => <button type="button" key={item.name} onClick={() => addAmenities(item.name)}>{item.name} <small>{item.roomCount}</small></button>)}</div>}
                <FieldError>{formErrors.amenities}</FieldError></div>
              <label>Mô tả<textarea rows="3" maxLength={2000} name="description" value={form.description} onChange={update} /><FieldError>{formErrors.description}</FieldError></label>
              <div className="admin-modal__actions"><button type="button" className="button button--ghost" onClick={() => setFormOpen(false)} disabled={saving}>Hủy</button><button className="button button--navy" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu phòng'}</button></div>
            </form>
          </section>
        </div>
      )}
      {mediaRoom && <AdminMediaManager room={mediaRoom} onClose={() => setMediaRoom(null)} />}
    </div>
  )
}
