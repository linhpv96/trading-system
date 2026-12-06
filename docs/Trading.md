# BTC Futures Trading System

## 1. Tổng quan
- Sàn giao dịch: OKX.
- Tài sản: BTC.
- Hướng giao dịch: LONG và SHORT.
- Đòn bẩy: 3x.
- Số Account: 4.
- Tối đa: 4 Entries / Campaign.
- Chiến lược: Adaptive DCA.
- Quan điểm dài hạn: Bullish BTC.

## 2. Account Structure
- **Account 1:** Initial Entry.
- **Account 2:** DCA Entry 1.
- **Account 3:** DCA Entry 2.
- **Account 4:** DCA Entry 3.
- Mỗi Account quản lý độc lập giá Entry, khối lượng, PnL và Take Profit.
- Không mở thêm Entry sau Entry 4.

## 3. Adaptive DCA

### 3.1. DCA theo vùng giá BTC
| BTC Price tại Entry gần nhất | DCA Deviation |
|---|---:|
| Trên $80K | 15% |
| $60K–$80K | 10% |
| $40K–$60K | 5% |
| Dưới hoặc bằng $40K | 5% |

- DCA Zone Reference: `entry`.
- Xác định DCA % theo giá BTC tại thời điểm Entry gần nhất được khớp.
- Khóa DCA % cho lần DCA tiếp theo, không thay đổi trong thời gian chờ.

### 3.2. Điều kiện kích hoạt DCA
Phải đồng thời thỏa mãn:
- **Điều kiện giá:** Đạt mức DCA Deviation so với Entry gần nhất.
- **Điều kiện thời gian:** Tối thiểu 3 ngày kể từ Entry gần nhất được khớp.

Công thức:
- LONG: `Trigger Price = Last Entry Price × (1 - DCA%)`.
- SHORT: `Trigger Price = Last Entry Price × (1 + DCA%)`.

### 3.3. Quy tắc thời gian
- Khoảng cách tối thiểu giữa hai Entries: 3 ngày.
- Nếu ngày thứ 4 hoặc thứ 5 mới thỏa mãn điều kiện giá thì thực hiện DCA ngay.
- Nếu đủ 3 ngày nhưng chưa đạt điều kiện giá thì tiếp tục chờ.
- Nếu giá đạt ngưỡng trước 3 ngày thì chờ đủ thời gian.
- Sau khi Entry mới được khớp, reset bộ đếm thời gian.
- Tính thời gian từ thời điểm khớp lệnh thực tế.
- Mỗi Entry chỉ được kích hoạt DCA một lần.

## 4. Take Profit – TP 70/30
Mỗi Entry quản lý TP độc lập:
- **TP1:** Giá tăng 5% so với giá vốn → đóng 70% vị thế.
- **TP2:** Giá tăng thêm 5% so với TP1 → đóng 30% còn lại.
- TP2 tương đương mức tăng 10.25% so với giá vốn ban đầu.
- Không sử dụng giá trung bình toàn Campaign để tính TP riêng cho từng Account.

## 5. Partial Stop Loss & Buy Back – Account 1

### 5.1. Partial Stop Loss
- Kích hoạt khi PnL Account 1 đạt -$100.
- Đóng 50% khối lượng ban đầu.
- Giữ lại 50% vị thế còn lại, tiếp tục theo dõi giá.
- Không tự động đóng phần vị thế còn lại.

### 5.2. Buy Back tại Entry 4
- Khi BTC giảm về giá Entry thực tế của Account 4, mua bổ sung vào Account 1.
- Khối lượng mua bổ sung = 2 × khối lượng 50% còn lại.
- Không tạo Account hoặc Entry mới.
- Không tính là Entry thứ 5.

Ví dụ:
- Khối lượng ban đầu: 1 BTC.
- Partial SL: Đóng 0.5 BTC.
- Khối lượng còn lại: 0.5 BTC.
- Buy Back: 1 BTC.
- Tổng vị thế mới: 1.5 BTC.

### 5.3. Cập nhật giá vốn và TP
Sau khi Buy Back:
- Tính lại giá vốn trung bình của toàn bộ vị thế Account 1.
- Hủy hoặc điều chỉnh TP cũ.
- Thiết lập lại TP1 và TP2 theo giá vốn mới.
- TP1: Tăng 5% → đóng 70% tổng vị thế.
- TP2: Tăng thêm 5% → đóng 30% còn lại.

`Average Entry = (Remaining Volume × Remaining Entry Price + Buy Back Volume × Buy Back Price) / Total Volume`
`TP1 = Average Entry × 1.05`
`TP2 = TP1 × 1.05`

## 6. Leverage & Margin Management
- Đòn bẩy cố định: 3x.
- Sử dụng Hard Margin Limit.
- Không tăng khối lượng nếu vượt ngân sách margin.
- Không mở Entry hoặc Buy Back nếu vượt Hard Margin Limit.
- Kiểm tra tổng margin trước mỗi giao dịch.
- Kiểm soát tổng exposure của toàn bộ Campaign.

## 7. Nguyên tắc vận hành
1. Tối đa 4 Entries / Campaign.
2. DCA dựa trên Entry gần nhất và Adaptive DCA.
3. DCA cần đồng thời thỏa mãn điều kiện giá và thời gian tối thiểu 3 ngày.
4. Reset bộ đếm thời gian sau mỗi Entry được khớp.
5. TP 70/30 được quản lý độc lập cho từng Account.
6. Partial SL 50% chỉ áp dụng cho Account 1.
7. Account 1 Buy Back tại giá Entry 4 với khối lượng gấp đôi phần còn lại.
8. Sau Buy Back, tính lại giá vốn và thiết lập lại TP 70/30.
9. Không vượt Hard Margin Limit.

## 8. Thông số chưa hoàn thiện
- Stop Loss cuối cùng cho Account 1 sau Partial SL.
- Maximum Loss cho toàn Campaign.
- Margin Limit tổng và phân bổ cho từng Account.
- Giá tham chiếu DCA: Mark Price hay giá đóng cửa nến 4H.
- Điều kiện kết thúc Campaign và bắt đầu Campaign mới.