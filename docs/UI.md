# BTC Futures Strategy Calculator – Yêu cầu UI

## 1. Yêu cầu chung
- Ứng dụng sử dụng kiến trúc Multi-page Application (MPA): `index.html` điều hướng đến các trang trong `components/`.
- Sử dụng HTML, CSS và JavaScript thuần.
- Không cần Backend hoặc kết nối trực tiếp với OKX.
- Sử dụng LocalStorage để lưu và khôi phục dữ liệu.
- Giao diện đơn giản, rõ ràng, ưu tiên bố cục dạng bảng như Spreadsheet.
- Giao diện gồm 4 tab: Entry Management, Profit Allocation, Account Status và Strategy Rules.
- Các trang dùng chung navigation, CSS nền tảng và hệ thống spacing/typography.

## 2. Quản lý Entry (Entry Management)

### Thông tin đầu vào
- Balance (USDT): Mặc định 1,000.
- Leverage: Mặc định 3x.
- Trading Direction: LONG / SHORT.
- Current BTC Price: Giá BTC hiện tại, hiển thị bên ngoài bảng Account.

### Bảng quản lý Account
Hiển thị cả 4 Account trong cùng một bảng, gồm:
- Account
- Entry Price
- Volume (USDT)
- Entry Date
- DCA %
- DCA Price
- Earliest Date
- Action

### Account 1
- Cho phép nhập Entry Price và Entry Date.
- Volume được tự động tính toán.
- Có nút Calculate.
- Sau khi nhấn Calculate, tự động tính DCA % và DCA Price dự kiến cho Account 2, 3 và 4, cùng Earliest Date tương ứng.

### Account 2, Account 3 và Account 4
- Entry Price và Entry Date mặc định bị khóa (Disabled).
- Chỉ cho phép nhập khi đồng thời thỏa mãn:
  - Giá BTC đạt DCA Price.
  - Đã đủ 72 giờ kể từ Entry Date thực tế của Account trước đó.
- Có nút Input để mở khóa các trường nhập liệu và nút Save để xác nhận Entry.
- Sau khi Account 2 được xác nhận, tự động tính lại DCA % , DCA Price và Earliest Date của Account 3 dựa trên Entry Price và Entry Date thực tế của Account 2.

### Công thức Volume
Volume mỗi Account (USDT) = Balance × Leverage / 4

- Cả 4 Account có Volume bằng nhau.
- Volume là giá trị vị thế (Notional Value) tính bằng USDT, không phải số lượng BTC.
- Margin mỗi Account = Volume / Leverage.

### Quy tắc DCA
DCA % được xác định dựa trên BTC Price tại Entry thực tế của Account trước đó:

| BTC Price | DCA % |
|---|---:|
| > $80,000 | 15% |
| > $60,000 đến ≤ $80,000 | 10% |
| > $40,000 đến ≤ $60,000 | 5% |
| ≤ $40,000 | 5% |

- LONG: DCA Price = Previous Entry × (1 − DCA %).
- SHORT: DCA Price = Previous Entry × (1 + DCA %).
- Khoảng cách tối thiểu giữa hai lần Entry: 72 giờ.
- Sau mỗi lần Entry thực tế, reset mốc thời gian DCA.

### PnL Calculator
- Có dropdown lựa chọn Account, mặc định là Account 1.
- Cho phép tính PnL riêng cho từng Account.
- Hiển thị PnL bằng USDT và ROI theo Margin.
- Hỗ trợ cả LONG và SHORT.
- Chưa bao gồm Trading Fees, Funding Fees và Slippage.

## 3. Quy tắc chiến lược (Strategy Rules)

### Take Profit (TP)
- TP1: Giá tăng 5% → Đóng 70% vị thế.
- TP2: Giá tăng thêm 5% từ mức TP1 → Đóng 30% còn lại.
- Sau Buy Back, tính lại TP dựa trên Average Entry mới.

### Partial Stop Loss
- Chỉ áp dụng cho Account 1.
- Khi PnL đạt -100 USDT → Đóng 50% vị thế.
- Giữ lại 50% vị thế còn lại.

### Buy Back
- Điều kiện: Giá BTC giảm về Entry Price thực tế của Account 4.
- Buy Back Volume = 2 × Volume 50% còn lại của Account 1.
- Tính lại Average Entry sau Buy Back.
- Áp dụng TP1 và TP2 dựa trên Average Entry mới.

### Quản lý Margin
- Leverage mặc định: 3x.
- Tối đa 4 Accounts.
- Không tăng vị thế nếu vượt quá Hard Margin Limit.


## 4. Account Status (Tab 03)

