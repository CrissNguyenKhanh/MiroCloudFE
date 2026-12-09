import { test, expect, vi } from "vitest";
import { createPromotionsHttpApi } from "./promotions";
import { bookingBody } from "./bookings";

test("quote sends selection and stays with exact amounts, rejects altered totals", async () => {
  const result={price_confirmation:"a".repeat(64),estimated_points:"80",pricing:{
    currency:"VND",original_amount:"1000000",discount_amount:"200000",final_amount:"800000",
  }};
  const request=vi.fn().mockResolvedValueOnce(result).mockResolvedValueOnce({
    ...result,pricing:{...result.pricing,final_amount:"10"},
  });
  const api=createPromotionsHttpApi(request);
  const payload={roomId:"room",checkInDate:"2027-02-01",checkOutDate:"2027-02-02",guests:1,voucherCode:"SAVE",total:5};
  await expect(api.quote(payload)).resolves.toMatchObject({estimatedPoints:"80",pricing:{finalAmount:"800000"}});
  expect(request).toHaveBeenCalledWith("/api/v1/promotions/quote",{method:"POST",body:{
    room_id:"room",check_in_date:"2027-02-01",check_out_date:"2027-02-02",guests:1,voucher_code:"SAVE",
  }});
  await expect(api.quote(payload)).rejects.toMatchObject({code:"INVALID_RESPONSE"});
  expect(bookingBody({...payload,priceConfirmation:result.price_confirmation})).toMatchObject({
    voucher_code:"SAVE",price_confirmation:result.price_confirmation,
  });
});
