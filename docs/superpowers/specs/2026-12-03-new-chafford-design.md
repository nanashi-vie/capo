# `capo view` — thiết kế màn theo dõi, theme sân New Chafford

Ngày: 2026-12-03, cập nhật 2026-12-31 (đổi tên dự án thành `capo`, thêm theme). Trạng thái: đã duyệt 2026-12-31 (dự án 2).
Làm sau khi đổi tên xong (`2026-12-31-rename-capo-design.md`).
Thay thế bản nháp `2026-11-23-workflow-town-design.md`.

Ký hiệu trong tài liệu:
- **[NGƯỜI DÙNG]** là điều người dùng đã quyết.
- **[CLAUDE]** là lựa chọn của Claude. Người dùng chưa xác nhận từng điểm này, có thể sửa.

## 1. Ý định và lý do

Người dùng làm việc với AI theo quy trình kiểu Superpowers: brainstorm → spec → plan, rồi `capo` chạy plan bằng nhiều công cụ (Claude Code, `agy`…), review bằng model mạnh nhất và chờ duyệt trước khi gộp vào `dev`.

Người dùng muốn **nhìn được bức tranh tổng thể** của từng tính năng: đang ở chặng nào, công cụ nào đang làm gì, ở model nào, việc gì đang kẹt. Mục đích là **tự theo dõi**, không phải để trình bày cho người khác.

Hình mẫu cảm hứng là video "thị trấn solomi", nơi mỗi nhân vật phản ánh **việc có thật** chứ không phải hoạt hình trang trí. Nguyên tắc model của người dùng cũng phải nhìn thấy được: model mạnh nhất làm việc khó và quan trọng nhất (review), model trung bình làm việc code.

## 2. Những điều người dùng đã quyết

- **[NGƯỜI DÙNG]** Mục đích là tự theo dõi. **Workflow là trục chính.** Cần cả **xem trực tiếp** lẫn **xem lại**.
- **[NGƯỜI DÙNG]** **Chỉ đọc.** Màn theo dõi không bao giờ điều khiển `capo` hay phiên chat.
- **[NGƯỜI DÙNG]** **Không dữ liệu giả.** Thứ gì không có nguồn thì hiện "không rõ".
- **[NGƯỜI DÙNG]** **Bắt cả chi tiết** worker đang làm gì theo thời gian thực, không chỉ "bắt đầu / xong".
- **[NGƯỜI DÙNG]** **Hiện cả các chặng trò chuyện** (brainstorm, spec, plan), lấy dữ liệu từ transcript chat của Claude.
- **[NGƯỜI DÙNG]** Bố cục **"cách 3"**: một màn toàn cảnh có mọi tính năng, bấm vào một tính năng thì vào xem chi tiết của nó.
- **[NGƯỜI DÙNG]** Theme chính là **sân bóng**, tên **New Chafford** (tên hư cấu, không dùng tên hay thương hiệu thật).
- **[NGƯỜI DÙNG]** Sau này **đổi được theme** theo sở thích của từng người dùng. Tên dự án và cách gọi chung không còn gắn với Konoha.
- **[NGƯỜI DÙNG]** **3D bằng Three.js.** Người dùng đã duyệt bản xem trước `prototypes/stadium-preview.html`.
- **[NGƯỜI DÙNG]** **Mọi công cụ cùng một đội, cùng màu áo.** Phân biệt bằng **vị trí trên sân**:
  - phần sân nhà: đang đọc;
  - giữa sân: đang sửa;
  - một phần ba cuối sân: đang chạy test (sút);
  - vào khung thành: sang VAR để review.
- **[NGƯỜI DÙNG]** Ý nghĩa của đối thủ:
  - **Thủ môn đối phương là bộ test.** Cản phá nghĩa là test hỏng, bóng vào lưới nghĩa là test qua.
  - **Hậu vệ đối phương là các ghi chú review không đạt** của task đó. Họ rời sân sau khi review lại đạt.
  - **Đối thủ áp sát** nghĩa là task sắp hết thời gian. Hết giờ thì cầu thủ bị phạm lỗi và nằm sân.
  - Không có đối thủ quanh cầu thủ nghĩa là task không gặp trở ngại.
