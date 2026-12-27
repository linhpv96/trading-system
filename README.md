## Release v2-chart-v2 – Multi-Timeframe BTC Charts
- Expanded the BTC Chart tab into three synchronized candlestick charts: Daily (1D / 30 days), 4H (7 days), and 1H (3 days).
- Added EMA 20, EMA 50, and EMA 200 to all charts; Volume is not displayed.
- Synchronized crosshair positions across the three timeframes using the nearest available candle timestamp.
- Added OKX WebSocket live candle updates for 1D, 4H, and 1H, with automatic reconnect and heartbeat.
- Added REST history initialization and a 5-minute REST refresh/reconciliation fallback.
- Existing trading tabs, calculations, and LocalStorage behavior are unchanged.

## Release v10.3
- Entry Management Balance is fixed (disabled) and defaults to 2,000.
- Removed the Setting History section, its LocalStorage read/write logic, and its related styles.
- Account Status Position Management uses a 500-step increment anchored at the minimum values: Volume starts at 0.01 (next step 500.01), and Entry Price starts at 0.00000001 (next step 500.00000001). The existing active Account Status form and dynamically rendered position editors already use these constraints; no calculation logic was changed.

## Release v9.1 – Account Status & Mobile Simulation History

## Release v10.1
- Entry Management connection success label shortened from `OKX · REST API · polling 30s` to `OKX`, matching Account Status.
- Simulation History `Use` button changed to blue with a consistent hover state.
- Improved mobile alignment and sizing of the `Use` action within each history card.
- No trading calculations, history persistence, or button behavior changed.

- Account Status Market Price keeps its latest successful Updated timestamp when Position Management triggers a UI re-render after Add/Delete; the 30-second REST polling timer continues independently.
- The successful Market Price connection label is shortened from `OKX · REST API · polling 30s` to `OKX`.
- Prevented overlapping Account Status REST polling cycles; a new cycle is skipped while the previous cycle is still in progress.
- Redesigned Entry Management Simulation History on mobile into compact three-column cards: Asset / Direction / Use on the first row, DCA Price / Volume / DCA Date on the second row, and a compact Saved timestamp footer.
- Desktop Simulation History table layout and existing history data are unchanged.

## Release v3
- Sửa lệch thanh navigation của tab 04 bằng cách đồng bộ `body padding` của cả 4 trang.
- Đồng bộ chiều rộng, chiều cao, vị trí, flex alignment, gap và kích thước từng tab.
- Desktop: body padding 14px; tab bar min-height 39px; tab height 29px; font-size 12px.
- Mobile: body padding 9px (có tính safe-area); tab bar min-height 34px; tab height 26px; font-size 10px.
- Không thay đổi nội dung nghiệp vụ, JavaScript tính toán hoặc LocalStorage keys.

## Market Price Update (REST API polling)
- Standardized Market Price retrieval on both Entry Management and Account Status to OKX REST ticker API polling every 30 seconds.
- Removed the Account Status WebSocket connection, heartbeat, reconnect and REST-fallback switching logic.
- Both tabs use the same BTC/ETH/XAU swap instruments, endpoint fallback order, 12-second request timeout, and `ticker.last` price field.
- Prevented overlapping polling cycles; Entry Management also deduplicates direct per-asset requests.
- On API errors, retain the last known price and mark it as stale instead of clearing it.
- No UI layout, trading calculations, Position Management behavior, or LocalStorage keys were intentionally changed.

# TRADING SYSTEM — Multi-page Application

## Release v8
- Account Status Market Price now uses a persistent OKX public WebSocket connection for live ticker updates across BTC, ETH and XAU.
- Added automatic WebSocket reconnection with exponential backoff and heartbeat timeout detection.
- Retained REST ticker polling as a fallback while the WebSocket is unavailable; overlapping fallback requests are prevented.
- Preserved connection state and live prices when Position Management re-renders after Add/Delete.
- Removed the two helper captions above Position Management and Position History.
- Reordered navigation across all pages: Entry Management, Account Status, Profit Allocation, Trading Rules.
- Updated page title numbering and made the root index redirect to Entry Management.


