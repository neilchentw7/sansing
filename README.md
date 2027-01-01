# 三星蔥的一生

線上遊玩：https://neilchentw7.github.io/sansing/

宜蘭三星蔥種植小遊戲：從整地、鋪草、分株、插蔥、顧水、除蟲、拔蔥、洗蔥、吹乾到裝箱，十關各 100 分、滿分 1000 分，結算後取得農夫卡、下載紀念桌布，也可以登上排行榜。

純 HTML、CSS、JavaScript，沒有建置步驟。主題曲「三聲長」由 Neil 製作，包在 `js/song.js`。直接用瀏覽器打開 `index.html` 就能玩（字型由 Google Fonts 載入）。

| 檔案 | 內容 |
| --- | --- |
| `js/levels.js` | 十個關卡、譜面、難度參數、農法知識、卡片等級分數 |
| `js/art.js` | 角色與場景繪圖 |
| `js/audio.js` | 即時合成的音效、關卡裡的淡背景音樂、主題曲播放 |
| `js/song.js` | 主題曲「三聲長」（選單和地圖播放） |
| `js/voice.js` | 麥克風出聲偵測（只看有沒有出聲與時機，不錄音） |
| `js/shake.js` | 手機搖晃偵測（第 10 關） |
| `js/board.js` | 排行榜，資料庫網址填在 `Board.URL` |
| `database.rules.json` | 排行榜資料庫的存取規則 |
| `js/wallpaper.js` | 農夫卡與桌布 |
| `js/main.js` | 畫面流程、輸入、存檔 |

## 排行榜資料庫

GitHub Pages 只能放網頁，不能存資料，所以排行榜用 Firebase Realtime Database（專案 `sansing-game`，免費方案）。網址寫在 `js/board.js` 的 `URL`，它不是密碼，可以公開。

- 存取規則是 `database.rules.json`。修改後要到 Firebase 主控台的「規則」分頁貼上並發布。
- 要刪除紀錄，請在主控台的「資料」分頁操作，網頁上不能刪。
- 首頁的遊玩人數存在 `stats`：一台裝置算一人，每次打開網頁開始玩算一回，只記數字。
- 成績由玩家的瀏覽器送出，規則只能擋掉格式不對或超過 1000 分的資料，擋不住刻意作假。