- **[NGƯỜI DÙNG]** Đối thủ và thủ môn dựng đơn giản, nhẹ (tự dựng được).
- **[NGƯỜI DÙNG]** Màn toàn cảnh (sân tập) sẽ được **thiết kế lại sau**.
- **[NGƯỜI DÙNG]** Giai đoạn 2 có thêm một tab nhìn theo kiểu **agent team**, gồm **cả công cụ/model của `capo` lẫn các subagent trong phiên chat** (ví dụ subagent soát thiết kế), kèm model và thời gian của từng subagent.
- **[NGƯỜI DÙNG]** Chọn các hướng tiếp cận ở mục 5 theo đề xuất của Claude.

## 3. Mục tiêu, không-mục-tiêu, phản-mục-tiêu

**Mục tiêu (giai đoạn 1)**
- Chỉ cần một cái liếc ở màn toàn cảnh là thấy mọi tính năng và chặng hiện tại của từng tính năng.
- Trong sân của một tính năng, thấy:
  - mỗi task đang được công cụ nào làm, ở model nào;
  - task đang đọc, sửa hay chạy test;
  - test qua hay hỏng;
  - review đạt hay không đạt;
  - task nào đang kẹt và kẹt vì gì.
- Xem trực tiếp và xem lại dùng chung một giao diện.
- Bấm vào bất cứ thứ gì trên màn hình đều xem được sự kiện gốc sinh ra nó.

**Không-mục-tiêu (giai đoạn 1)**
- Tab agent team. Đó là giai đoạn 2, nhưng dữ liệu giai đoạn 1 phải đủ để làm mà không phải dựng lại: giai đoạn 1 đã phải đọc và lưu subagent trong phiên chat (mục 8).
- Theme thứ hai, và theme do người dùng tự viết. Giai đoạn 1 chỉ có theme sân bóng, nhưng ranh giới theme phải có thật và có test (mục 6.8).
- Thiết kế lại màn toàn cảnh. Giai đoạn 1 giữ bố cục của bản xem trước.
- Điều khiển, duyệt hay gửi lệnh tới `capo`.
- Chi phí và token chi tiết, nhiều người dùng, đăng nhập, triển khai lên mạng.
- Âm thanh, bình luận viên.

**Phản-mục-tiêu (dù chạy được vẫn là thất bại)**
- Đẹp nhưng không giúp thấy tình hình của tính năng.
- Dữ liệu giả: có cầu thủ chạy, sút hay ăn mừng mà không có sự kiện thật đứng sau.
- Làm `capo` chậm đi, kém ổn định đi, hoặc nới lỏng ràng buộc an toàn của nó (ví dụ thêm cờ bỏ qua quyền).
- Làm lộ nội dung transcript (prompt, nội dung file) ra ngoài máy.

## 4. Ràng buộc

- Chạy cục bộ trên macOS của người dùng. Máy chủ chỉ nghe trên `127.0.0.1`.
- Giữ đúng nguyên tắc của `capo`: Node >= 20, TypeScript, vitest, **không thêm thư viện chạy** (runtime dependency).
  - Three.js và công cụ đóng gói (bundler) chỉ là devDependency.
  - Three.js được đóng gói sẵn lúc `npm run build`.
- Trạng thái của `capo` nằm trong `.capo/` của repo đích. Màn theo dõi đọc từ đó, không ghi gì vào đó.
- Worker không bao giờ dùng cờ bỏ qua quyền (Global Constraints của plan orchestrator). Mọi thay đổi ở mục 7 phải giữ nguyên điều này.
- Định dạng transcript của Claude Code là định dạng nội bộ, có thể đổi. Phần đọc transcript phải chịu lỗi: dòng không hiểu thì bỏ qua, không làm sập màn theo dõi.

## 5. Các hướng tiếp cận đã xem xét

### 5.1 Bắt chi tiết worker đang làm gì

- **A. `capo` đọc output dạng luồng của worker và ghi sự kiện `worker_activity`.** ← **chọn**
  - Ưu điểm:
    - Màn theo dõi chỉ đọc một nguồn duy nhất cho phần thi đấu.
    - Thêm công cụ mới chỉ cần khai báo trong file định nghĩa, giống cách đã làm với adapter.
  - Đổi lại:
    - Phải sửa lõi `capo` (adapter, worker, sự kiện) và viết test cho phần đó.
    - Công cụ không xuất được dạng luồng thì cầu thủ chỉ hiện "đang làm".
- **B. Màn theo dõi tự đọc transcript riêng của từng công cụ.**
  - Ưu điểm: không đụng tới `capo`.
  - Đổi lại: màn theo dõi phải hiểu định dạng nội bộ của từng công cụ, và `agy` có thể không có transcript.