## Release v2
- Gỡ tab `04. Account Status` (module Account Status cũ) khỏi thanh điều hướng chính.
- Đổi tab `05. Portfolio & TP Simulator` thành `04. Account Status`.
- Đồng bộ kích thước, font-size, padding, line-height và khoảng cách thanh tab trên 4 trang chính.
- Giữ nguyên module `account-status.html` và các file nghiệp vụ liên quan trong source; chỉ bỏ liên kết khỏi navigation.
- Không thay đổi logic giao dịch, công thức tính toán hoặc LocalStorage keys.

## Release v1
- Đồng bộ kích thước, cỡ chữ, padding và khoảng cách của thanh điều hướng trên cả 5 trang.
- Đồng bộ danh sách và thứ tự 5 tab trên tất cả các trang; bổ sung Account Status và Portfolio & TP Simulator vào những trang còn thiếu.
- Giữ nguyên nội dung nghiệp vụ, JavaScript, công thức tính toán và LocalStorage keys.
- Đây là bản đánh số lại từ v1 theo yêu cầu; không phải thay đổi chiến lược giao dịch.

## Cấu trúc thư mục
```text
BTC-Trading-System/
├── index.html
├── components/
│   ├── entry-management.html
│   ├── profit-allocation.html
│   ├── account-status.html
│   ├── strategy-rules.html
│   └── portfolio-tp-simulator.html
├── docs/
│   ├── Trading.md
│   └── UI.md
└── assets/
    ├── css/
    │   ├── common.css
    │   ├── entry-management.css
    │   ├── profit-allocation.css
    │   ├── account-status.css
    │   └── strategy-rules.css
    └── js/
        ├── navigation.js
        ├── entry-management.js
        ├── profit-allocation.js
        └── account-status.js
```

## Cách chạy
1. Mở terminal tại thư mục gốc của dự án.
2. Chạy `python -m http.server 8000`.
3. Truy cập `http://localhost:8000`.

`index.html` sẽ tự động chuyển đến `components/entry-management.html`.

## Nguyên tắc tách trang
- Giữ lại nội dung giao diện, IDs, hàm xử lý, công thức và LocalStorage keys từ file nguồn `index(5).html`.
- Chỉ chuyển phần Entry Management sang `entry-management.html`, Profit Allocation sang `profit-allocation.html`, Account Status sang `account-status.html`, Strategy Rules sang `strategy-rules.html`.
- Cả 5 trang dùng chung CSS điều hướng và cùng một danh sách 5 tab.
- Campaign và Allocation History vẫn lưu bằng LocalStorage trên cùng origin.
- Entry Management tiếp tục giữ 4 Accounts theo chiến lược hiện tại.
- Account Status là khu vực quản lý riêng Account 1 và Account 2, mỗi Account tối đa 3 Positions; không thay đổi Entry Management.
- Account Status dùng Balance mặc định 1,000 USD và Margin Leverage mặc định 3x cho mỗi Account, áp dụng chung cho tối đa ba Positions trong Account; Max Volume tự động tính bằng Balance × Margin Leverage; tính Quantity, Position Value, Initial Margin ước tính, Unrealized PnL và Account Leverage.
- Mark Price được nhập thủ công; dữ liệu Account Status hiện chỉ tồn tại trong phiên làm việc và không lưu sau khi refresh.
- Estimated Liquidation Price và Risk Parameters không thuộc phạm vi giao diện Account Status hiện tại.


## Account Status v9
- Removed Estimated Liquidation Price and the Risk Parameters section.
- Removed the Active Positions counter and Calculate button.
- Set Account Status defaults: Balance 1,000 USD (step 500), Margin Leverage 5x (step 1), Max Volume = Balance × Margin Leverage (disabled), and Position Size 2,000 USD (step 500).
- Added automatic Margin Limit Exceeded checking when all started Positions are complete; alert amounts use whole-dollar formatting and omit the excess-volume instruction line.


