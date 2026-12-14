# 旅帳 v2（PWA + Firebase）

出國旅遊記帳網頁 App：多幣別、自動匯率（含歷史匯率）、分帳結算、換匯與現金剩餘、統計圖表、離線記帳、雲端同步。
可在三星手機「加到主畫面」當 App 使用。

## 檔案

| 路徑 | 用途 |
|---|---|
| `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js` | App 本體（放上 GitHub Pages 的就是這些） |
| `js/config.js` | **Firebase 設定填這裡** |
| `firestore.rules` | 資料庫安全規則（貼到 Firebase 主控台） |
| `migration/legacy-data.json` | 從舊版 Google 試算表匯出的資料（**不會**上傳 GitHub） |
| `legacy-gas/` | 舊版 GAS 程式（**不會**上傳 GitHub） |
| `serve.ps1` | 本機測試伺服器：`.\serve.ps1` 後開 http://localhost:5173 |

## 一、設定 Firebase（約 10 分鐘，免費方案就夠用）

1. 到 https://console.firebase.google.com →「建立專案」，名稱隨意（例如 `travelapp`），Google Analytics 可以關掉。
2. **Authentication**：左側「建構 → Authentication → 開始使用」→「登入方式」→ 啟用 **Google** → 選支援電子郵件 → 儲存。
3. **Firestore**：左側「建構 → Firestore Database → 建立資料庫」→ 位置選 `asia-east1 (台灣)` →「以正式版模式啟動」。
   建好後到「規則」分頁，把 `firestore.rules` 的內容整個貼上 →「發布」。
4. **網頁應用程式**：專案總覽旁齒輪「專案設定」→ 下方「你的應用程式」→ 點 `</>`（網頁）→ 暱稱隨意，**不用**勾 Hosting → 註冊。
   畫面上會出現 `const firebaseConfig = { apiKey: ..., ... }`，把這整段複製給 Claude（或自己貼進 `js/config.js`）。
5. 放上 GitHub Pages 後，回到「Authentication → 設定 → 授權網域」新增 `你的帳號.github.io`。

> `apiKey` 等設定值不是密碼，公開在網頁上是正常的；保護資料的是第 3 步的安全規則（只有登入的你能讀寫自己的資料）。

## 二、放上 GitHub Pages

```powershell
winget install Git.Git
gh auth login
```
然後在 Claude 這邊說「發佈」，會建立 repo、推上去並開啟 Pages。網址會是 `https://你的帳號.github.io/travelapp/`。

## 三、搬舊資料

1. 在**電腦**的 Chrome 開啟上面的網址 → 用 Google 登入。
2. 設定 → 匯入資料 → 選 `migration/legacy-data.json` → 開始匯入。
3. 手機用同一個 Google 帳號登入，資料會自動同步過去。（重複匯入不會產生重複資料，同 ID 會覆蓋。）

## 四、裝到三星手機

用 Chrome（或 Samsung Internet）開網址 → 選單 →「加到主畫面／安裝應用程式」。
第一次開啟需要網路，之後沒網路也能開、也能記帳，連線後自動上傳。

## 分帳規則（沿用舊版）

- 付款人空白 = 我。
- 沒開「分攤」：這筆算我的；如果是旅伴付的，就是他幫我代墊。
- 開「分攤」：沒選參與者 = 我 + 全部旅伴平分；可只選部分人；也可替每個人填自訂金額（原幣）。
- 備註打「(分)」會自動開啟分攤。

## 更新網站

改完 commit + push；並把 `sw.js` 的 `CACHE`、`js/app.js` 的 `APP_VERSION`、`index.html` 裡 `app.css?v=`、`app.js?v=` 的版本號一起 +1，手機和電腦才不會新舊檔案混用。
