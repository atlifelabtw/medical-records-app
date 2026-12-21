# AT Case Library 開發交接

這是個人版程式。使用繁體中文溝通。從 build.json 和最新提交確認版本，README 的歷史版本說明可能較舊。

## 開始工作
- 先查 git status、git branch --show-current、git log -3 --oneline。確認沒有其他裝置未合併的改動。
- 共用開發分支是 at-dev，正式發布分支是 main。可用獨立功能分支，完成後合併回 at-dev。若 main 已前進，先檢查差異並整合，不強制推送。
- 使用 Node 22 或 24，執行 node scripts/check-workspace.mjs。離線檢查不需要登入、額外套件或 Supabase 密鑰。
- 進度請看 DEVELOPMENT.md。只讀取相關檔案，clinic-training-journal 是獨立專案。

## 修改與測試
- 主畫面 index.html、v2-app.js。樣式從 v14-style.css 串接，修改來源後執行 node scripts/build.mjs，再執行 node scripts/check-workspace.mjs。
- 網頁預設會連個人正式資料庫。功能測試使用隔離測試環境和虛構資料。不要將病歷、匯出檔、帳號、金鑰或授權資訊放入版本庫。
- 結束時說明完成項目、測試、未解事項及目前分支。換裝置前將要接續的改動提交並推送至開發分支，核對遠端版本。

## 發布
發佈 main 會影響正式站，依站長指示執行。發版時提高 build.json 的 build，更新 index.html 的資源版本與內嵌檢查、v2-app.js 的介面版本。分享站會檢查 GitHub main 和 Pages 的相容前端更新。分享版有自己的連線、OAuth、安裝及資料庫設定，禁止直接覆蓋。資料庫與後端改動需另外測試及部署。