## Profit Allocation v10
- Reorganized the allocation table into Reinvestment and Cashout, with Cashout subdivided into Personal and Wife.
- Added editable ratio SelectBoxes for Reinvestment (default 40%) and Personal (default 30%), each offering 20% through 80% in 10% increments.
- Cashout Ratio and Wife Ratio are automatically calculated as the complementary percentages.
- Ratio changes update the allocation preview immediately; Save to History records the allocation.
- Saved the selected ratios in the session draft and retained existing allocation history compatibility.


## Profit Allocation v11
- Standardized the allocation table row heights and displayed Cashout Ratio and Wife Ratio as disabled SelectBoxes.
- Constrained the Realized Profit and Exchange Rate input widths for a more compact layout.
- Renamed Calculate to Save to History.
- Renamed the Allocation History columns to Cashout (VND), Personal (VND), and Wife (VND), and removed FX Rate.


## Account Status v13
- Default Margin Leverage is 3x; default Position Size is 1,000 USD.
- Consolidated Position History is displayed once below Account 1 and Account 2, with six fixed rows: Account 1 / Positions 1–3 and Account 2 / Positions 1–3.
- Editing a completed Position automatically updates its corresponding History row; editing a Position never creates additional snapshot rows.
- Clearing a Position removes only that Position's corresponding History row. The shared Clear History button clears all six History slots.
- Each Account retains its Save to History button for explicitly saving all started, completed Positions in that Account.
- Position History is stored in browser localStorage and remains available after page refresh. Existing v12 snapshot data is migrated by keeping the latest record for each Account / Position pair.


## Account Status v14
- Restores Symbol, Side, Size, Entry Price and Mark Price from the matching Account / Position History record when the page loads.
- If no History record exists, defaults to BTC, LONG and 1,000 USD, with Entry Price and Mark Price empty.
- When Max Positions increases, newly visible Position rows are populated from their corresponding History records, falling back to the same defaults when no record exists.
- Reorganized the five Account Summary cards into a three-column grid, resulting in two rows.


## Profit Allocation v16
- Reduced the font size of all Reinvestment, Cashout, Personal and Wife Ratio SelectBoxes to 10px.
- Kept the existing SelectBox width and touch padding; no calculation or ratio behavior changed.


## Responsive UI v17
- Added iPhone portrait responsive layouts across all four tabs.
- Navigation tabs remain on one horizontally scrollable row.
- Entry Management tables and Account Status Position Management / Position History transform into labelled cards on mobile.
- Profit Allocation rows transform into compact cards; Ratio SelectBox font remains 10px.
- Account Summary remains one horizontal, scrollable row.
- Added iOS safe-area support and mobile-friendly form control sizing.
- Desktop layouts and existing JavaScript calculations / LocalStorage logic are retained.


## Entry Management v21
- Renamed Account Management to Account Simulation.
- Added a fixed four-row Simulation History (one row per Account) with Entry Price, Volume, Entry Date, next DCA Price / Date, and Last Updated.
- A successful Account Calculate action automatically updates the corresponding History row and its next DCA projection.
- Added Save Simulation and Clear History actions. Saved simulation data and Trading Settings are restored into Entry Management after page reload.
- On mobile, Entry Price and Volume are explicitly aligned on the same row, and Trading Direction is constrained to the same field width as the other Trading Settings controls.


## v43 Updates
- Removed the requested introductory/helper copy from the Trading Rules page.
- Added persistent Trading Setting History in Entry Management. Each distinct Balance, Leverage, Direction, DCA Deviation or DCA Interval setting is recorded with a timestamp. The latest saved settings are restored when the page is opened. Resetting the simulation does not clear this settings history.