- **C. Theo dõi file thay đổi trong worktree.**
  - Ưu điểm: dùng được với mọi công cụ.
  - Đổi lại: không phân biệt được đọc với chạy test, nên mất thủ môn và mất vị trí trên sân.

Lý do chọn A: tầng adapter khai báo vốn đã là nơi `capo` hiểu từng công cụ, nên phần đọc luồng thuộc về đó.

### 5.2 Màn theo dõi nằm ở đâu

- **Trong repo này, chạy bằng lệnh `capo view`.** ← **chọn**
  - Một máy chủ Node nhỏ đọc nhật ký và transcript, rồi đẩy cập nhật lên trang web.
  - Lý do: dùng chung kiểu sự kiện với `capo`, nên định dạng không bị lệch giữa hai bên.
- Repo riêng: bị loại vì phải giữ hai bên khớp định dạng sự kiện.
- App desktop Electron: bị loại vì nặng mà không thêm được gì cho việc tự theo dõi.

### 5.3 Dữ liệu cho các chặng trò chuyện

Đọc transcript Claude Code trong `~/.claude/projects/`. Đây là nguồn duy nhất có sẵn.

Hook của Claude Code bị loại: phải cài trước, và phiên cũ không có dữ liệu.

## 6. Thiết kế

### 6.1 Đơn vị hiển thị: tính năng

**[CLAUDE]** Đơn vị cao nhất là **một tính năng**: spec → plan → run. Một tính năng có thể trải qua nhiều phiên chat và nhiều lần chạy `capo`.

Các chặng (thanh chặng trong bản xem trước):

| # | Chặng | Nguồn | Trên sân |
|---|-------|-------|----------|
| 0 | Ý tưởng (brainstorm) | transcript: gọi skill `superpowers:brainstorming` | HLV và "Bạn" ở bảng chiến thuật |
| 1 | Thiết kế (spec) | transcript: ghi file `docs/superpowers/specs/*-design.md` | HLV vẽ bảng, giấy tờ trên bàn |
| 2 | Kế hoạch (plan) | transcript: gọi `superpowers:writing-plans`, ghi file `docs/superpowers/plans/*.md` | HLV cầm danh sách đội hình |
| 3 | Thực thi (theme sân bóng gọi là "Thi đấu") | `events.jsonl`: từ `run_started` | trận đấu (mục 6.4) |
| 4 | Chờ duyệt | `run_awaiting_merge` | hết giờ, đội đứng chờ, bảng tỉ số chờ xác nhận |
| 5 | Đã vào `dev` | `run_merged_to_dev` | ăn mừng, HLV cầm bảng |

**[CLAUDE]** Cách ghép các phần của một tính năng:
- Phiên chat → spec, plan: dựa vào đường dẫn file spec/plan mà phiên đã ghi.
- Plan → run: dựa vào đường dẫn plan mà `capo` ghi trong `run_started` (thêm vào trường `detail`, xem mục 7.3).
- Tên tính năng lấy từ phần `<topic>` trong tên file spec. Nếu chưa có spec, dùng tên phiên chat.
- Phiên chat không ghép được với spec nào vẫn hiện thành tính năng riêng ở chặng 0, ghi "chưa có spec". Không bỏ qua.

Màn theo dõi gom các phiên chat của **repo đích**: phiên có `cwd` là repo đó hoặc một worktree của nó.

### 6.2 Màn toàn cảnh (sân tập)

**[NGƯỜI DÙNG]** Màn toàn cảnh có mọi tính năng; bấm vào một tính năng thì vào sân của nó.

**[CLAUDE]** Giai đoạn 1 giữ bố cục của bản xem trước:
- nhà câu lạc bộ;
- mỗi tính năng là một sân tập, có nhãn tên và chặng hiện tại;
- sân của tính năng đang chạy có cầu thủ di chuyển;
- sân đã xong thì yên tĩnh.

Bản thiết kế lại sẽ là một đợt riêng. Màn này phải được tách thành một module riêng để thay mà không đụng tới sân thi đấu.

**[CLAUDE]** Khi số tính năng lớn: mặc định hiện các tính năng của 14 ngày gần nhất, cộng mọi tính năng chưa xong; có ô lọc để xem thêm. Lý do: sân tập không thể chứa hàng chục sân mà vẫn đọc được.

