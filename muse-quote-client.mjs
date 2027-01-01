// Server-side configuration only. Do not fall back to another user's bridge.
export function resolveMuseBridgeRoot(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    const raw = value.trim();
    if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com\/?$/i.test(raw)) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash) return null;
        return url.origin + "/api/muse/";
    } catch { return null; }
}
const uuid = v => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const text = (v,n) => typeof v==="string" && v.trim().length>0 && v.trim().length<=n && !/[\x00-\x1f\x7f]/.test(v);
export function createMuseQuoteClient({config=process.env,request=fetch,kind="quote"}={}) {
    if (!["quote","search","cart"].includes(kind)) throw Error("Invalid task type");
    const search=kind==="search",cart=kind==="cart";
    const root=resolveMuseBridgeRoot(config.MUSE_BRIDGE_URL);
    const BASE=root+(cart?"cart-preview-requests":search?"search-requests":"quote-requests");
    const key=config.WEBSITE_API_KEY;
    const enabled=!!root&&typeof key==="string"&&key.length>=32;
    const error=(status,message)=>{throw Object.assign(new Error(message),{status});};
    async function call(path,body) {
        if (!root) error(503,"請設定自己的 MUSE_BRIDGE_URL（Render HTTPS 主網址），並重新啟動網站。");
        if (!enabled) error(503,"尚未設定 WEBSITE_API_KEY，請先設定並重新啟動網站。");
        let response;
        try {
            response=await request(BASE+path,{
                method:body?"POST":"GET",
                headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
                ...(body?{body:JSON.stringify(body)}:{}),redirect:"error",
                signal:AbortSignal.timeout(120000),cache:"no-store"
            });
        } catch { error(503,"雲端連線失敗或逾時，請用原 requestId 查詢，不要直接重複建立。"); }
        let data;
        try { data=await response.json(); } catch { error(502,"雲端回傳格式錯誤"); }
        if (!response.ok) {
            const allowed=[400,401,403,404,409,413,415,503];
            const msg=typeof data?.message==="string"?data.message.slice(0,300):"雲端報價服務暫時無法使用";
            error(allowed.includes(response.status)?response.status:502,msg);
        }
        if (data?.success!==true || !data.request || !uuid(data.request.requestId) || data.request.type!==(cart?"cart_preview":search?"search_only":"quote_only") ||
            !["pending","claimed","completed","failed","expired"].includes(data.request.status))
            error(502,"雲端任務資料格式錯誤");
        return {status:response.status,data};
    }
    return {
        enabled,
        async create(v) {
            if (search) {
                if (!v || Object.keys(v).length!==5 || !uuid(v.requestId) || !text(v.query,180) ||
                    !Number.isInteger(v.budget) || v.budget<1 || v.budget>100000 ||
                    !text(v.address,240) || v.address.trim().length<4 || v.consent!==true)
                    error(400,"請確認餐點需求、預算、配送地址及分享同意。");
                const result=await call("",{requestId:v.requestId,query:v.query.trim(),budget:v.budget,address:v.address.trim(),consent:true});
                if(result.data.request.requestId.toLowerCase()!==v.requestId.toLowerCase())error(502,"雲端 task ID 不符");
                return result;
            }
            if (!v || Object.keys(v).length!==(cart?7:6) || (cart&&v.cartConsent!==true) || !uuid(v.requestId) || !text(v.shop,120) ||
                 !text(v.item,120) || !Number.isInteger(v.quantity) || v.quantity<1 || v.quantity>20 ||
                 !text(v.address,240) || v.address.trim().length<4 || v.consent!==true)
                error(400,"請確認店家、餐點、數量、配送地址及分享同意。");
            const result=await call("",{requestId:v.requestId,shop:v.shop.trim(),item:v.item.trim(),
                quantity:v.quantity,address:v.address.trim(),consent:true,...(cart?{cartConsent:true}:{})});
            if (result.data.request.requestId.toLowerCase()!==v.requestId.toLowerCase()) error(502,"雲端 task ID 不符");
            return result;
        },
        async get(id) {
            if (!uuid(id)) error(400,"Invalid requestId");
            const result=await call("/"+encodeURIComponent(id));
            if (result.data.request.requestId.toLowerCase()!==id.toLowerCase()) error(502,"雲端 task ID 不符");
            return result;
        }
    };
}
export function isLocalQuoteRequest(req) {
    const host=req.headers.host||"";
    return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host) &&
        req.headers["x-muse-quote"]==="1" &&
        (!req.headers.origin || req.headers.origin==="http://"+host);
}
