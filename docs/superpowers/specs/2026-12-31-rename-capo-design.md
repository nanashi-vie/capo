# Đổi tên dự án: `konoha` → `capo`

Ngày: 2026-12-31. Trạng thái: đã duyệt (2026-12-31). Việc nhỏ, làm **trước** `capo view` (`2026-12-03-new-chafford-design.md`).

**[NGƯỜI DÙNG]** là điều người dùng đã quyết. **[CLAUDE]** là lựa chọn của Claude, có thể sửa.

## 1. Ý định

- **[NGƯỜI DÙNG]** Bỏ toàn bộ cách gọi "Konoha", kể cả tên dự án. Sân bóng giờ là theme chính, và sau này mỗi người dùng chọn theme theo sở thích.
- **[NGƯỜI DÙNG]** Tên mới là **`capo`**.
- Nguyên tắc rút ra: **tên dự án không phụ thuộc theme**. Từ ngữ của theme (New Chafford, HLV, thủ môn…) chỉ nằm trong theme.

**Thất bại nếu:** hành vi của bộ điều phối thay đổi, hoặc lớp bảo vệ của worker mất tác dụng vì còn trỏ vào tên cũ.

## 2. Các hướng đã xem xét

- **A. Đổi sạch trong một lần, không giữ tương thích tên cũ.** ← **[CLAUDE] chọn**. Chưa có dữ liệu nào phải giữ (mục 4), nên code gọn và không còn dấu vết tên cũ.
- **B. Đọc được cả `.konoha/` lẫn `.capo/`.** Loại: thêm code và test để đỡ cho dữ liệu không tồn tại. Hai thư mục cấu hình cùng có hiệu lực còn làm lớp bảo vệ worker khó đúng hơn.
- **C. Chỉ đổi phần người dùng nhìn thấy, giữ tên cũ bên trong.** Loại: trái với yêu cầu "toàn bộ".

## 3. Đổi những gì

| Cũ | Mới |
|----|-----|
| lệnh và package `konoha` | `capo` |
| `.konoha/` trong repo đích | `.capo/` |
| `~/.config/konoha/` | `~/.config/capo/` |
| `.konoha-blocked.json` | `.capo-blocked.json` |
| `KonohaEvent`, `konohaFingerprint` | `CapoEvent`, `configFingerprint` |
| thông báo macOS "Konoha" | "Capo" |
| thư mục tạm `konoha-check-` | `capo-check-` |
| skill `skills/konoha-plan/` | `skills/capo-plan/` |
| lệnh dự kiến `konoha village` | `capo view` |

- **[CLAUDE]** Các tên thư mục và file (`.capo`, `.config/capo`, `.capo-blocked.json`) gom về một file hằng số, `src/paths.ts`. Hiện các đường dẫn này được viết tay rải rác ở 7 file trong `src/`; sót một chỗ là lớp bảo vệ có thể theo dõi nhầm thư mục.
- **[CLAUDE]** Thêm `"private": true` vào `package.json`. Tên `capo` trên npm thuộc về người khác, nên không được đăng nhầm.
- **[CLAUDE]** README chưa có hướng dẫn cài. Thêm vào: cài bằng `npm link`, **không dùng `npx capo`** khi chưa cài, vì lệnh đó sẽ tải và chạy gói của người khác.

**Tài liệu**
- Đổi hết trong tài liệu còn hiệu lực: `README.md`, `CLAUDE.md`, skill, hai bản thiết kế bộ điều phối và adapter, bản thiết kế `capo view`.
- **[CLAUDE]** Giữ nguyên nội dung hai tài liệu lịch sử, chỉ thêm một dòng ghi chú tên cũ ở đầu: kế hoạch `2026-11-23-orchestrator.md` (đã làm xong) và bản nháp `2026-11-23-workflow-town-design.md` (đã bị thay thế). Chúng ghi lại đúng những gì đã làm lúc đó.
- Không sửa lịch sử git.

## 4. Dữ liệu đang có

- Không tìm thấy repo nào trong `~/Projects` có `.konoha/`, nên không có run hay cấu hình nào phải chuyển.
- `~/.config/konoha/verified.json` chỉ có một bản ghi, cho `agy`. Bản ghi này thiếu danh sách lệnh được phép (`commands`) nên code hiện tại vốn đã không chấp nhận. Vì vậy không chuyển sang; chạy lại `capo tool check agy`. File cũ để nguyên, người dùng tự xóa nếu muốn.

## 5. Repo và thư mục trên máy

Làm **sau cùng**, khi code đã gộp vào `dev`:
1. **Repo GitHub** `konoha-village` → `capo`. Đây là repo công khai, nên phải hỏi người dùng ngay trước khi đổi. GitHub tự chuyển hướng đường dẫn cũ; sau đó cập nhật `origin`.
2. **Thư mục trên máy** `~/Projects/konoha-village` → `~/Projects/capo`. Người dùng tự đổi khi không còn phiên Claude nào mở trong đó.

Claude Code lưu transcript theo đường dẫn thư mục, nên sau bước 2 các phiên cũ vẫn mang đường dẫn cũ. `capo view` xử lý bằng `previousPaths` (mục 8 của bản thiết kế đó).

## 6. Kiểm chứng

- Toàn bộ test hiện có (149) vẫn đạt sau khi đổi tên, không bỏ test nào.
- Có test chứng minh worker sửa `.capo/config.json` của repo đích thì bị chặn (`outside_write`).
- `git grep -i konoha` chỉ còn ra: bản thiết kế này, hai tài liệu lịch sử, phần nhắc đường dẫn cũ trong bản thiết kế `capo view`, kế hoạch đổi tên, dòng mục lục `CLAUDE.md` trỏ tới chúng, và các test kiểm tra tên cũ không còn được dùng.
- Build rồi chạy thử `capo tool list` và một plan nhỏ trong repo tạm.