### 6.3 Sân New Chafford (chi tiết một tính năng)

Dựng như bản xem trước đã duyệt:
- khán đài hai tầng với ghế xếp chữ NEW CHAFFORD;
- khán giả dạng instanced (hàng loạt);
- mái, đèn, bảng LED;
- sân cỏ có đủ vạch, khung thành có lưới;
- hai băng ghế dự bị, màn VAR, màn hình lớn.

Có các góc máy: toàn cảnh, TV, từ trên, sau khung thành. Bảng bên cạnh gồm thanh chặng, ô thông tin, nhật ký và chú giải.

**[CLAUDE]** Màn hình lớn hiện tỉ số dạng "task xong / tổng task", cùng đồng hồ tính từ `run_started`.

### 6.4 Ánh xạ sự kiện → cảnh

**Nhân vật (đội nhà)**

| Nhân vật | Là gì | Ghi chú |
|---------|-------|---------|
| HLV (áo khoác) | chương trình `capo` (`role: program`) | đứng đường biên; cầm bảng/danh sách theo chặng |
| "Bạn" | người dùng | xuất hiện ở chặng 0–2 và khi `run_needs_user` |
| Trợ lý HLV (áo khoác khác màu) | một subagent trong phiên chat ở chặng 0–2 | **[CLAUDE]** đứng quanh bảng chiến thuật khi subagent đang chạy, rời đi khi xong; nhãn: mô tả ngắn + model |
| Cầu thủ | một worker đang làm một task | lưng áo: tên công cụ + số = id task (ví dụ `CLAUDE 8`) |
| Băng đội trưởng | model mạnh nhất | hiện khi model thực tế (`model`) là model mạnh; không biết thì không đeo và ghi "không rõ" |
| Trọng tài VAR | người review (`role: judge`) | đứng ở màn VAR, mang tên công cụ và model |
| Trọng tài bàn (giơ bảng thay người) | `run_needs_user` hoặc `task_blocked` cần quyền | bảng nhấp nháy, ghi lý do (ví dụ "Cần quyền: npm install zod") |
| Cầu thủ khởi động | task kế tiếp có thể chạy ngay | — |
| Ghế dự bị | task đang chờ task khác | — |

**[CLAUDE]** Model "mạnh nhất" được xác định theo model mà `capo` dùng cho review trong cấu hình của run (ghi vào `run_started.detail`), không theo một danh sách tên model cứng.

**Vị trí và động tác của cầu thủ** (từ `worker_activity`, xem mục 7):

| `kind` | Vị trí | Động tác |
|--------|--------|----------|
| `read` (đọc file, tìm kiếm) | phần sân nhà | chạy chậm qua lại |
| `edit` (sửa, ghi file) | giữa sân | dẫn bóng |
| `test` (chạy lệnh test) | một phần ba cuối sân | sút |
| `command` (lệnh khác) | giữ vị trí cũ | đứng, chỉ tay |
| `think` (model đang trả lời, chưa gọi công cụ) | giữ vị trí cũ | đi bộ |
| không có hoạt động (công cụ không xuất luồng) | giữa sân | chạy nhẹ, nhãn "đang làm" |

Sau `worker_finished`, cầu thủ đưa bóng vào khung thành rồi đi tới VAR. `review_passed` thì trọng tài ra hiệu bàn thắng hợp lệ và cầu thủ ăn mừng. `task_merged` thì cầu thủ về đứng hàng ăn mừng.

**Đối thủ (áo màu khác, dựng đơn giản)**

| Đối thủ | Là gì | Xuất hiện / biến mất |
|---------|-------|----------------------|
| Thủ môn | bộ test | luôn ở khung thành. Cú sút có hai nguồn (xem dưới): hỏng thì thủ môn cản phá, qua thì bóng vào lưới |
| Hậu vệ | mỗi ghi chú review không đạt của task | `review_failed` sinh số hậu vệ = số ghi chú, đứng giữa cầu thủ và khung thành; `review_passed` thì họ rời sân |
| Đối thủ áp sát | lần chạy worker hiện tại sắp hết thời gian | **[CLAUDE]** tính **theo từng lần chạy** (mỗi lần làm lại sau review không đạt có đồng hồ riêng, đúng như `workerTimeoutMinutes` của `capo`); xuất hiện khi đã dùng ≥ 75%, áp sát dần |
| (phạm lỗi) | worker hết thời gian | cầu thủ ngã, nằm sân; nhãn "hết giờ". **Review** quá giờ thì không phải phạm lỗi: trọng tài VAR đứng chờ, nhãn "review quá giờ" |