### Cấu trúc Account
- Chỉ quản lý Account 1 và Account 2.
- Mỗi Account sử dụng Cross Margin; không hiển thị field Margin Mode vì đây là cấu hình cố định.
- Mỗi Account có Balance (USD) riêng.
- Margin Leverage mặc định 3x, được cấu hình bên ngoài bảng Position và áp dụng chung cho toàn bộ Positions trong cùng Account; bước tăng/giảm là 1.
- Balance mặc định 1,000 USD; bước tăng/giảm là 500 USD.
- Max Volume (USD) = Balance × Margin Leverage; hiển thị bằng input disabled và tự động cập nhật.
- Max Positions là select box gồm 1, 2 hoặc 3; mặc định 1.
- Position Management hiển thị số dòng tương ứng với Max Positions đã chọn. Khi tăng Max Positions, các dòng Position mới hiển thị được nạp lại dữ liệu từ History của đúng Account / Position tương ứng.
- Không hiển thị số lượng Active Positions hoặc nút Calculate.

### Position Management
- Mỗi Account hiển thị một bảng riêng với tối đa 3 dòng Position.
- Thứ tự cột: Action, Position, Symbol, Side, Size (USD), Entry Price, Mark Price, Quantity và Unrealized PnL.
- Symbol: BTC hoặc ETH; mặc định BTC. Side: LONG hoặc SHORT.
- Size là USD Notional Value tại Entry; mặc định 1,000 USD và bước tăng/giảm là 500 USD.
- Người dùng nhập Size, Entry Price và Mark Price thủ công.
- Khi Symbol của Position 2 hoặc 3 giống Symbol của Position 1, Mark Price được tự động điền theo Mark Price của Position 1.
- Margin Leverage lấy từ cấu hình chung của Account.
- Hệ thống tính Quantity = Size / Entry Price.
- Position Value = Quantity × Mark Price.
- Initial Margin ước tính = Position Value / Leverage; không hiển thị thành cột riêng.
- Unrealized PnL hỗ trợ LONG và SHORT; không hiển thị PnL %.
- Khi người dùng nhập đủ các trường của một Position, hệ thống tự động cập nhật các phép tính và kiểm tra giới hạn Volume; nếu có Position đang nhập dở, cảnh báo chỉ được đánh giá lại sau khi các Position đã bắt đầu nhập đều hoàn chỉnh.

### Account Summary
- Hiển thị Total Position Value, Total Initial Margin, Total Unrealized PnL, Account Equity và Account Leverage trên một hàng ngang gồm 5 chỉ số. Mỗi chỉ số hiển thị Label và Value trên cùng một dòng; màn hình hẹp cho phép cuộn ngang thay vì xuống nhiều hàng. Không hiển thị heading "Account Risk Summary".
- Account Equity ở phiên bản UI hiện tại = Balance + Total Unrealized PnL; chưa bao gồm phí, funding hoặc Open Orders.
- Không hiển thị Estimated Liquidation Price hoặc khu vực Risk Parameters trong phiên bản UI hiện tại.
- Khi các Position đã bắt đầu nhập đều hoàn chỉnh, nếu tổng Size vượt Balance × Margin Leverage, tự động hiển thị cảnh báo đỏ MARGIN LIMIT EXCEEDED với Total Position Volume và Maximum Allowed Volume; số tiền hiển thị không có chữ số thập phân.
- Cảnh báo chỉ kiểm tra giới hạn Volume ước tính; không thay thế cơ chế quản lý rủi ro và thanh lý thực tế của OKX.
- Khi mở trang, Symbol, Side, Size, Entry Price và Mark Price của từng Position được khôi phục từ đúng dòng Position History. Nếu chưa có History, dùng mặc định BTC, LONG, 1,000 USD và để trống Entry Price / Mark Price. Khi tăng Max Positions từ 1 lên 2 hoặc 3, các Position mới hiển thị cũng được nạp từ History; nếu chưa có History thì dùng các giá trị mặc định nêu trên. Các input Balance và Margin Leverage hiện vẫn không được lưu sau khi refresh.

## 5. Lưu ý triển khai
- Lưu cố định Balance, Leverage và Volume khi bắt đầu chiến dịch để tránh thay đổi dữ liệu lịch sử.
- Lưu Entry Price và Entry Date thực tế của từng Account.
- Kiểm tra lại điều kiện DCA về giá và thời gian khi nhấn Save.
- PnL phải sử dụng Volume thực tế đã lưu của từng Account.
- Triển khai TP, Partial SL, Buy Back và Hard Margin Limit thành các chức năng tính toán riêng.
- Hỗ trợ bắt đầu chiến dịch mới và Reset chiến dịch hiện tại.

## 6. Thứ tự ưu tiên phát triển
1. **Quản lý Entry:** Bảng 4 Accounts, DCA, Input/Save, điều kiện 72 giờ và PnL.
2. **Tính toán chiến lược:** TP, Partial SL, Buy Back và Average Entry.
3. **Quản lý rủi ro:** Hard Margin Limit và cảnh báo khi vượt giới hạn Margin.