## v48 — Portfolio & TP Simulator
- Added a dedicated `05. Portfolio & TP Simulator` tab; existing Entry Management, Profit Allocation, Account Status and Trading Rules pages remain separate.
- Portfolio positions are organized by BTC, ETH and XAU, with up to three independent Entries per asset (nine total).
- Added shared Current Price inputs per asset, editable Balance and Leverage, estimated Notional / Margin monitoring, and portfolio / asset summaries.
- Each Entry has independent TP levels. TP deviations are measured from its original Entry Price; close percentages are calculated from the Entry's original Quantity.
- TP execution is manual. Marking a TP as Filled asks for the actual fill price and records close Quantity, close Value, Realized PnL and execution timestamp.
- Portfolio data is stored separately under `portfolioTpSimulator_v1` in LocalStorage. Reset TP Simulation clears execution records while retaining Entries and TP settings.
- Simulation only; no exchange connectivity, order placement, fees, funding or slippage calculations.


## v49 — Portfolio & TP Simulator Refinements
- Standardized displayed currency labels in Portfolio & TP Simulator from USDT to USD.
- Updated numeric formatting to omit unnecessary trailing decimal zeros (for example, 6,000 instead of 6,000.00) while retaining up to two decimal places when needed.
- Removed the two requested simulation / exchange-margin explanatory notices from the page.
- Fixed Add Entry rendering: the TP renderer previously referenced a Filled record before initializing it, causing a runtime ReferenceError when an Entry was added.
- Matched the Portfolio page's desktop and mobile typography / spacing more closely to 02. Entry Management.
- Expanded each Entry's TP table to show Close Quantity, expected or actual Close Value in USD, and Realized / Expected PnL per TP level. Added total expected Close Value and total expected PnL for the configured TP allocation.

## v50 — Portfolio & TP Simulator Layout and Shared TP Configuration
- Constrained the Maximum Position Volume and Maximum Used Margin value fields to compact widths.
- Consolidated each asset's Current Price and TP Configuration into a compact BTC / ETH / XAU settings card.
- Moved TP Deviation and Close Percentage settings to the asset level; all Entries of the same asset now share the same TP configuration.
- Limited each asset to a maximum of three TP levels, with Add / Remove controls in the asset settings card.
- Removed the Close Quantity column from each Entry's TP table while retaining the quantity calculation internally for Close Value and PnL.
- Simplified asset price labels to BTC, ETH and XAU and removed price-entry placeholders.
- Removed confirmation dialogs from Delete Entry, Remove TP, Reset TP Simulation and Reset Portfolio actions; those actions now execute immediately.
- Migrated existing v49 per-Entry TP settings into shared per-asset settings while preserving TP Filled states and execution records.

## Portfolio & TP Simulator v51
- Renamed Maximum Position Volume (USD) to Maximum Volume (USD) and aligned its field width with the other Portfolio Configuration fields.
- Removed Maximum Used Margin (USD) and the separate Margin Management section.
- Moved TP Deviation (%) and Close (%) into one portfolio-wide configuration shared by BTC, ETH and XAU.
- Kept Current Price inputs per asset under Asset Settings.
- Consolidated Position Management into one table with a maximum of 3 Entries across the entire Portfolio.
- Each Entry row displays Asset, Direction, Entry Price, Volume, and TP1–TP3 Price / Value / PnL. Compact Mark Filled controls remain available within the TP PnL cells; Edit and Delete controls remain at row level.
- Simplified Portfolio Summary to Balance, Equity, PnL and Remaining Volume (Maximum Volume minus the sum of original Entry Volumes).
- Preserved the existing LocalStorage key and migrated v50 per-asset TP settings into one shared TP configuration, retaining existing filled TP records by TP level.


## v52 Updates
- Fixed Portfolio Configuration field sizing and combined Portfolio settings, shared TP Deviation/Close, and BTC/ETH/XAU Current Prices into one compact horizontal table.
- Reworked Position Management into one card per Entry, with Volume before Entry Price and a separate compact TP1–TP3 detail table.
- Removed the Mark Filled action; TP Price, Value, and PnL are presented as calculated targets. Existing v51 filled records remain preserved for data compatibility.


## v53 – Portfolio Configuration & Position Management
- Replaced the Portfolio Configuration table with three compact field-based rows: core settings, horizontal TP configuration, and asset prices.
- Combined each Entry's asset/direction/volume/entry-price fields and TP breakdown into one card/table group with an Entry heading.
- Removed the Action column; Volume and Entry Price are editable inline, with Delete moved to the Entry heading.
- Preserved the existing LocalStorage key and position/TP calculation model.


