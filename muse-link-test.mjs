import http from "node:http";

const PORT = 8787;

const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method === "GET" && req.url === "/api/muse/health") {
        res.writeHead(200);

        res.end(JSON.stringify({
            success: true,
            service: "Predictive Food Agent",
            message: "飯糰助理 Muse 串接測試 API 運作正常",
            timestamp: new Date().toISOString()
        }));

        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({
        success: false,
        message: "找不到指定的 API"
    }));
});

server.listen(PORT, "127.0.0.1", () => {
    console.log("飯糰助理 Muse 串接測試已啟動");
    console.log(`http://127.0.0.1:${PORT}/api/muse/health`);
});