import { expect, it, vi } from "vitest";
import { createLoyaltyHttpApi } from "./loyalty";

const benefit = {code:"card",label:"Thẻ",status:"AVAILABLE",dependency:null};
const tier = {policy_version:"internal",membership_eligible:false,qualifying_points:"9007199254740993",
  current_tier:"PLATINUM",current_threshold:"600",next_tier:null,next_threshold:null,remaining_points:"0",progress_bps:10000,
  benefits:[benefit],catalog:[{code:"STANDARD",label:"Standard",threshold:"0",benefits:[benefit]},
    {code:"PLATINUM",label:"Platinum",threshold:"600",benefits:[benefit]}]};
const data = {balance:"1",total_earned:"9007199254740993",policy:{version:"rate",earn_rate_vnd:10000,effective_at:"2026-12-06T00:00:00Z"},
  transactions:[],meta:{page:1,limit:20,total:"0"}};
const query = {page:1,limit:20,include_tier:"true"};

it("decodes exact tier values and requires the opt-in response", async () => {
  const request = vi.fn().mockResolvedValueOnce({data:{...data,tier}}).mockResolvedValueOnce({data});
  const api = createLoyaltyHttpApi(request);
  const result = await api.getOwn(query);
  expect(result.tier.qualifyingPoints).toBe("9007199254740993");
  expect(result.tier.membershipEligible).toBe(false);
  expect(result.tier.nextTier).toBeNull();
  expect(request).toHaveBeenCalledWith("/api/v1/membership/me/loyalty",{preserveEnvelope:true,query});
  await expect(api.getStaff("member",query)).rejects.toMatchObject({code:"INVALID_RESPONSE"});
});

it("retains no-member and legacy responses and rejects inconsistent thresholds", async () => {
  const request = vi.fn().mockResolvedValueOnce({data:null}).mockResolvedValueOnce({data})
    .mockResolvedValueOnce({data:{...data,tier:{...tier,current_threshold:"599"}}});
  const api = createLoyaltyHttpApi(request);
  await expect(api.getOwn(query)).resolves.toBeNull();
  await expect(api.getOwn({page:1,limit:20})).resolves.not.toHaveProperty("tier");
  await expect(api.getOwn(query)).rejects.toMatchObject({code:"INVALID_RESPONSE"});
});