## v54 – Asset Setting & Entry History
- Renamed Portfolio Configuration to Asset Setting and removed the Take Profit label above the TP matrix.
- Expanded the TP matrix to full width, reduced numeric field height, and placed the Close percentage validation note beneath it.
- Set Close (%) spinner increments to 10; BTC Current Price increments to 500 and ETH/XAU increments to 100.
- Renamed Position headings and added a fixed three-slot Entry History. History snapshots update when a position is created or edited; deleting a position does not erase its historical snapshot, and reusing that slot replaces its snapshot.


## Release v4 – OKX Current Price (Account Status)
- Added automatic BTC, ETH and XAU price retrieval from OKX public ticker REST API.
- Instruments: BTC-USDT-SWAP, ETH-USDT-SWAP and XAU-USDT-SWAP.
- Prices use the latest traded price (`last`) and refresh every 30 seconds.
- Current Price fields are read-only; last successful values remain available if an API request fails.
- Displays per-asset connection status and the last market-data timestamp.
- Market prices remain intact when Reset Portfolio is used.
- No API key or backend is required.


## Release v5
- Tab 04 OKX price source labels display BTC-USDT, ETH-USDT and XAU-USDT while retaining the existing Swap instrument IDs for data retrieval.
- Tab 02 Entry Management now supports BTC, ETH and XAU selection.
- Current Price is read-only, fetched from OKX Public Ticker API for the selected asset, refreshed every 30 seconds, and cached in LocalStorage.
- Active Campaign locks its selected asset; current price updates continue for that asset and update the Campaign's live price used by Simulation History.
- Trading Setting History now records the selected asset.


## Version 6 Updates
- Removed redundant asset-specific "Current Price" labels from Tab 04 while retaining accessible field labels.
- Separated the three live OKX market prices (BTC, ETH, XAU) into one dedicated horizontal quote strip in Tab 02.
- Made all six Trading Settings editable through Edit Settings during an active Campaign; saving settings records the updated configuration.
- Corrected Trading Setting History column order and expanded it to show all six settings plus update time.
- Updated the active Campaign asset and its quote together; Account Simulation and Simulation History recalculate unrealized PnL from that asset's latest OKX price.
- Refreshes all three asset quotes every 30 seconds and retains cached prices if a request fails.

## v7 – Mobile UI refinement
- Standardized the BTC, ETH and XAU live-price cards across Tab 02 and Tab 04, including asset and OKX instrument labels.
- Kept all three market prices on one row on mobile and aligned the displayed price font size.
- Reduced mobile typography for Tab 04 Position Management and Account Settings controls.
- Reduced mobile typography for Tab 02 Account Simulation A1/A2/A3 inputs and values.

## v8 – Unified Current Market Price UI
- Standardized the BTC/ETH/XAU market-price tiles in Tab 02 and Tab 04 for desktop and mobile.
- Each asset and its current price now appear on one compact line; removed the redundant `OKX · ASSET-USDT` label from the visible UI.
- Kept live price polling, cached values, and status/update metadata in the application logic while hiding secondary status text from the compact quote strip.
- Tab 04 now uses the same three-column quote strip and typography scale as Tab 02.


## v9 – Current Market Price Status & Contrast
- Khôi phục thông tin trạng thái kết nối OKX và thời điểm cập nhật giá trên Current Market Price của Tab 02 và Tab 04.
- Hiển thị trạng thái kết nối và Updated time ở hàng metadata riêng bên dưới Asset + Price; giữ giá và tên tài sản trên cùng một dòng.
- Tăng độ tương phản: giá màu xanh đen đậm, Asset màu slate, nền Card sáng và viền nhẹ; trạng thái kết nối thành công dùng màu xanh lá.
- Đồng bộ kiểu chữ, khoảng cách và responsive giữa Tab 02 và Tab 04; giữ nguyên cơ chế fetch OKX, chu kỳ cập nhật và LocalStorage.

