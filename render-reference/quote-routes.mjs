import { createHash, timingSafeEqual } from "node:crypto";
export const QUOTE_BASE = "/api/muse/quote-requests";
export const SEARCH_BASE = "/api/muse/search-requests";
export const CART_BASE = "/api/muse/cart-preview-requests";
const uuid = v => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const obj = v => v && typeof v === "object" && !Array.isArray(v);
const exact = (v, keys) => obj(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const txt = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max && !/[\x00-\x1f\x7f]/.test(v);
const cents = v => Number.isInteger(v) && v >= 0 && v <= 100000;
const err = (status, message) => { throw Object.assign(new Error(message), { httpStatus: status }); };
const digest = v => createHash("sha256").update(v).digest();
export const authorized = (header, key) => typeof key === "string" && key.length >= 32 &&
    timingSafeEqual(digest(header || ""), digest("Bearer " + key));
export function validatePayload(v) {
    if (!exact(v, ["requestId","shop","item","quantity","address","consent"]) ||
        !uuid(v.requestId) || !txt(v.shop,120) || !txt(v.item,120) ||
        !Number.isInteger(v.quantity) || v.quantity < 1 || v.quantity > 20 ||
        !txt(v.address,240) || v.address.trim().length < 4 || v.consent !== true)
        err(400,"請確認店家、品項、數量、地址及資料分享同意");
    return {requestId:v.requestId.toLowerCase(), payload:{platform:"Uber Eats",shop:v.shop.trim(),
        item:v.item.trim(),quantity:v.quantity,address:v.address.trim()}};
}
export function validateResult(v, row, now=Date.now()) {
    if (!obj(v) || !uuid(v.claimId) || !obj(v.result)) err(400,"結果格式不正確");
    const r = v.result;
    if (r.outcome === "unavailable") {
        if (!exact(r,["outcome","reason"]) || !txt(r.reason,240)) err(400,"請提供無法查價原因");
        return {outcome:r.outcome,reason:r.reason.trim()};
    }
    const keys=["outcome","platform","shop","item","quantity","currency","subtotal","deliveryFee",
      "serviceFee","otherFees","discount","total","observedAt","source"];
    if (!exact(r,keys) || r.outcome !== "quoted" || r.platform !== "Uber Eats" ||
        r.shop !== row.payload.shop || r.item !== row.payload.item ||
        r.quantity !== row.payload.quantity || r.currency !== "TWD" ||
        !["cart","checkout"].includes(r.source) || !cents(r.subtotal) ||
        !cents(r.total) || r.total <= 0 ||
        !["deliveryFee","serviceFee","otherFees","discount"].every(k=>r[k]===null||cents(r[k])))
        err(400,"報價須符合原需求及實際平台購物車或結帳資料");
    const observed=Date.parse(r.observedAt);
    if (!Number.isFinite(observed) || observed < new Date(row.created_at).getTime() ||
        observed > now+30000 || observed > new Date(row.expires_at).getTime())
        err(400,"報價時間不符合本次任務");
    if (["deliveryFee","serviceFee","otherFees","discount"].every(k=>r[k]!==null) &&
        r.subtotal+r.deliveryFee+r.serviceFee+r.otherFees-r.discount!==r.total)
        err(400,"平台金額明細與總額不一致");
    return {...r,observedAt:new Date(observed).toISOString()};
}
export function validateSearchPayload(v) {
    if (!exact(v,["requestId","query","budget","address","consent"]) || !uuid(v.requestId) ||
        !txt(v.query,180) || !Number.isInteger(v.budget) || v.budget<1 || v.budget>100000 ||
        !txt(v.address,240) || v.address.trim().length<4 || v.consent!==true)
        err(400,"請確認需求、預算、配送地址及資料分享同意");
    return {requestId:v.requestId.toLowerCase(),payload:{platform:"Uber Eats",query:v.query.trim(),budget:v.budget,address:v.address.trim()}};
}
export function validateSearchResult(v,row,now=Date.now()) {
    if (!obj(v)||!uuid(v.claimId)||!obj(v.result)) err(400,"結果格式不正確");
    const r=v.result;
    if(r.outcome==="unavailable"){
        if(!exact(r,["outcome","reason"])||!txt(r.reason,240))err(400,"請提供無法查詢原因");
        return {outcome:r.outcome,reason:r.reason.trim()};
    }
    if(!exact(r,["outcome","platform","currency","items","observedAt"])||
        r.outcome!=="found"||r.platform!=="Uber Eats"||r.currency!=="TWD"||
        !Array.isArray(r.items)||r.items.length<1||r.items.length>5)err(400,"搜尋結果格式不正確");
    const observed=Date.parse(r.observedAt);
    if(!Number.isFinite(observed)||observed<new Date(row.created_at).getTime()||
        observed>now+30000||observed>new Date(row.expires_at).getTime())err(400,"查詢時間不符合本次任務");
    const items=r.items.map(i=>{
      if(!exact(i,["shop","item","price","deliveryFee","note"])||!txt(i.shop,120)||!txt(i.item,120)||
         !cents(i.price)||i.price<=0||!(i.deliveryFee===null||cents(i.deliveryFee))||
         !(i.note===null||txt(i.note,160)))err(400,"餐點價格或店家格式不正確");
      return {shop:i.shop.trim(),item:i.item.trim(),price:i.price,deliveryFee:i.deliveryFee,note:i.note?.trim()||null};
    });
    const unique=new Set(items.map(i=>JSON.stringify([i.shop,i.item])));
    if(unique.size!==items.length)err(400,"餐點重複");
    return {...r,items,observedAt:new Date(observed).toISOString()};
}
export function validateCartPayload(v) {
    if(!exact(v,["requestId","shop","item","quantity","address","consent","cartConsent"])||v.cartConsent!==true)
      err(400,"必須明確同意指定餐點加入購物車");
    const {cartConsent,...rest}=v;
    const validated=validatePayload(rest);
    return {...validated,payload:{...validated.payload,cartConsent:true,allowedAction:"add_exact_item_only"}};
}
export function validateCartResult(v,row,now=Date.now()) {
    if(!obj(v)||!uuid(v.claimId)||!obj(v.result))err(400,"結果格式不正確");
    const {cartState,...rest}=v.result;
    if(rest.outcome==="quoted"){
      if(!["added_exact","unchanged_matching"].includes(cartState))err(400,"必須回報核對過的購物車狀態");
    }else if(rest.outcome==="unavailable"){
      if(!["not_modified","added_exact","unchanged_matching","unknown"].includes(cartState))err(400,"必須如實回報購物車狀態");
    }else err(400,"不支援的購物車結果");
    const validated=validateResult({claimId:v.claimId,result:rest},row,now);
    return {...validated,cartState};
}
const TABLES=["muse_quote_requests","muse_search_requests","muse_cart_preview_requests"];
export async function initQuoteStore(pool) {
    for(const table of TABLES){
      await pool.query(`CREATE TABLE IF NOT EXISTS ${table} (
        request_id UUID PRIMARY KEY, payload JSONB NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','claimed','completed','failed')),
        claim_id UUID, result JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '15 minutes',
        claimed_at TIMESTAMPTZ, completed_at TIMESTAMPTZ
      )`);
      await pool.query(`CREATE INDEX IF NOT EXISTS ${table}_pending_idx ON ${table}(status,created_at)`);
    }
}
export async function cleanupQuotes(pool) {
    for(const table of TABLES)await pool.query(`DELETE FROM ${table} WHERE created_at < NOW() - INTERVAL '24 hours'`);
}
export function quoteView(row, now=Date.now(), type="quote_only") {
    const status = ["pending","claimed"].includes(row.status) && new Date(row.expires_at).getTime() <= now
      ? "expired" : row.status;
    return {requestId:row.request_id,type,status,payload:row.payload,result:row.result,
        createdAt:row.created_at,expiresAt:row.expires_at,claimedAt:row.claimed_at,completedAt:row.completed_at};
}
export async function routeQuote({req,res,url,pool,websiteKey,museKey,readJson,reply}) {
    const path=url.pathname, method=req.method;
    const search=path===SEARCH_BASE||path.startsWith(SEARCH_BASE+"/");
    const cart=path===CART_BASE||path.startsWith(CART_BASE+"/");
    const base=cart?CART_BASE:search?SEARCH_BASE:QUOTE_BASE;
    if (!(path===base || path.startsWith(base+"/"))) return false;
    const table=cart?"muse_cart_preview_requests":search?"muse_search_requests":"muse_quote_requests";
    const view=row=>quoteView(row,Date.now(),cart?"cart_preview":search?"search_only":"quote_only");
    if (!websiteKey || websiteKey.length<32 || websiteKey===museKey) err(503,"報價功能尚未設定獨立網站金鑰");
    const website=authorized(req.headers.authorization,websiteKey), muse=authorized(req.headers.authorization,museKey);
    if (!website&&!muse) err(401,"Unauthorized");
    const guard = allowed => { if (!allowed) err(403,"此金鑰沒有操作權限"); };
    const send=(status,data)=>{reply(res,status,data);return true;};
    const readRow=async id=>(await pool.query(`SELECT * FROM ${table} WHERE request_id=$1 AND created_at > NOW()-INTERVAL '24 hours'`,[id])).rows[0];
    if (path===base && method==="POST") {
        guard(website);
        const {requestId,payload}=(cart?validateCartPayload:search?validateSearchPayload:validatePayload)(await readJson(req));
        const value=JSON.stringify(payload);
        const ins=await pool.query(`INSERT INTO ${table}(request_id,payload) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING RETURNING *`,[requestId,value]);
        if (ins.rowCount) return send(201,{success:true,duplicate:false,request:view(ins.rows[0])});
        const same=(await pool.query(`SELECT * FROM ${table} WHERE request_id=$1 AND payload=$2::jsonb AND created_at > NOW()-INTERVAL '24 hours'`,[requestId,value])).rows[0];
        if (!same) err(409,"requestId 已使用，請先查詢狀態");
        return send(200,{success:true,duplicate:true,request:view(same)});
    }
    if (path===base && method==="GET") {
        guard(muse);
        if(cart)err(403,"購物車預覽必須由本人指定任務編號，不接受自動輪詢領取");
        if (url.searchParams.get("status")!=="pending") err(400,"請指定 status=pending");
        const rows=(await pool.query(`SELECT * FROM ${table} WHERE status='pending' AND expires_at>NOW() ORDER BY created_at LIMIT 20`)).rows;
        return send(200,{success:true,requests:rows.map(view)});
    }
    const match=path.slice(base.length).match(/^\/([^/]+)(?:\/(claim|result))?$/);
    if (!match || !uuid(match[1])) err(404,"Request not found");
    const [,id,action]=match;
    if (method==="GET"&&!action) {
        const row=await readRow(id); if (!row) err(404,"Request not found");
        return send(200,{success:true,request:view(row)});
    }
    if (method==="POST"&&action==="claim") {
        guard(muse);
        const v=await readJson(req);
        if (cart ? (!exact(v,["claimId","approvalConfirmed"])||!uuid(v.claimId)||v.approvalConfirmed!==true)
                 : (!exact(v,["claimId"])||!uuid(v.claimId))) err(400,"Invalid claimId or missing live approval");
        const q=await pool.query(`UPDATE ${table} SET status='claimed',claim_id=$2,
          claimed_at=COALESCE(claimed_at,NOW()) WHERE request_id=$1 AND expires_at>NOW()
          AND (status='pending' OR (status='claimed' AND claim_id=$2)) RETURNING *`,[id,v.claimId]);
        if (!q.rowCount) err(409,"任務不存在、已被領取、已完成或已逾時");
        return send(200,{success:true,request:view(q.rows[0])});
    }
    if (method==="POST"&&action==="result") {
        guard(muse);
        const v=await readJson(req);
        if (!exact(v,["claimId","result"]) || !uuid(v.claimId)) err(400,"Invalid claimId");
        const row=await readRow(id);
        if (!row) err(404,"Request not found");
        if (row.claim_id!==v.claimId.toLowerCase()) err(409,"claimId 不符合");
        const normalized=(cart?validateCartResult:search?validateSearchResult:validateResult)(v,row);
        const status=["quoted","found"].includes(normalized.outcome)?"completed":"failed";
        const q=await pool.query(`UPDATE ${table} SET status=$4,result=$3::jsonb,
          completed_at=COALESCE(completed_at,NOW()) WHERE request_id=$1 AND claim_id=$2 AND
          ((status='claimed' AND expires_at>NOW()) OR (status=$4 AND result=$3::jsonb)) RETURNING *`,
          [id,v.claimId,JSON.stringify(normalized),status]);
        if (!q.rowCount) err(409,"任務已逾時、結果不一致或狀態不符合");
        return send(200,{success:true,request:view(q.rows[0])});
    }
    err(404,"Endpoint not found");
}