## 02. Profit Allocation
- Nhập Realized Profit (USD) và Exchange Rate (VND / USD).
- Allocation được chia thành hai phần chính: Reinvestment và Cashout; tổng hai phần bằng Realized Profit.
- Cashout được chia thành Personal và Wife; tổng hai phần bằng Cashout.
- Reinvestment Ratio là SelectBox với các lựa chọn 20%, 30%, 40%, 50%, 60%, 70%, 80%; mặc định 40%.
- Cashout Ratio tự động bằng 100% trừ Reinvestment Ratio; không chỉnh sửa trực tiếp.
- Personal Ratio là SelectBox với các lựa chọn 20%, 30%, 40%, 50%, 60%, 70%, 80%; mặc định 30%.
- Wife Ratio tự động bằng 100% trừ Personal Ratio; không chỉnh sửa trực tiếp.
- Thay đổi hai SelectBox sẽ tự động cập nhật các tỷ lệ còn lại và kết quả phân bổ nếu dữ liệu đầu vào hợp lệ.
- Cashout Ratio và Wife Ratio vẫn hiển thị dưới dạng SelectBox nhưng ở trạng thái Disabled vì được tính tự động.
- Các Ratio SelectBox sử dụng font-size 10px để trình bày gọn hơn.
- Realized Profit và Exchange Rate được bố trí trong hai ô input gọn, giới hạn chiều rộng trên desktop và xếp thành một cột trên màn hình nhỏ.
- Nút Save to History ghi nhận một lần phân bổ vào Allocation History; các thay đổi tỷ lệ chỉ cập nhật bản xem trước, không tự tạo lịch sử.
- Allocation History gồm các cột Date / Time, Realized Profit (USD), Reinvestment (USD), Cashout (VND), Personal (VND) và Wife (VND); không hiển thị FX Rate.
- Các giá trị đầu vào và tỷ lệ được lưu trong session draft; Allocation History tiếp tục lưu trong LocalStorage.


### Account Status – Position History (v13)
- Position History is displayed once below both Account 1 and Account 2, not inside either Account panel.
- The table always contains six fixed rows: Account 1 / Position 1–3, then Account 2 / Position 1–3.
- Each row stores the latest state for exactly one Account / Position pair; editing a completed Position updates that row instead of appending a new snapshot.
- If a Position becomes incomplete while being edited, its History slot is cleared until the Position is complete again.
- Clearing a Position in Position Management clears only its corresponding History row.
- The shared Clear History button clears all six rows after confirmation.
- Each Account retains its Save to History button to explicitly save all started, completed Positions for that Account.
- History is persisted in browser localStorage; the v12 snapshot format is migrated by retaining the latest snapshot per Account / Position.
- The History table has a wider fixed layout and horizontal scrolling on narrower screens to prevent column compression.

### Account Status – History-based Position Defaults (v14)
- On page load, each Account / Position row is hydrated from its matching Position History record.
- Restored fields: Symbol, Side, Size (USD), Entry Price and Mark Price. A restored Position is treated as started so calculations and the existing auto-update History behavior remain active.
- If no matching History record exists, defaults are BTC, LONG and 1,000 USD; Entry Price and Mark Price remain empty.
- When Max Positions increases, newly revealed Position rows are re-hydrated from their matching History records; missing records use the same defaults.
- The five Account Summary metrics are displayed in one horizontal row. Each metric keeps its label and value on a single line; narrow screens use horizontal scrolling instead of wrapping into multiple rows.


## Responsive UI – Mobile Portrait (v17)
- Target device: iPhone 12 Pro Max portrait, approximately 428 CSS px wide; responsive breakpoint is 600px.
- All four tabs use a horizontally scrollable, single-row navigation bar. The page itself must not overflow horizontally.
- Use `viewport-fit=cover` and CSS safe-area insets for iOS devices.
- On mobile, Trading Settings and Account configuration use two-column grids.
- Entry Management Account Management and PnL tables transform into stacked cards with field labels; desktop tables remain unchanged.
- Profit Allocation inputs remain side by side where space permits. The four Allocation rows transform into individual compact cards; the Ratio SelectBoxes retain 10px text. Allocation History remains a horizontally scrollable table.
- Account Status Position Management rows transform into Position cards with two-column fields. Account Summary remains a single horizontal row and can be scrolled horizontally.
- Account Status Position History transforms from the 6-row table into six compact cards with field labels.
- Strategy Rules uses a single-column card layout; formula pairs remain side by side when readable.
- Mobile form controls use a larger text size for number/text inputs to avoid iOS Safari focus zoom; SelectBox labels and compact Ratio controls retain their smaller presentation.
- Desktop layouts and calculation / History behavior are unchanged.
