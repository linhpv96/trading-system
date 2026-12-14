# TRADING SYSTEM — Multi-page Application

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
- Các trang dùng chung CSS và thanh tab điều hướng.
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