**[CLAUDE]** Nguồn cú sút:
- Worker tự chạy test trong lúc làm (`worker_activity` kind `test`): cú sút thử.
- Bộ test mà `capo` chạy ngay sau worker (`tests_finished`, `stage: 'worker'`): cú sút quyết định của task. Mọi task đều có cú sút này, kể cả khi worker không tự chạy test.
- Bộ test `capo` chạy sau khi gộp (`stage: 'merge'`): hiện trong nhật ký và ô thông tin, không vẽ thêm cú sút.

**[CLAUDE]** Mỗi ghi chú review là một hậu vệ. Review cũ không có danh sách ghi chú thì hiện **một** hậu vệ cho cả lần review không đạt.

Hiện **tối đa 4 hậu vệ** cho một task. Nếu có nhiều ghi chú hơn, thêm nhãn "+N". Đây là [CLAUDE], để sân không quá rối.

Nếu kết quả test không xác định được (luồng không cho biết mã thoát), cú sút dừng trước khung thành và mang nhãn "không rõ". Không được vẽ bàn thắng hay cản phá.

**`task_blocked`** vì lý do khác (không phải quyền, không phải hết giờ): cầu thủ đứng ngoài đường biên, nhãn ghi lý do.

**`tool_overridden`**: cầu thủ cũ rời sân, cầu thủ mới (công cụ khác) vào sân, trọng tài bàn giơ bảng thay người.

### 6.5 Xem trực tiếp và xem lại

- **Trực tiếp:** máy chủ theo dõi đuôi file `events.jsonl` của run đang chạy và các transcript đang được ghi. Có sự kiện mới thì đẩy lên trang qua Server-Sent Events. Đây là [CLAUDE]; WebSocket không cần vì luồng dữ liệu chỉ chạy một chiều.
- **Xem lại:** cùng một luồng sự kiện, phát từ đầu. Có thanh thời gian để kéo, có các tốc độ ×1, ×10, ×60, và có nút tạm dừng.
- **Nguyên tắc chung:** cảnh là **một hàm của trạng thái**, và trạng thái được tính từ các sự kiện đã xảy ra tới thời điểm đang xem. Kéo tới đâu thì cảnh dựng lại đúng trạng thái tại đó; chỉ hoạt hình chuyển tiếp là được thêm vào giữa hai trạng thái.

### 6.6 Bấm để kiểm chứng

Bấm vào bất kỳ nhân vật hay đối thủ nào thì ô thông tin hiện ra các mục sau:
- vai trò, công cụ, model yêu cầu và model thực tế;
- task và hoạt động hiện tại;
- danh sách sự kiện gốc liên quan, kèm thời gian và `summary`.

Nhật ký bên cạnh liệt kê sự kiện theo thời gian; bấm vào một dòng thì camera hướng tới nhân vật liên quan.

### 6.7 "Không rõ" và dữ liệu thiếu

Mọi trường có thể thiếu (model, kết quả test, chặng chat) đều hiện chữ **"không rõ"** trên nhãn và trong ô thông tin. Thiếu dữ liệu thì không được vẽ hành động khẳng định.

Nhật ký run hỏng một dòng, hoặc transcript có dòng không hiểu, thì bỏ qua dòng đó. Ô thông tin ghi số dòng đã bỏ qua.

### 6.8 Theme

**[CLAUDE]** Tách làm ba phần:

- **Tầng trạng thái:** chỉ là dữ liệu, không biết gì về bóng đá. Nó gồm:
  - tính năng, chặng;
  - các tác nhân (vai trò, công cụ, model, task, hoạt động);
  - các trở ngại (test hỏng, ghi chú review, sắp hết giờ, hết giờ, kẹt);
  - sự kiện gốc.
- **Khung chung:** thanh chặng, ô thông tin, nhật ký, thanh thời gian xem lại. Mọi theme dùng chung phần này, nên đổi theme không mất chức năng. Khung chung nói bằng từ trung tính ("worker", "review", "test").
- **Theme:** nhận trạng thái và vẽ cảnh. Mỗi theme cung cấp:
  - mã và tên hiển thị (theme đầu tiên: `football`, "Sân New Chafford");
  - cảnh toàn cảnh và cảnh chi tiết;
  - bảng từ để khung chung ghi kèm tên nhân vật, ví dụ worker → "Cầu thủ", bộ test → "Thủ môn";
  - các góc máy;
  - cách báo về khung chung là người dùng vừa bấm vào tác nhân nào, và cách hướng camera tới một tác nhân.

