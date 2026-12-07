import { useEffect, useRef, useState } from "react";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { canManagePromotions, ruleDiscount } from "../components/bookings/PromotionOptions";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatCurrency } from "../utils/date";

const statusText={ACTIVE:"Đang hoạt động",SCHEDULED:"Sắp diễn ra",EXPIRED:"Hết hạn",PAUSED:"Tạm ngưng"};
const tiers=["STANDARD","SILVER","GOLD","PLATINUM"];
const localTime=(value)=>{
  if (!value) return "";
  const date=new Date(value);
  return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const displayTime=(value)=>new Date(value).toLocaleString("vi-VN");

function ruleData(form) {
  const v=(key)=>form.get(key);
  const optional=(key)=>v(key) === "" ? null : Number(v(key));
  return {
    name:v("name"),description:v("description"),discount_type:v("discount_type"),
    discount_value:Number(v("discount_value")),max_discount:optional("max_discount"),
    min_amount:Number(v("min_amount")),starts_at:new Date(v("starts_at")).toISOString(),
    ends_at:new Date(v("ends_at")).toISOString(),active:form.has("active"),
    visibility:v("visibility"),requires_membership:form.has("requires_membership"),
    minimum_tier:v("minimum_tier") || null,
    usage_limit:optional("usage_limit"),per_user_limit:optional("per_user_limit"),
  };
}

function PromotionEditor({ editor,close,onSaved }) {
  const {row,campaign,kind}=editor;
  const [savedPayload,setSavedPayload]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  const dialog=useDialogAccessibility({onClose:close,closeDisabled:busy});
  const voucher=kind==="voucher";
  const name=voucher ? "voucher" : "chương trình";

  async function save(payload) {
    if (lock.current) return;
    lock.current=true;
    setBusy(true);
    setError("");
    try {
      const request=voucher ? api.promotions.saveVoucher : api.promotions.savePromotion;
      await request(row?.id,payload);
      onSaved(voucher ? "Đã lưu voucher." : "Đã lưu chương trình.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      lock.current=false;
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    try {
      const form=new FormData(event.currentTarget);
      const data=voucher
        ? {code:form.get("code"),active:form.has("active"),...(!row && {promotion_id:campaign.id})}
        : ruleData(form);
      if (row) data.expected_version=row.version;
      if (row?.active && !data.active) setSavedPayload(data);
      else void save(data);
    } catch {
      setError("Kiểm tra lại thời gian hiệu lực và các trường bắt buộc.");
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <section className="admin-modal promotion-editor" role="dialog" aria-modal="true" tabIndex={-1}
      aria-labelledby="promotion-editor-heading" ref={dialog}>
      <h2 id="promotion-editor-heading">{row ? "Sửa "+name : "Tạo "+name}</h2>
      {voucher && <p>{campaign?.name ?? row.promotionName}</p>}
      {error && <p role="alert" className="inline-notice inline-notice--warning">{error}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy || Boolean(savedPayload)} hidden={Boolean(savedPayload)} className="promotion-grid">
          {voucher ? <label className="promotion-field">Mã voucher
            <input name="code" required minLength={3} maxLength={32} defaultValue={row?.code} />
          </label> : <>
            <label className="promotion-field">Tên chương trình<input name="name" required maxLength={120} defaultValue={row?.name} /></label>
            <label className="promotion-field">Mô tả<textarea name="description" maxLength={800} defaultValue={row?.description} /></label>
            <label className="promotion-field">Loại giảm
              <select name="discount_type" defaultValue={row?.discountType ?? "PERCENT_BPS"}>
                <option value="PERCENT_BPS">Phần trăm · 100 bps = 1%</option><option value="FIXED_VND">Số tiền cố định VND</option>
              </select>
            </label>
            <label className="promotion-field">Giá trị giảm<input type="number" name="discount_value" required min="1" step="1" defaultValue={row?.discountValue} /></label>
            <label className="promotion-field">Giảm tối đa (VND)<input type="number" name="max_discount" min="1" step="1" defaultValue={row?.maxDiscount ?? ""} /></label>
            <label className="promotion-field">Giá phòng tối thiểu (VND)<input type="number" name="min_amount" required min="0" step="1" defaultValue={row?.minAmount ?? 0} /></label>
            <label className="promotion-field">Bắt đầu<input type="datetime-local" name="starts_at" required defaultValue={localTime(row?.startsAt)} /></label>
            <label className="promotion-field">Kết thúc<input type="datetime-local" name="ends_at" required defaultValue={localTime(row?.endsAt)} /></label>
            <label className="promotion-field">Hiển thị
              <select name="visibility" defaultValue={row?.visibility ?? "PUBLIC"}>
                <option value="PUBLIC">Công khai</option><option value="PRIVATE">Riêng tư · chỉ qua voucher</option>
              </select>
            </label>
            <label className="promotion-field">Giới hạn toàn chương trình<input type="number" min="1" max="1000000" step="1" name="usage_limit" defaultValue={row?.usageLimit ?? ""} /></label>
            <label className="promotion-field">Giới hạn mỗi khách<input type="number" min="1" max="1000000" step="1" name="per_user_limit" defaultValue={row?.perUserLimit ?? ""} /></label>
            <label className="promotion-field">Hạng thành viên tối thiểu
              <select name="minimum_tier" defaultValue={row?.minimumTier ?? ""}>
                <option value="">Không yêu cầu hạng</option>{tiers.map((tier)=><option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label><input type="checkbox" name="requires_membership" defaultChecked={row?.requiresMembership ?? false} /> Yêu cầu Membership đang hoạt động</label>
          </>}
          <label><input type="checkbox" name="active" defaultChecked={row?.active ?? true} /> Đang bật</label>
        </fieldset>
        {savedPayload && <p>Tạm ngưng {name} sẽ chặn lượt đặt mới. Các booking đã tạo giữ nguyên giá và lượt dùng.</p>}
        <div className="promotion-actions">
          <button type="button" className="button button--outline" disabled={busy}
            onClick={savedPayload ? ()=>setSavedPayload(null) : close}>Quay lại</button>
          {savedPayload
            ? <button type="button" className="button button--copper" disabled={busy}
                onClick={()=>save(savedPayload)}>Xác nhận tạm ngưng</button>
            : <button type="submit" className="button button--copper" disabled={busy}>{busy?"Đang lưu…":"Lưu "+name}</button>}
        </div>
      </form>
    </section>
  </div>;
}

export default function PromotionManagementPage() {
  const {user}=useAuth();
  if (!canManagePromotions(user?.role)) return <ErrorState title="Không có quyền quản lý ưu đãi" />;
  if (!api.promotions) return <ErrorState message="Cần kết nối Booking Service để quản lý ưu đãi." />;
  return <PromotionManagement key={user.id} />;
}

function PromotionManagement() {
  const [tab,setTab]=useState("promotions");
  const [input,setInput]=useState("");
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("ALL");
  const [page,setPage]=useState(1);
  const [rev,setRev]=useState(0);
  const [state,setState]=useState({loading:true});
  const [editor,setEditor]=useState(null);
  const [message,setMessage]=useState("");
  const refresh=()=>setRev((value)=>value+1);
  const voucher=tab==="vouchers";
  useEffect(()=>{
    let active=true;
    setState({loading:true});
    const options={page,q:search || undefined,status:filter};
    const campaigns=api.promotions.staffList(voucher ? {page:1,limit:1} : options);
    const rows=voucher ? api.promotions.voucherList(options) : campaigns;
    Promise.all([campaigns,rows]).then(
      ([overview,result])=>{if(active)setState({counts:overview.counts,result});},
      (error)=>{if(active)setState({error:getErrorMessage(error)});},
    );
    return ()=>{active=false;};
  },[voucher,page,search,filter,rev]);

  function switchTab(value) {
    setTab(value);setFilter("ALL");setPage(1);setInput("");setSearch("");
  }

  return <section className="section"><div className="container promotions-page">
    <h1>Quản lý ưu đãi</h1>
    {state.counts && <dl className="promotion-metrics">
      <div><dt>Tổng chương trình</dt><dd>{state.counts.total}</dd></div>
      <div><dt>Đang hoạt động</dt><dd>{state.counts.active}</dd></div>
      <div><dt>Sắp diễn ra</dt><dd>{state.counts.scheduled}</dd></div>
      <div><dt>Hết hạn hoặc tạm ngưng</dt><dd>{state.counts.expiredOrPaused}</dd></div>
    </dl>}
    <nav className="promotion-actions" aria-label="Loại ưu đãi">
      <button type="button" className="button button--outline" aria-pressed={!voucher} onClick={()=>switchTab("promotions")}>Chương trình</button>
      <button type="button" className="button button--outline" aria-pressed={voucher} onClick={()=>switchTab("vouchers")}>Voucher</button>
      {!voucher && <button type="button" className="button button--copper" onClick={()=>setEditor({kind:"promotion"})}>Tạo chương trình</button>}
    </nav>
    <form className="promotion-actions" onSubmit={(event)=>{event.preventDefault();setPage(1);setSearch(input.trim());refresh();}}>
      <label className="promotion-field">{voucher ? "Tìm mã hoặc chương trình" : "Tìm tên chương trình"}
        <input type="search" maxLength={120} value={input} onChange={(event)=>setInput(event.target.value)} />
      </label>
      <label className="promotion-field">Trạng thái
        <select value={filter} onChange={(event)=>{setPage(1);setFilter(event.target.value);}}>
          <option value="ALL">Tất cả</option>
          {(voucher ? ["ACTIVE","PAUSED"] : Object.keys(statusText)).map((value)=><option key={value} value={value}>{statusText[value]}</option>)}
        </select>
      </label>
      <button className="button button--outline">Tìm</button>
    </form>
    {message && <p role="status" className="inline-notice inline-notice--success">{message}</p>}
    {state.loading && <LoadingState compact label="Đang tải ưu đãi…" />}
    {state.error && <ErrorState title="Không thể tải ưu đãi" message={state.error} onRetry={refresh} />}
    {state.result?.data.length===0 && <EmptyState title="Không có kết quả phù hợp" />}
    {state.result?.data.map((row)=><article className="promotion-card" key={row.id}>
      <div className="promotion-card__heading"><h2>{voucher ? row.code : row.name}</h2>
        <strong>{statusText[voucher ? row.active?"ACTIVE":"PAUSED" : row.status]}</strong></div>
      {voucher ? <p>Chương trình {row.promotionName}</p> : <>
        <p>Giảm {ruleDiscount(row)} · {row.visibility==="PUBLIC" ? "Công khai" : "Riêng tư"}</p>
        <p>{displayTime(row.startsAt)} – {displayTime(row.endsAt)}</p>
        {row.minAmount>0 && <p>Áp dụng từ {formatCurrency(row.minAmount)}</p>}
        {row.requiresMembership && <p>Membership đang hoạt động{row.minimumTier && " · Từ hạng "+row.minimumTier}</p>}
      </>}
      <p data-usage>Đã dùng {row.usageCount} lượt{row.usageLimit && " / "+row.usageLimit}</p>
      <div className="promotion-actions">
        <button type="button" className="button button--outline" onClick={()=>setEditor({kind:voucher?"voucher":"promotion",row})}>{voucher?"Sửa voucher":"Sửa chương trình"}</button>
        {!voucher && <button type="button" className="button button--outline"
          onClick={()=>setEditor({kind:"voucher",campaign:row})}>Tạo voucher</button>}
      </div>
    </article>)}
    {state.result && (page>1 || state.result.meta.hasMore) && <nav className="promotion-actions" aria-label="Trang kết quả quản lý">
      <button type="button" className="button button--outline" disabled={page===1} onClick={()=>setPage(page-1)}>Trang trước</button>
      <button type="button" className="button button--outline" disabled={!state.result.meta.hasMore} onClick={()=>setPage(page+1)}>Trang sau</button>
    </nav>}
    {editor && <PromotionEditor editor={editor} close={()=>setEditor(null)}
      onSaved={(text)=>{setEditor(null);setMessage(text);refresh();}} />}
  </div></section>;
}