## v10 – Current Market Price Responsive Dashboard
- Reworked Current Market Price in Tab 02 and Tab 04 to follow the supplied reference layout: title and OKX connection badge in the header, three stacked asset/price cards, and a single Updated timestamp in the footer.
- Restored visible connection and update metadata without repeating them inside each asset card.
- Matched desktop styling across both tabs and added mobile-specific sizing, three-column card constraints, and narrower-screen font adjustments to prevent quote clipping.
- Kept the existing OKX polling, per-asset quote values, cache, and status tracking logic; the header status summarizes all three assets and the footer shows the latest successful update time.


## v11 – Market Price UI consistency
- Renamed the market-price heading to `Market Price` in Tab 02 and Tab 04.
- Standardized asset labels as `BTCUSD`, `ETHUSD`, and `XAUUSD`.
- Removed the `USD` suffix from displayed market-price values in Tab 02 to match Tab 04.
- Reduced asset-label emphasis and removed bold emphasis from the OKX connection text.
- Matched heading typography, label color, and label weight across both tabs.

## v12 – Account Settings typography alignment
- Kept Tab 02 Trading Settings unchanged as the typography reference.
- Matched Tab 04 Account Settings desktop input text to 14px and mobile input text to 12px.
- Matched Account Settings control heights and padding to Tab 02 (42px desktop, 32px mobile).
- Normalized Account Settings labels to 12px across desktop and mobile.
- Matched the Max Volume output typography and control dimensions to the adjacent inputs.

## v13 – Mobile Account Settings input sizing
- Matched Tab 04 Initial Balance (USD) and Leverage (x) fields to Tab 02 Balance (USD) on mobile.
- Applied the same 600px mobile breakpoint as Tab 02, preventing desktop-sized 14px text at widths from 561px to 600px.
- Standardized mobile input font size to 12px, height to 32px, and padding to 5px 6px.
- Left Tab 02 unchanged.


## v2-complete – Account Status refinements
- Removed Reset TP Simulation and its handler. It cleared TP fill simulation records and re-rendered the page; it was not required for normal account management.
- Position History and Position Management headers now use Volume and Entry Price without the `(USD)` suffix.
- TP configuration now contains TP1 and TP2 only, with default close allocations of 60% and 40%. TP3 is removed from the position TP tables.
- Added a position-level PnL column immediately after Entry Price, showing current unrealized PnL for that position using its remaining quantity and current market price.
- Legacy TP3 configuration and TP3 fill records are excluded during LocalStorage migration; first two deviations are retained and allocations standardized to 60% / 40%.

## Entry Management v5 — Reliability Fixes
- Khôi phục `tradingSettingsUnlocked`, `setCampaignControls()` và `toggleTradingSettings()` bị thiếu trong bản v4; tránh lỗi JavaScript làm dừng quá trình khởi tạo trước khi gọi OKX.
- Khôi phục `openDatePicker()` và `handleDatePickerChange()` để nút lịch mở native date picker và cập nhật ngày vào trường A1.
- Dùng production REST host chính thức `openapi.okx.com` trước, tự fallback sang `www.okx.com` nếu host đầu tiên không phản hồi.
- Trạng thái kết nối OKX tổng thể bám theo tài sản đang chọn; lỗi của tài sản khác không còn làm trạng thái của tài sản đang chọn bị báo sai.
- Đổi nhãn cột `ENTRY / DCA PRICE` thành `DCA PRICE`, `ENTRY / DCA DATE` thành `DCA DATE` trong Account Simulation và Simulation History.


## Release v10.2 – Entry Management & Account Status UI

- Entry Management: Balance remains enabled; Asset, Leverage, Direction, DCA Deviation and Days Elapsed remain disabled until Edit Settings is selected, including before a Campaign starts.
- Renamed Balance (USD) to Balance and Trading Direction to Direction, including Setting History.
- Removed the Simulation History empty-state message; no-history state now renders an empty table body.
- Account Status: renamed Initial Balance (USD) to Balance, Leverage (x) to Leverage, Max Volume (USD) to Max Volume, and Volume (USD) to Volume.
- Set Volume and Entry Price numeric spinner increments to 500 in the Position Management form and editable position rows.
- Replaced the Vietnamese empty-state text with: “No entries yet. Add up to 5 entries to the portfolio.”
- No trading calculations, position limits, TP rules or persistence keys were changed.


