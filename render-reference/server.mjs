import http from "node:http";
import { createHash, timingSafeEqual, randomUUID } from "node:crypto";
import pg from "pg";
import { initQuoteStore, cleanupQuotes, routeQuote } from "./quote-routes.mjs";

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.MUSE_API_KEY;
const DATABASE_URL = process.env.DATABASE_URL;

if (!API_KEY || API_KEY.length < 32 || !DATABASE_URL) {
    throw new Error("請設定 MUSE_API_KEY 和 DATABASE_URL");
}

const pool = new pg.Pool({
    connectionString: DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000
});

await pool.query(`
    CREATE TABLE IF NOT EXISTS muse_test_requests (
        request_id UUID PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'claimed', 'completed')),
        claim_id UUID,
        result JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        claimed_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ
    )
`);
console.log("PostgreSQL 連線與測試資料表初始化成功");
const WEBSITE_KEY = process.env.WEBSITE_API_KEY;
await initQuoteStore(pool);
await cleanupQuotes(pool);
pool.on("error", error => console.error("DB pool error:", error.code || "internal"));
setInterval(() => cleanupQuotes(pool).catch(error => console.error("Quote cleanup:",error.code || "internal")), 3600000).unref();
console.log("Muse 查價任務資料表初始化成功");

const hash = value => createHash("sha256").update(value).digest();
const authorized = req => timingSafeEqual(
    hash(req.headers.authorization || ""),
    hash(`Bearer ${API_KEY}`)
);
const uuid = value => typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function reply(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
}

function fail(status, message) {
    throw Object.assign(new Error(message), { httpStatus: status });
}

async function readJson(req) {
    if ((req.headers["content-type"] || "").split(";")[0]
        .trim().toLowerCase() !== "application/json") {
        req.resume();
        fail(415, "Content-Type 必須為 application/json");
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 4096) {
            req.resume();
            fail(413, "Payload too large");
        }
        chunks.push(chunk);
    }
    let data;
    try {
        data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        fail(400, "Invalid JSON request");
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        fail(400, "JSON 必須為物件");
    }
    return data;
}

function info(row) {
    return {
        requestId: row.request_id,
        type: "connection_test",
        status: row.status,
        createdAt: row.created_at,
        claimedAt: row.claimed_at,
        completedAt: row.completed_at,
        result: row.result
    };
}

const BASE = "/api/muse/order-requests";
const server = http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url, "http://localhost");
        const path = url.pathname;
        const method = req.method;

        if (method === "GET" && path === "/") {
            return reply(res, 200, {
                service: "Predictive Food Agent Bridge",
                status: "online"
            });
        }
        if (await routeQuote({req,res,url,pool,websiteKey:WEBSITE_KEY,museKey:API_KEY,readJson,reply})) return;
        if (!authorized(req)) {
            req.resume();
            return reply(res, 401, { success: false, message: "Unauthorized" });
        }

        if (method === "GET" && path === "/api/muse/health") {
            return reply(res, 200, {
                success: true, service: "Predictive Food Agent",
                message: "Muse 雲端 API 驗證成功",
                requestId: randomUUID(), timestamp: new Date().toISOString(),
                authenticated: true
            });
        }

        if (method === "POST" && path === "/api/muse/echo") {
            const data = await readJson(req);
            if (data.message !== "muse-link-test" ||
                data.testId !== "post-test-001" || Object.keys(data).length !== 2) {
                fail(400, "測試資料格式不正確");
            }
            return reply(res, 200, {
                success: true, service: "Predictive Food Agent",
                message: "Muse POST 雙向傳遞測試成功",
                received: data, requestId: randomUUID(),
                timestamp: new Date().toISOString(), authenticated: true
            });
        }

        if (method === "GET" && path === "/api/muse/db-health") {
            await pool.query("SELECT 1");
            return reply(res, 200, {
                success: true, authenticated: true, database: "connected",
                timestamp: new Date().toISOString()
            });
        }

        if (method === "POST" && path === BASE) {
            const data = await readJson(req);
            if (!uuid(data.requestId) || data.type !== "connection_test" ||
                Object.keys(data).length !== 2) fail(400, "僅接受測試任務");
            const inserted = await pool.query(
                "INSERT INTO muse_test_requests (request_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING *",
                [data.requestId]
            );
            const row = inserted.rows[0] || (await pool.query(
                "SELECT * FROM muse_test_requests WHERE request_id = $1",
                [data.requestId]
            )).rows[0];
            return reply(res, inserted.rowCount ? 201 : 200, {
                success: true, duplicate: !inserted.rowCount, request: info(row)
            });
        }

        if (method === "GET" && path === BASE) {
            if (url.searchParams.get("status") !== "pending")
                fail(400, "請指定 status=pending");
            const result = await pool.query(
                "SELECT * FROM muse_test_requests WHERE status = 'pending' ORDER BY created_at LIMIT 50"
            );
            return reply(res, 200, { success: true, requests: result.rows.map(info) });
        }

        const match = path.match(/^\/api\/muse\/order-requests\/([^/]+)(?:\/(claim|result))?$/);
        if (match) {
            const [, id, action] = match;
            if (!uuid(id)) fail(400, "Invalid requestId");
            if (method === "GET" && !action) {
                const row = (await pool.query(
                    "SELECT * FROM muse_test_requests WHERE request_id = $1", [id]
                )).rows[0];
                if (!row) fail(404, "Request not found");
                return reply(res, 200, { success: true, request: info(row) });
            }
            if (method === "POST" && action === "claim") {
                const data = await readJson(req);
                if (!uuid(data.claimId) || Object.keys(data).length !== 1)
                    fail(400, "Invalid claimId");
                const result = await pool.query(`
                    UPDATE muse_test_requests
                    SET status = 'claimed', claim_id = $2,
                        claimed_at = COALESCE(claimed_at, NOW())
                    WHERE request_id = $1 AND
                      (status = 'pending' OR
                       (status = 'claimed' AND claim_id = $2))
                    RETURNING *
                `, [id, data.claimId]);
                if (!result.rowCount) fail(409, "任務不存在、已被領取或已完成");
                return reply(res, 200, { success: true, request: info(result.rows[0]) });
            }
            if (method === "POST" && action === "result") {
                const data = await readJson(req);
                if (!uuid(data.claimId) || data.message !== "queue-roundtrip-ok" ||
                    Object.keys(data).length !== 2) fail(400, "僅接受指定測試結果");
                const value = JSON.stringify({ message: data.message });
                const result = await pool.query(`
                    UPDATE muse_test_requests
                    SET status = 'completed', result = $3::jsonb,
                        completed_at = COALESCE(completed_at, NOW())
                    WHERE request_id = $1 AND claim_id = $2 AND
                      (status = 'claimed' OR
                       (status = 'completed' AND result = $3::jsonb))
                    RETURNING *
                `, [id, data.claimId, value]);
                if (!result.rowCount) fail(409, "任務狀態或 claimId 不符合");
                return reply(res, 200, { success: true, request: info(result.rows[0]) });
            }
        }
        req.resume();
        return reply(res, 404, { success: false, message: "Endpoint not found" });
    } catch (error) {
        if (!error.httpStatus) console.error("API error:", error.code || "internal");
        if (!res.headersSent && !res.destroyed) {
            reply(res, error.httpStatus || 500, {
                success: false,
                message: error.httpStatus ? error.message : "Internal server error"
            });
        }
    }
});
server.listen(PORT, "0.0.0.0", () => {
    console.log(`飯糰助理 Muse Bridge 已啟動，Port: ${PORT}`);
});
