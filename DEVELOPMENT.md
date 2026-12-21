# AT Case Library｜跨裝置開發

[開發分支](https://github.com/atlifelabtw/medical-records-app/tree/at-dev) · [正式分支](https://github.com/atlifelabtw/medical-records-app/tree/main) · [分享站版本](https://at-case-connect.phwilson520.chatgpt.site/build.json)

## 換裝置
在可使用 GitHub 的雲端開發環境選取本儲存庫及 at-dev。新對話可以貼上這段話。

> 接續 AT Case Library，先讀 AGENTS.md 和 DEVELOPMENT.md，核對遠端 at-dev 與 main，告訴我目前版本和未完成事項。先在開發分支工作，保留正式站及使用者資料。

第一次在新電腦使用 Git，可執行

    git clone --branch at-dev https://github.com/atlifelabtw/medical-records-app.git
    cd medical-records-app
    node scripts/check-workspace.mjs

已有此分支的電腦，請先檢查 git status。工作目錄乾淨時，在 at-dev 執行 git pull --ff-only origin at-dev。若分支已分歧，先比對並合併，避免覆蓋另一台裝置的修改。

換裝置前先跑檢查、檢視差異、只提交本次相關檔案，推送到 at-dev。尚在功能分支時，請記下分支或 PR 連結。不同裝置不會自動取得本機未推送檔案或聊天紀錄。

## 建立分支時的進度
- 起點為 Build 51，main 提交 9ac28df。修正建置入口至 v14，保持原始發布檔不變。
- 分享版由 ChatGPT Sites 的 AT Case Library 維護，網址為 https://at-case-connect.phwilson520.chatgpt.site/ 。需在有權限的工作區開啟該站的最新來源。此 GitHub 儲存庫不含分享站部署設定。
- 仍需使用獨立空白組織和虛構資料，驗證新帳號首次建置及還原。不要拿個人正式病歷作測試。
