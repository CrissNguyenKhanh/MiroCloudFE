import { useLayoutEffect, useRef, useState } from "react";
import { apiConfig } from "../../api/config";
import { api, getErrorMessage } from "../../api";
import { approvedImage } from "../../api/http/serviceCatalog";
import useDialogAccessibility from "../../hooks/useDialogAccessibility";
import { ServiceImage } from "./ServiceCatalogCard";

const empty = { name: "", description: "", price: "", image: "", status: "UNAVAILABLE" };
function initial(item) {
  return item ? { name: item.name, description: item.description, price: String(item.priceAmount),
    image: item.imageUrl ?? "", status: item.availabilityStatus } : empty;
}

export default function ServiceCatalogAdminDialog({ item, onClose, onReload, onSaved }) {
  const [form, setForm] = useState(() => initial(item));
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mustRead, setMustRead] = useState(false);
  const active = useRef(true);
  const busy = useRef(false);
  const dialog = useDialogAccessibility({ onClose, closeDisabled: saving });
  const preview = approvedImage(form.image.trim(), new Set(apiConfig.catalogImageHosts ?? []));
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function save(payload) {
    if (busy.current || mustRead) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      if (item) await api.serviceCatalogAdmin.update(item.id, { ...payload, expected_version: item.version });
      else await api.serviceCatalogAdmin.create(payload);
      if (active.current) onSaved();
    } catch (failure) {
      if (!active.current) return;
      const status = failure?.status;
      const uncertain = !status || status === 404 || status === 408 || status === 409 || status === 429 || status >= 500 ||
        failure?.code === "INVALID_RESPONSE";
      setMustRead(uncertain);
      setConfirm(null);
      setError(uncertain ? "Hãy tải lại danh mục để kiểm tra kết quả trước khi gửi thay đổi tiếp theo." : getErrorMessage(failure));
    } finally {
      busy.current = false;
      if (active.current) setSaving(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (saving || mustRead) return;
    const name = form.name.trim();
    const description = form.description.trim();
    const price = form.price.trim();
    if (!name || [...name].length > 120 || !description || [...description].length > 1000 ||
        !/^\d+$/.test(price) || Number(price) > 2147483647) {
      setError("Kiểm tra tên, mô tả và giá VND nguyên từ 0 đến 2.147.483.647.");
      return;
    }
    if (form.image.trim() && !preview) {
      setError("Ảnh phải là URL HTTPS công khai từ host đã duyệt.");
      return;
    }
    const payload = { name, description, price_amount: Number(price), currency: "VND", availability_status: form.status };
    if (!item || form.image !== (item.imageUrl ?? "")) payload.image_url = preview;
    setError("");
    if ((item && form.status !== item.availabilityStatus) || (!item && form.status === "AVAILABLE")) setConfirm(payload);
    else save(payload);
  }

  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal catalog-admin__modal" role="dialog" aria-modal="true" aria-labelledby="catalog-dialog-title">
      <div className="admin-modal__header"><h2 id="catalog-dialog-title">{item ? "Chỉnh sửa dịch vụ" : "Thêm dịch vụ"}</h2></div>
      {error && <p role="alert">{error}</p>}
      {mustRead ? <div className="admin-modal__actions">
        <button type="button" className="button button--outline" onClick={onReload}>Tải lại danh mục</button>
        <button type="button" className="button button--ghost" onClick={onClose}>Đóng</button>
      </div> : confirm ? <div className="stack-form">
        <p>{confirm.availability_status === "AVAILABLE" ? "Cho phép khách đặt dịch vụ này?" :
          "Tạm ngưng đặt mới dịch vụ này? Các đơn đã đặt vẫn giữ nguyên."}</p>
        <div className="admin-modal__actions">
          <button type="button" className="button button--ghost" disabled={saving} onClick={() => setConfirm(null)}>Quay lại</button>
          <button type="button" className="button button--navy" disabled={saving} onClick={() => save(confirm)}>
            {saving ? "Đang lưu…" : "Xác nhận trạng thái"}
          </button>
        </div>
      </div> : <form className="stack-form" onSubmit={submit}>
        <label>Tên dịch vụ<input name="name" value={form.name} onChange={update} required /></label>
        <label>Mô tả<textarea name="description" value={form.description} onChange={update} required /></label>
        <label>Giá (VND)<input name="price" inputMode="numeric" value={form.price} onChange={update} required /></label>
        <label>URL ảnh<input type="url" name="image" maxLength={2048} value={form.image} onChange={update} /></label>
        <div className="catalog-admin__preview" aria-label="Ảnh xem trước"><ServiceImage key={preview} url={preview} name={form.name || "Ảnh dịch vụ"} /></div>
        <label>Trạng thái<select name="status" value={form.status} onChange={update}>
          <option value="UNAVAILABLE">Tạm ngưng</option><option value="AVAILABLE">Đang cung cấp</option>
        </select></label>
        <div className="admin-modal__actions">
          <button type="button" className="button button--ghost" disabled={saving} onClick={onClose}>Đóng</button>
          <button type="submit" className="button button--navy" disabled={saving}>{saving ? "Đang lưu…" : "Lưu dịch vụ"}</button>
        </div>
      </form>}
    </section>
  </div>;
}
