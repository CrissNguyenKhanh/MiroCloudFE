import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";
import { formatCurrency } from "../../utils/date";
import "./promotions.css";

export const canManagePromotions = (role) => ["MANAGER","ADMIN"].includes(String(role).trim().toUpperCase());
export const ruleDiscount = (rule) => rule.discountType==="PERCENT_BPS"
  ? new Intl.NumberFormat("vi-VN",{style:"percent",maximumFractionDigits:2}).format(rule.discountValue/10000)
  : formatCurrency(rule.discountValue);

export function PublicOffers({ select, disabled }) {
  const [page,setPage]=useState(1);
  const [reload,setReload]=useState(0);
  const [state,setState]=useState({loading:true});
  useEffect(()=>{
    let active=true;
    setState({loading:true});
    api.promotions.list({page,limit:8}).then(
      (result)=>{ if (active) setState({result}); },
      (error)=>{ if (active) setState({error:getErrorMessage(error)}); },
    );
    return ()=>{active=false;};
  },[page,reload]);
  if (state.loading) return <LoadingState compact label="Đang tải ưu đãi công khai…" />;
  if (state.error) return <ErrorState title="Không thể tải ưu đãi" message={state.error} onRetry={()=>setReload(reload+1)} />;
  return <>
    {!state.result.data.length && <p>Chưa có ưu đãi công khai trong thời gian này.</p>}
    <ul className="promotion-list">{state.result.data.map((rule)=><li key={rule.id}>
      <div><strong>{rule.name}</strong><p>{rule.description}</p>
        <small>Giảm {ruleDiscount(rule)} cho tiền phòng{rule.minimumTier ? " · Hạng "+rule.minimumTier+" trở lên"
          : rule.requiresMembership ? " · Thành viên đang hoạt động" : ""}</small>
      </div>
      {select && <button type="button" className="button button--outline" disabled={disabled}
        onClick={()=>select({promotionId:rule.id})}>Chọn ưu đãi</button>}
    </li>)}</ul>
    {(page>1 || state.result.meta.hasMore) && <nav className="promotion-actions" aria-label="Trang ưu đãi công khai">
      <button type="button" className="button button--outline" disabled={page===1 || disabled} onClick={()=>setPage(page-1)}>Trang trước</button>
      <button type="button" className="button button--outline" disabled={!state.result.meta.hasMore || disabled} onClick={()=>setPage(page+1)}>Trang sau</button>
    </nav>}
  </>;
}

export function CheckoutOffers({ state, apply, locked }) {
  const [code,setCode]=useState("");
  const disabled=locked || state.loading;
  const applyCode=()=>{ if (!disabled && code.trim()) apply({voucherCode:code.trim().toUpperCase()}); };
  return <section className="checkout-section promotion-entry" aria-label="Ưu đãi phòng">
    <h2>Ưu đãi phòng</h2>
    <div className="promotion-actions">
      <label className="promotion-field">Mã voucher
        <input value={code} onChange={(event)=>setCode(event.target.value)} maxLength={32} disabled={disabled}
          onKeyDown={(event)=>{
            if (event.key==="Enter") {
              event.preventDefault();
              applyCode();
            }
          }} />
      </label>
      <button type="button" className="button button--outline" disabled={disabled || !code.trim()}
        onClick={applyCode}>Áp dụng mã</button>
      {state.selection && <button type="button" className="button button--outline" disabled={disabled}
        onClick={()=>{setCode("");apply(null);}}>Bỏ ưu đãi</button>}
    </div>
    {state.quote?.pricing.promotionName && <p role="status">Đã áp dụng {state.quote.pricing.promotionName}.</p>}
    {state.loading && <LoadingState compact label="Đang tính giá phòng…" />}
    {state.error && <p role="alert" className="inline-notice inline-notice--warning">{state.error}</p>}
    {!state.quote && !state.loading && !locked && <button type="button" className="button button--outline"
      onClick={()=>apply(state.selection)}>Kiểm tra lại giá</button>}
    <p className="promotion-note">Ưu đãi MOCK chỉ áp dụng cho tiền phòng. Lượt dùng được ghi khi đặt thành công và được giữ khi hủy hoặc hoàn tiền.</p>
    <details><summary>Ưu đãi công khai</summary><PublicOffers select={apply} disabled={disabled} /></details>
  </section>;
}

export function PromotionsPage() {
  return <section className="section"><div className="container promotions-page">
    <h1>Ưu đãi phòng</h1>
    {api.promotions ? <PublicOffers /> : <ErrorState message="Cần kết nối Booking Service để xem ưu đãi." />}
    <Link to="/rooms" className="button button--outline">Tìm phòng</Link>
  </div></section>;
}
