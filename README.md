# TRADING SYSTEM — Multi-page Application

## Cấu trúc thư mục
```text
BTC-Trading-System/
├── index.html
├── components/
│   ├── entry-management.html
│   ├── profit-allocation.html
│   ├── account-status.html
│   └── strategy-rules.html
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