**Quy tắc cho theme:**
- Mọi tác nhân và trở ngại trong trạng thái đều phải thấy được trong cảnh. Theme không vẽ được thứ gì thì khung chung vẫn phải hiện nó.
- Theme không tự đọc nhật ký hay transcript, và không tự thêm hành động không có trong trạng thái ("không dữ liệu giả" áp dụng cho mọi theme).
- Từ ngữ bóng đá chỉ nằm trong thư mục của theme `football`.

**Chọn theme:** menu trên trang, lựa chọn được nhớ trong trình duyệt; `--theme <mã>` ghi đè cho lần chạy đó. Khi chỉ có một theme thì không hiện menu. Đổi theme giữa chừng thì giữ nguyên tính năng và thời điểm đang xem.

Phần test tự động tập trung vào tầng trạng thái. Ranh giới theme được test bằng một theme giả rất nhỏ chỉ dùng trong test: cùng một trạng thái phải chạy được với cả hai theme mà không sửa khung chung.

### 6.9 Nhân vật và tài nguyên 3D

- **[CLAUDE]** Giai đoạn 1 dùng nhân vật dựng bằng code (low-poly, hoạt hình bằng code) như bản xem trước. Lý do: các bộ nhân vật CC0 đã tìm (Quaternius, KayKit) không có động tác sút.
- Tài nguyên bên ngoài chỉ được dùng khi **đã kiểm tra giấy phép** là CC0 hoặc tương đương, và phải ghi nguồn trong repo.
- Hai mẫu sân vận động người dùng tìm được (Cinevva, Sketchfab) **chỉ để tham khảo**:
  - Cinevva ghi giấy phép "Unknown".
  - Mẫu Sketchfab có bảng quảng cáo thương hiệu thật.
- Không dùng tên, logo hay thương hiệu thật nào trên sân.

### 6.10 Hiệu năng

**[CLAUDE]** Phải mượt (khoảng 60 khung hình/giây) trên MacBook của người dùng, với sân đầy đủ và khoảng 20 nhân vật.

Bản xem trước đã chứng minh làm được nhờ instancing (~35k ghế và khán giả) và gộp hình học. Khi tab bị ẩn, màn theo dõi ngừng vẽ nhưng vẫn nhận sự kiện.

## 7. Thay đổi trong `capo`

Đây là phần duy nhất chạm vào dự án 1. Mọi thay đổi phải có test, và không được đổi hành vi hiện có của các sự kiện cũ.

### 7.1 Worker xuất dạng luồng

- **Mục mới trong file định nghĩa công cụ: `stream`** (không bắt buộc). Mục này khai báo:
  - đối số để bật xuất dạng luồng (với `claude` là `--output-format stream-json --verbose`; **[CLAUDE]** người dựng kiểm tra đối số chính xác với phiên bản `claude` hiện tại);
  - cách nhận ra từng loại dòng: gọi công cụ nào thì là `read` / `edit` / `test` / `command`, và kết quả công cụ;
  - cách lấy model thực tế và kết quả cuối từ luồng, thay cho `modelFrom` của chế độ JSON.
- Công cụ không có mục `stream` thì chạy như hiện nay; cầu thủ hiện "đang làm".
- `agy`: người dựng kiểm tra xem `agy` có xuất dạng luồng không. Có thì khai báo; không thì để trống.
- **Nhận ra lệnh test:** **[CLAUDE]** lệnh Bash nào bắt đầu bằng `config.testCommand` thì là `test`. Plan không có lệnh test riêng cho từng task, và giai đoạn này không đổi định dạng plan. Không đoán theo tên lệnh.
- `runInvocation` đọc stdout theo từng dòng khi worker đang chạy thay vì chỉ gom lại. Kết quả cuối vẫn phải trả về như cũ để phần review/merge không đổi.
- Các ràng buộc an toàn giữ nguyên: danh sách `FORBIDDEN_FLAGS` vẫn kiểm tra cả đối số của mục `stream`.
- **[CLAUDE]** Mục `stream` **nằm trong mã băm** của file định nghĩa như mọi mục khác. Vì vậy sau khi nâng cấp, công cụ `verify` và các tài khoản `extends` phải chạy lại `capo tool check`, và bản sao `claude` đã sửa có thể mất trạng thái `trusted`. Chấp nhận điều này vì nó giữ nguyên mô hình an toàn; plan phải có bước ghi rõ việc này trong `README.md` và thông báo lỗi khi kiểm tra hết hạn phải chỉ ra lệnh cần chạy.

