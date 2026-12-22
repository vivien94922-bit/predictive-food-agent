# Gemini 設定

在 [Google AI Studio](https://aistudio.google.com/apikey) 建立 Gemini API 金鑰。在啟動伺服器的 PowerShell 視窗執行

```powershell
$env:GEMINI_API_KEY = "你的 Gemini API Key"
npm.cmd start
```

可選擇設定 `GEMINI_MODEL`，預設為 `gemini-3.5-flash-lite`。有設定 Gemini 金鑰時，對話解析與公開菜單搜尋優先使用 Gemini。模型失敗時，對話解析回到本機規則。

公開菜單使用 Google Search grounding，僅提供有來源的參考資訊。外送平台即時價格與可售狀態仍需平台資料。

金鑰只在目前 PowerShell 視窗有效。請勿將金鑰貼到聊天或提交至 Git。用量與費用依 Google AI Studio 的方案及模型而定。
