# Lịch trình tour Trung Quốc · 24–28/12/2026

Trang web xem lịch trình tour Thượng Hải – Ô Trấn – Hàng Châu. Mở trang lên là thấy ngay
**bây giờ đang ở đâu, làm gì**, kéo lên xem việc đã làm, kéo xuống xem việc sắp tới. Bản đồ tự di chuyển theo.

- Mọi giờ tính theo **giờ Trung Quốc (UTC+8)**, không phụ thuộc giờ cài trên điện thoại.
- Giờ chỉ là **dự kiến theo buổi** (sáng / trưa / chiều / tối). Riêng giờ bay là giờ chính xác.

## Sửa lịch trình

Toàn bộ nội dung nằm trong file **`itinerary.json`**:

- `segments`: mỗi mục là một thẻ trên trang (`start`, `end`, `title`, `note`, `places`).
- `places`: thông tin địa điểm (tên, chữ Hán, tọa độ, mô tả, ảnh).
- `days`: tiêu đề từng ngày, khách sạn nghỉ đêm (`night`).

Sửa xong và lưu (commit), khoảng 1 phút sau trang tự cập nhật. Trang đang mở cũng tự tải lại dữ liệu sau vài phút.

## Xem thử ở một thời điểm bất kỳ

Thêm `?t=` vào cuối link, ví dụ `.../?t=2026-12-25T15:00` để xem trang như lúc 15:00 ngày 25/12 (giờ TQ).

## Kỹ thuật

HTML/CSS/JS tĩnh, không cần build. Bản đồ Leaflet (đóng gói sẵn trong `vendor/`) với nền bản đồ CARTO/OpenStreetMap.
Font Be Vietnam Pro tự host. Có service worker để mở lại khi mạng chập chờn.
Ảnh minh họa từ Wikimedia Commons (CC BY / CC BY-SA), danh sách tác giả ở cuối trang.