### 7.2 Sự kiện `worker_activity`

Sự kiện mới, dùng chung các trường của `CapoEvent`, thêm:

```ts
detail: {
  kind: 'read' | 'edit' | 'test' | 'command' | 'think';
  target: string | null;        // đường dẫn file hoặc lệnh, đã cắt gọn
  outcome?: 'pass' | 'fail' | 'unknown';  // chỉ có ở test, khi đã có kết quả
}
```

- **Không ghi nội dung file, prompt hay output.** Chỉ ghi đường dẫn và lệnh (cắt còn tối đa 200 ký tự).
- **[CLAUDE]** Lọc bớt trước khi ghi:
  - mỗi worker ghi tối đa một sự kiện mỗi 2 giây;
  - nhiều lần đọc liên tiếp gộp thành một sự kiện (`target` là file cuối, `summary` ghi "đọc 7 file");
  - sự kiện `test` và lần đổi `kind` luôn được ghi ngay.

### 7.3 Thêm trường `detail` không bắt buộc cho sự kiện cũ

Thêm `detail?: object` vào `CapoEvent`. Sự kiện cũ không có trường này vẫn đọc được.

| Sự kiện | `detail` thêm |
|---------|---------------|
| `run_started` | `planPath`, `reviewModel`, `taskCount` |
| `task_started` | `dependsOn` |
| mới: `worker_started` | `attempt` (1, 2…), `timeoutMs`. Ghi mỗi lần chạy worker, kể cả lần làm lại sau review không đạt |
| `review_failed` | `notes: string[]` (tiêu đề ngắn của từng ghi chú). Xem mục 7.4 |
| `task_blocked` | `reason`: giữ đúng loại lỗi `capo` đang dùng (ví dụ `timeout` của worker, `review_limit`, các loại của `ReviewError`), thêm `source: 'worker' \| 'review' \| 'program'` để phân biệt worker quá giờ với review quá giờ; `request?` (ví dụ lệnh cần quyền) |
| `worker_finished` | `timedOut: boolean` |
| mới: `tests_finished` | `passed: boolean`, `command`, `stage: 'worker' \| 'merge' \| 'resume'`. Ghi ở cả ba chỗ `capo` tự chạy `testCommand`: sau worker, sau khi gộp, và khi chạy lại một run bị dừng |

Người dựng đối chiếu bảng này với `src/orchestrator.ts`, nơi các lệnh `emit(...)` được gọi. Thông tin nào `capo` chưa có sẵn ở chỗ gọi thì để trống, không bịa.

### 7.4 Review trả về danh sách ghi chú

**[CLAUDE]** Hiện nay review trả về một chuỗi `notes`. Mở rộng định dạng trả lời của review thành:

```json
{"verdict":"pass"|"fail","notes":"<như cũ>","items":["<tiêu đề ngắn của từng điều cần sửa>"],"planChange":null}
```

- `notes` giữ nguyên ý nghĩa và vẫn là thứ gửi cho worker khi làm lại, nên hành vi review/làm lại không đổi.
- `items` không bắt buộc. Thiếu hoặc sai định dạng thì coi như không có danh sách, không đánh rớt review vì lý do này.
- `review_failed.detail.notes` lấy từ `items`. Không có thì để trống, và màn theo dõi hiện một hậu vệ (mục 6.4). Không tách chuỗi `notes` bằng cách đoán.

## 8. Đọc transcript chat

- Thư mục `~/.claude/projects/<đường-dẫn-mã-hóa>/<sessionId>.jsonl`. Transcript của subagent nằm ở `<sessionId>/subagents/agent-*.jsonl`, kèm file `.meta.json`.
- Mỗi dòng có thể cho biết:
  - lần gọi skill (`"skill":"superpowers:brainstorming"`…);
  - file được ghi (qua công cụ Write/Edit);
  - trường `model` của mỗi tin nhắn;
  - thời gian.
