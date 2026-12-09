import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useLayoutEffect, useRef, useState } from "react";
import { apiConfig } from "../../api/config";
import { api, getErrorMessage } from "../../api";
import { approvedImage } from "../../api/http/serviceCatalog";
import useDialogAccessibility from "../../hooks/useDialogAccessibility";
import { ServiceImage } from "./ServiceCatalogCard";
const empty = {
  name: "",
  description: "",
  price: "",
  image: "",
  status: "UNAVAILABLE"
};
function initial(item) {
  return item ? {
    name: item.name,
    description: item.description,
    price: String(item.priceAmount),
    image: item.imageUrl ?? "",
    status: item.availabilityStatus
  } : empty;
}
export default function ServiceCatalogAdminDialog({
  item,
  onClose,
  onReload,
  onSaved
}) {
  useCommerceTranslation("commerce");
  const [form, setForm] = useState(() => initial(item));
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mustRead, setMustRead] = useState(false);
  const active = useRef(true);
  const busy = useRef(false);
  const dialog = useDialogAccessibility({
    onClose,
    closeDisabled: saving
  });
  const preview = approvedImage(form.image.trim(), new Set(apiConfig.catalogImageHosts ?? []));
  const update = event => setForm({
    ...form,
    [event.target.name]: event.target.value
  });
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function save(payload) {
    if (busy.current || mustRead) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      if (item) await api.serviceCatalogAdmin.update(item.id, {
        ...payload,
        expected_version: item.version
      });else await api.serviceCatalogAdmin.create(payload);
      if (active.current) onSaved();
    } catch (failure) {
      if (!active.current) return;
      const status = failure?.status;
      const uncertain = !status || status === 404 || status === 408 || status === 409 || status === 429 || status >= 500 || failure?.code === "INVALID_RESPONSE";
      setMustRead(uncertain);
      setConfirm(null);
      setError(uncertain ? commerceI18n.t("commerce:m4ba85cd945") : getErrorMessage(failure));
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
    if (!name || [...name].length > 120 || !description || [...description].length > 1000 || !/^\d+$/.test(price) || Number(price) > 2147483647) {
      setError(commerceI18n.t("commerce:mb81073521d"));
      return;
    }
    if (form.image.trim() && !preview) {
      setError(commerceI18n.t("commerce:m5bdbea0e60"));
      return;
    }
    const payload = {
      name,
      description,
      price_amount: Number(price),
      currency: "VND",
      availability_status: form.status
    };
    if (!item || form.image !== (item.imageUrl ?? "")) payload.image_url = preview;
    setError("");
    if (item && form.status !== item.availabilityStatus || !item && form.status === "AVAILABLE") setConfirm(payload);else save(payload);
  }
  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal catalog-admin__modal" role="dialog" aria-modal="true" aria-labelledby="catalog-dialog-title">
      <div className="admin-modal__header"><h2 id="catalog-dialog-title">{item ? commerceI18n.t("commerce:m228911253b") : commerceI18n.t("commerce:mb622ce7ae3")}</h2></div>
      {error && <p role="alert">{error}</p>}
      {mustRead ? <div className="admin-modal__actions">
        <button type="button" className="button button--outline" onClick={onReload}>{commerceI18n.t("commerce:m72c91eb3c9")}</button>
        <button type="button" className="button button--ghost" onClick={onClose}>{commerceI18n.t("commerce:md2b73ab2ad")}</button>
      </div> : confirm ? <div className="stack-form">
        <p>{confirm.availability_status === "AVAILABLE" ? commerceI18n.t("commerce:m5d8d5093b4") : commerceI18n.t("commerce:m41c3274679")}</p>
        <div className="admin-modal__actions">
          <button type="button" className="button button--ghost" disabled={saving} onClick={() => setConfirm(null)}>{commerceI18n.t("commerce:m8a09e03d20")}</button>
          <button type="button" className="button button--navy" disabled={saving} onClick={() => save(confirm)}>
            {saving ? commerceI18n.t("commerce:mb98712c006") : commerceI18n.t("commerce:m6e9ace8b3c")}
          </button>
        </div>
      </div> : <form className="stack-form" onSubmit={submit}>
        <label>{commerceI18n.t("commerce:m334d8ffae7")}<input name="name" value={form.name} onChange={update} required /></label>
        <label>{commerceI18n.t("commerce:m7ee34367c0")}<textarea name="description" value={form.description} onChange={update} required /></label>
        <label>{commerceI18n.t("commerce:me630c95ac7")}<input name="price" inputMode="numeric" value={form.price} onChange={update} required /></label>
        <label>{commerceI18n.t("commerce:mfef0ebc2b5")}<input type="url" name="image" maxLength={2048} value={form.image} onChange={update} /></label>
        <div className="catalog-admin__preview" aria-label={commerceI18n.t("commerce:m3b674e32e6")}><ServiceImage key={preview} url={preview} name={form.name || commerceI18n.t("commerce:m9fad3e54e7")} /></div>
        <label>{commerceI18n.t("commerce:me03c1401e3")}<select name="status" value={form.status} onChange={update}>
          <option value="UNAVAILABLE">{commerceI18n.t("commerce:mf21d8777f6")}</option><option value="AVAILABLE">{commerceI18n.t("commerce:m58dddbe7ca")}</option>
        </select></label>
        <div className="admin-modal__actions">
          <button type="button" className="button button--ghost" disabled={saving} onClick={onClose}>{commerceI18n.t("commerce:md2b73ab2ad")}</button>
          <button type="submit" className="button button--navy" disabled={saving}>{saving ? commerceI18n.t("commerce:mb98712c006") : commerceI18n.t("commerce:mbed0b0cd70")}</button>
        </div>
      </form>}
    </section>
  </div>;
}
