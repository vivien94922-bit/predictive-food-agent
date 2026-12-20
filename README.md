# Predictive Food Agent｜飯糰助理

## 執行

需要 Node.js 24 以上。在 PowerShell 執行

```powershell
Set-Location "C:\Users\willy\OneDrive\桌面\系統分析"
node server.mjs
```

開啟 http://127.0.0.1:3000 。保持終端機開啟。可選設定 OPENAI_API_KEY 與 OPENAI_MODEL 供需求解析使用。

## 操作

開啟後允許定位。輸入「想喝紅茶，預算 200 元」，或按語音輸入。查看店家比較後選擇店家，填寫確認資料，建立待執行請求。輸入「訂單」查看紀錄，輸入「回饋」填寫評價。按設定編輯禁忌、餐時與勿擾時間。

此版本不會送出真實訂單或扣款。平台核准與執行服務仍待串接。詳見 FRONTEND_SPEC.md。

## 結構

- index.html、styles.css　對話外殼與響應式樣式
- agent.mjs　對話元件、定位、設定與請求流程
- agent-logic.mjs　意圖、排序、確認與回饋規則
- server.mjs　本機 HTTP 與模型解析
- foodpanda.mts　店家資料轉接
- request.mjs　舊版需求解析
- tests/　自動測試
- app.js、logic.js、產品設計文件　先前原型與設計資料

## 測試

```powershell
node --test tests/*.test.mjs
```