## Release v10.4 – Position Management numeric increments

- Corrected Volume and Entry Price spinner constraints in the Position Management form and editable position rows.
- Both fields now use `min=0` and `step=500`, so spinner increments follow 0 → 500 → 1,000 instead of starting from the previous fractional minimums (0.01 and 0.00000001).
- New-entry fields initialize at 0; the existing validation still requires positive Volume and Entry Price before an entry can be added.
- Existing position values, calculations, and stored data are preserved.


## Release v2-complete – BTC Chart tab
- Added a standalone `05. BTC Chart` tab without modifying existing Entry Management, Account Status, Profit Allocation or Trading Rules logic.
- Displays BTC-USDT-SWAP 4H candlesticks and volume for the latest seven days, using confirmed candles only.
- Loads public market candles from OKX without API credentials and refreshes every 60 seconds; includes manual refresh and connection/error status.
- Uses TradingView Lightweight Charts from its public CDN. Internet access is required to load the chart library and market data.


## Release: BTC Chart refinements
- Reordered the navigation so 04. BTC Chart precedes 05. Trading Rules.
- Reordered charts: 1H (2 days), 4H (7 days), Daily (30 days).
- Added EMA 100 to all three charts.
- Added per-chart collapse/expand controls and responsive chart heights.
- Aligned BTC Chart typography and navigation styles with the other tabs.
- WebSocket remains the live data source; REST polling runs every 5 minutes only while WebSocket is disconnected.
- REST resynchronization preserves the user's zoom/scroll range after the initial chart load.


## Release: Market Charts v4
- Replaced the 1H / 4H / Daily chart stack with three 4H charts: BTC-USDT-SWAP, ETH-USDT-SWAP and XAU-USDT-SWAP.
- All markets use OKX public REST candles for initial/history loading and OKX business WebSocket `candle4H` subscriptions for live updates; REST polling remains a 5-minute fallback while WebSocket is unavailable.
- Removed EMA legend labels and right-scale last-value labels while retaining EMA 20/50/100/200 overlay lines.
- Preserved synchronized crosshair, per-chart collapse/expand, manual refresh and 7-day visible range.
- Each market loads independently; an unavailable instrument does not prevent the other charts from rendering. XAU is the OKX XAU-USDT perpetual contract, not a guaranteed exact proxy for spot XAU/USD.
- No other tab logic or trading calculations were changed.


## v2-chart-v5 – Navigation update
- Reordered Tabs 03 and 04 so Charts appears before Profit.
- Renamed the five tabs to Entries, Accounts, Charts, Profit, and Rules.
- Updated navigation labels consistently across all component pages and page titles.


## v6 – Charts UI cleanup
- Removed the Market Charts heading, subtitle, global source/connection explanatory footer, and XAU contract note from Tab 03.
- Shortened the visible instrument headings to BTC-USDT, ETH-USDT, and XAU-USDT. OKX instrument IDs in the data layer remain unchanged.
- Renamed the expanded-state chart control from “Thu gọn” to “Collapse”.
- No chart data, indicator, WebSocket/REST, or trading logic changed.


## v7 – Charts status and controls layout
- Renamed the expanded chart control to “Expand”; “Collapse” remains the label while a chart is expanded.
- Shortened the connected WebSocket status from “Live · OKX WebSocket” to “Live”.
- Moved the Live status and Refresh button into the same metadata row as Data Connection and Last Updated (UTC+7).
- Kept the metadata row responsive: the action controls occupy a full row on narrow screens.
- No market-data subscriptions, refresh intervals, chart calculations, or trading logic changed.


## v8 Update
- Tab 03 Charts: removed the Live label beside Refresh.
- Removed the Last 7 Days and candle-count labels from the charts.
- Preserved chart logic from v7; status updates safely no-op when the status element is not rendered.