- **Subagent (cần cho tab agent team):** với mỗi file `subagents/agent-<id>.jsonl` của một phiên chat thuộc repo đích, đọc file `.meta.json` đi kèm (có `agentType`, `description`, `model`, `finished`…) và thời gian dòng đầu/dòng cuối của transcript. Lưu vào tầng trạng thái: id, phiên cha, loại, mô tả, model, bắt đầu, kết thúc (hoặc đang chạy), và chặng đang diễn ra khi nó được sinh. Trường nào thiếu thì là "không rõ". Subagent của subagent (`spawnDepth` > 1) cũng được lưu, kèm id của subagent cha nếu đọc được. Không đưa prompt hay báo cáo của subagent lên trang.
- **[CLAUDE]** Phiên mà `capo` mở cho worker cũng sinh transcript, với `cwd` nằm trong `.capo/worktrees/` của repo đích. Màn theo dõi **bỏ qua** các phiên này vì phần thi đấu đã có `events.jsonl`. Như vậy không bị đếm trùng. Phiên cũ có `cwd` trong `.konoha/worktrees/` cũng bỏ qua.
- **[CLAUDE]** **Repo từng đổi thư mục:** transcript được lưu theo đường dẫn, nên phiên cũ vẫn mang đường dẫn cũ. `.capo/config.json` có thêm trường không bắt buộc `previousPaths: string[]`; phiên có `cwd` thuộc các đường dẫn đó cũng được tính là của repo. Với chính repo này, giá trị là đường dẫn `~/Projects/konoha-village` viết đầy đủ.
- Chỉ trích ra: chặng, file spec/plan, model, thời gian, tên skill. Không đưa nội dung tin nhắn lên trang.
- Thư mục `~/.claude/projects` của người dùng có thể lớn. Máy chủ phải đọc tăng dần: lần đầu quét, sau đó chỉ đọc phần mới thêm vào cuối file.

## 9. Lệnh và cấu trúc mã

- **[CLAUDE]** Lệnh: `capo view [--repo <đường dẫn repo đích>] [--port 4321] [--theme football] [--open]`.
  - Mặc định repo là thư mục hiện tại.
  - `--open` thì mở trình duyệt.
  - Máy chủ chỉ nghe trên `127.0.0.1`.
- **[CLAUDE]** Mã đặt ở:
  - `src/view/`: máy chủ, phần đọc nhật ký và transcript, tầng trạng thái. Không có thư viện chạy.
  - `web/view/`: trang web (TypeScript + Three.js), đóng gói vào `dist/view/` lúc build. Mỗi theme một thư mục: `web/view/themes/football/`.
- Bundler được chọn trong lúc lập plan. Ứng viên là esbuild, cài làm devDependency.
- `prototypes/` là bản thử, không commit. Mã thật viết lại có test, chỉ lấy bản xem trước làm mẫu.

## 10. Để lại cho người dựng

- Đối số chính xác của chế độ luồng cho `claude`, và việc `agy` có hỗ trợ hay không (mục 7.1).
- Cấu trúc chính xác của từng loại dòng trong transcript, và các quy tắc suy ra chặng cho trường hợp lạc quy trình. Ví dụ: phiên viết plan mà không gọi skill nào.
- Cách đặt nhiều cầu thủ trên sân để không chồng lên nhau, và nhịp của từng động tác.
- Chi tiết bảng bên cạnh, thanh thời gian xem lại, và nhãn.
- Cách đóng gói và phục vụ file tĩnh trong `dist/`.
- Chiến lược test cho phần 3D. Tối thiểu là chạy thử bằng trình duyệt và chụp màn hình; tầng trạng thái thì test bằng vitest.
- Cập nhật `README.md` (lệnh `capo view`) và mục lục trong `CLAUDE.md`.

## 11. Các đợt sau (đã ghi nhận, không làm ở giai đoạn 1)

- Thiết kế lại màn toàn cảnh (sân tập). Người dùng sẽ góp ý trước khi làm.
- Theme thứ hai. **[CLAUDE]** Nếu người dùng vẫn thích không khí làng ninja, làm một làng ninja tự nghĩ ra, không dùng tên hay nhân vật của Naruto.
- Cho người dùng tự viết và nạp theme từ thư mục riêng.
- Tab agent team (giai đoạn 2): hiện cả công cụ/model của `capo` và subagent trong phiên chat, từ dữ liệu giai đoạn 1 đã lưu.
- Bộ nhân vật từ bên ngoài, sau khi kiểm tra giấy phép.
