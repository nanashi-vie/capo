# `capo view` — thiết kế màn theo dõi, theme sân New Chafford

Ngày: 2026-12-03, sửa 2026-12-31 và 2027-01-01. Trạng thái: **đã duyệt** (dự án 2). Người dùng duyệt từng phần của bản sửa 2027-01-01 qua bản xem trước và hai vòng hỏi.
Bản sửa 2027-01-01: dồn trận đấu vào nửa sân tấn công, nhân vật theo hình mẫu, toàn cảnh dạng khu liên hợp, một phong cách tả thực cho cả hai màn, cầu thủ nền, bảng bên cạnh thu gọn được, cách viết nhật ký, cách xem lại, thứ tự làm, và khớp lại với code `capo` trên `main`.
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
- **[NGƯỜI DÙNG]** **Không dữ liệu giả.** Thứ gì không có nguồn thì hiện "không rõ". Ngoại lệ duy nhất người dùng yêu cầu là **cầu thủ nền** (bên dưới).
- **[NGƯỜI DÙNG]** **Bắt cả chi tiết** worker đang làm gì theo thời gian thực, không chỉ "bắt đầu / xong".
- **[NGƯỜI DÙNG]** **Hiện cả các chặng trò chuyện** (brainstorm, spec, plan), lấy dữ liệu từ transcript chat của Claude.
- **[NGƯỜI DÙNG]** Bố cục **"cách 3"**: một màn toàn cảnh có mọi tính năng, bấm vào một tính năng thì vào xem chi tiết của nó.
- **[NGƯỜI DÙNG]** Theme chính là **sân bóng**, tên **New Chafford** (tên hư cấu, không dùng tên hay thương hiệu thật).
- **[NGƯỜI DÙNG]** Sau này **đổi được theme** theo sở thích của từng người dùng. Tên dự án và cách gọi chung không còn gắn với Konoha.
- **[NGƯỜI DÙNG]** **3D bằng Three.js.** Người dùng đã duyệt `prototypes/stadium-preview.html` (sân vận động) và `prototypes/match-preview.html` (nhân vật và thế trận, 2027-01-01). Màn toàn cảnh mới nằm trong cùng file này.
- **[NGƯỜI DÙNG]** **Mọi công cụ cùng một đội, cùng màu áo.** Phân biệt bằng **vị trí trên sân**. Từ 2027-01-01, trận đấu **dồn vào nửa sân tấn công** (thay cho quy ước cũ trải ra cả sân):
  - gần vạch giữa sân: đang đọc;
  - trước vòng cấm: đang sửa;
  - trong vòng cấm: đang chạy test (sút);
  - sau khi xong code: sang VAR để review.
- **[NGƯỜI DÙNG]** **Nhân vật theo hai hình mẫu** người dùng gửi (mô phỏng 3D một trận bóng): đội nhà áo đỏ, đối thủ xanh navy, thủ môn vàng, trọng tài xanh nhạt; bảng tên trên đầu, vòng tròn dưới chân. Chỉ lấy phong cách, không lấy tên hay thương hiệu thật trong hình.
- **[NGƯỜI DÙNG]** Ý nghĩa của đối thủ:
  - **Thủ môn đối phương là bộ test.** Cản phá nghĩa là test hỏng, bóng vào lưới nghĩa là test qua.
  - **Hậu vệ đối phương là các ghi chú review không đạt** của task đó. Họ rời sân sau khi review lại đạt.
  - **Đối thủ áp sát** nghĩa là task sắp hết thời gian. Bảng tên của chính đối thủ này ghi **"CÒN x PHÚT"**, không ghi trên bảng tên của cầu thủ. Hết giờ thì cầu thủ bị phạm lỗi và nằm sân.
  - Không có đối thủ quanh cầu thủ nghĩa là task không gặp trở ngại.
- **[NGƯỜI DÙNG]** Đối thủ và thủ môn dựng đơn giản, nhẹ (tự dựng được).
- **[NGƯỜI DÙNG]** Màn toàn cảnh **bố trí như ảnh mẫu** người dùng gửi (2027-01-01): một khu liên hợp bóng đá nhìn chéo từ trên cao, có sân vận động ở giữa, các sân phụ có rào, sân nhỏ, sân điền kinh, nhà cửa và cây. Ảnh mẫu là tranh 2D; màn này dựng bằng 3D.
- **[NGƯỜI DÙNG]** **Hai màn cùng một phong cách: tả thực** (2027-01-01, sau khi xem cả hai kiểu đặt cạnh nhau). Đường xá không được trắng chói.
- **[NGƯỜI DÙNG]** **Bảng quảng cáo:** dải dưới sân xen kẽ "NEW CHAFFORD" và "THEATRE OF PLANS"; dải trên khán đài chỉ có màu đỏ đô với chữ "NEW CHAFFORD".
- **[NGƯỜI DÙNG]** **Ban đêm** thì trụ đèn phát sáng và mặt sân sáng rõ.
- **[NGƯỜI DÙNG]** **Thêm các nhóm cầu thủ làm nền**, để sân không trống trải khi ít agent chạy. Họ mặc **cùng màu áo** với cầu thủ thật, vì vòng trắng dưới chân đã đủ để nhận ra task.
- **[NGƯỜI DÙNG]** Đồng ý các đề xuất sau của Claude (hai vòng hỏi, 2027-01-01):
  - mở lên theo chế độ sáng/tối của macOS, đổi tay được và nhớ lựa chọn;
  - ban đêm chỉ sân đang có tính năng mới bật đèn;
  - giai đoạn 1 mỗi cửa sổ chỉ xem **một repo**;
  - bấm vào tính năng còn đang trò chuyện thì vào sân, máy quay tới bảng chiến thuật;
  - không rõ model thật thì ghi "yêu cầu: X" nếu plan có nêu;
  - giữ nguyên thông báo macOS của `capo`; màn theo dõi chỉ thêm số việc cần người dùng lên tiêu đề tab, không có âm thanh;
  - bảng bên cạnh mở sẵn, thu gọn được, không bao giờ tự bung ra;
  - xem lại bằng một thanh thời gian ở đáy sân;
  - sân ở toàn cảnh vẽ thấp, không mái, khác sân bên trong;
  - làm hai plan, xen giữa là một plan nhỏ chạy thật (mục 11).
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
- Điều khiển, duyệt hay gửi lệnh tới `capo`.
- Chi phí và token chi tiết, nhiều người dùng, đăng nhập, triển khai lên mạng.
- Âm thanh, bình luận viên.
- Xem nhiều repo trong một cửa sổ.

**Phản-mục-tiêu (dù chạy được vẫn là thất bại)**
- Đẹp nhưng không giúp thấy tình hình của tính năng.
- Dữ liệu giả: có người **trông như đang làm task** (bảng tên, vòng dưới chân, số áo, bóng, cú sút, ăn mừng) mà không có sự kiện thật đứng sau. Cầu thủ nền không được có những dấu hiệu đó.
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

### 5.4 Bố trí trận đấu trên sân (2027-01-01)

Hình mẫu quay gần, trong khi bản 2026-12-31 trải các task ra cả sân. Ở góc truyền hình của bản xem trước, cầu thủ chỉ cao khoảng 20px trên khung 812px.

- **A. Dồn vào nửa sân tấn công.** ← **chọn** [NGƯỜI DÙNG]
  - Ưu điểm: một góc máy thấy rõ mọi task cùng lúc, nhân vật đủ lớn.
  - Đổi lại: bỏ quy ước "sân nhà / giữa sân" cũ, nửa sân còn lại để trống.
- **B. Giữ cả sân, máy quay lia theo cầu thủ.**
  - Ưu điểm: giữ quy ước cũ.
  - Đổi lại: toàn cảnh vẫn nhỏ; khi lia theo một cầu thủ thì không thấy các task khác.

### 5.5 Màn toàn cảnh (2027-01-01)

- **A. Dựng khu liên hợp bằng 3D.** ← **chọn** [CLAUDE]
  - Ưu điểm: xoay và phóng to được, cầu thủ và bảng tên nằm đúng chỗ, sân thay đổi theo tính năng, dùng chung mã nhân vật với màn chi tiết.
  - Đổi lại: không mịn như tranh vẽ tay.
- **B. Dùng một tranh 2D làm nền, đặt bảng tên lên trên.** Giống ảnh nhất, nhưng góc nhìn cố định, số sân cố định, và phải có tranh đủ quyền sử dụng (ảnh mẫu có thương hiệu thật và dấu của công cụ tạo ảnh).
- **C. Giữ sân tập của bản xem trước cũ.** Loại vì người dùng muốn đổi.

### 5.6 Phong cách chung (2027-01-01)

- **A. Tả thực cho cả hai màn.** ← **chọn** [NGƯỜI DÙNG] Giữ đúng vẻ của phần trong sân đã duyệt.
- **B. Hoạt hình cho cả hai màn** (màu phẳng, viền mực). Giống ảnh mẫu của toàn cảnh hơn, nhưng đổi vẻ của sân bên trong.
- **C. Mỗi màn một kiểu.** Loại vì người dùng muốn đồng bộ.

### 5.7 Lấp chỗ trống trên sân khi ít task (2027-01-01)

- **A. Các nhóm cầu thủ nền, lấp cho đủ 10 người mỗi đội.** ← **chọn** [CLAUDE]
  - Ưu điểm: nhìn như một trận thật; số người trên sân gần như không đổi dù có 1 hay 6 task.
  - Đổi lại: phải giữ cho họ khác hẳn cầu thủ có task (mục 6.4).
- **B. Cầu thủ khởi động ở nửa sân còn lại.** Không lẫn với task, nhưng nửa sân đang xem vẫn trống.
- **C. Máy quay tự tiến sát khi ít task.** Không cần người nền, nhưng cỡ hình cứ nhảy mỗi khi có task bắt đầu hay xong.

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

### 6.2 Màn toàn cảnh (khu liên hợp)

**[NGƯỜI DÙNG]** Màn toàn cảnh có mọi tính năng; bấm vào một tính năng thì vào sân của nó. Hình thức theo ảnh mẫu (mục 2), mẫu dựng thử: `prototypes/match-preview.html`.

**Chỗ đứng cho biết chặng [CLAUDE]:** nhìn tính năng nằm ở đâu là biết nó đang ở chặng nào.

| Khu | Số chỗ | Tính năng ở đó | Trên sân |
|---|---|---|---|
| Sân vận động chính | 1 | đang thực thi | số cầu thủ chạy trên sân = số worker đang chạy |
| Sân lớn có rào | 3 | các tính năng đang thực thi khác, và tính năng chờ duyệt | đang thực thi: như trên; chờ duyệt: cả đội đứng vòng giữa sân |
| Sân nhỏ | 4 | còn trò chuyện: ý tưởng, thiết kế, kế hoạch | HLV và "Bạn" |
| Sân điền kinh | nhiều | đã vào `dev` | mỗi tính năng một lá cờ |

- **Ai vào sân chính:** tính năng đang thực thi có `run_started` sớm nhất. Nó giữ sân tới khi đổi chặng, để chỗ đứng không nhảy qua lại. Không có gì đang thực thi thì sân chính để trống.
- **Đổi chặng** thì tính năng chuyển sang khu mới; trong cùng một khu thì giữ nguyên chỗ.
- **Hết chỗ:** ưu tiên tính năng đang cần người dùng, rồi tới tính năng có sự kiện mới nhất. Phần còn lại vẫn có trong danh sách ở bảng bên cạnh, nên không tính năng nào bị mất.
- **Sân trống** không có người và không có bảng tên.

**Bảng tên của tính năng:** tên, chặng và tiến độ (`Thực thi · 1/8 · cần bạn 1`). Màu: đỏ là đang thực thi, vàng nhấp nháy là đang cần người dùng (kể cả chờ duyệt), nền tối là còn trò chuyện, xanh lá là đã vào `dev`. Các bảng tên không đè nhau (mục 6.4).

**Bảng bên cạnh:** danh sách mọi tính năng, cái cần người dùng đứng đầu, rồi nhật ký gộp (mục 6.6). Chú giải của trận đấu chỉ hiện trong sân.

**Hình thức [CLAUDE], theo các quyết định ở mục 2:**
- Tả thực, cùng ánh sáng và vật liệu với sân bên trong. Đường nhựa xám có vạch kẻ, nền đất và tường nhà màu dịu: không mảng nền nào sáng hơn bảng tên.
- **Ban đêm:** sân đang có tính năng thì trụ đèn phát sáng và mặt sân sáng rõ; sân trống tắt đèn, chìm vào nền tối. Mọi sân bật đèn được đều có trụ đèn riêng, để ánh sáng có nguồn. Ban ngày thì đèn tắt.
- Ống kính dài, nhìn chéo từ trên xuống; người dùng vẫn xoay và phóng to được.
- Cầu thủ to hơn tỉ lệ thật khoảng ba lần để còn nhìn thấy.
- Nhà, cây và khán giả là cảnh nền. **Không** vẽ người đi lại trên lối đi như trong ảnh mẫu, và **không có cầu thủ nền** ở màn này, vì ở đây số người trên sân chính là số worker đang chạy.
- Sân chính vẽ thấp và không mái để nhìn được vào trong. Sân bên trong vẫn là hai tầng có mái; khác nhau như vậy là có chủ ý.
- Ghế và bảng quảng cáo theo màu của New Chafford, không dùng thương hiệu trong ảnh mẫu.

Màn này là một module riêng, không dùng chung cảnh với sân thi đấu.

**[CLAUDE]** Khi số tính năng lớn: mặc định tính các tính năng của 14 ngày gần nhất, cộng mọi tính năng chưa xong; có ô lọc để xem thêm. Lý do: khu liên hợp không thể chứa hàng chục tính năng mà vẫn đọc được.

### 6.3 Sân New Chafford (chi tiết một tính năng)

Dựng như bản xem trước đã duyệt:
- khán đài hai tầng với ghế xếp chữ NEW CHAFFORD;
- khán giả dạng instanced (hàng loạt);
- mái, đèn;
- bảng quảng cáo: dải dưới sân xen kẽ ô đỏ "NEW CHAFFORD" và ô trắng "THEATRE OF PLANS"; dải giữa hai tầng khán đài màu đỏ đô, chỉ có chữ "NEW CHAFFORD";
- sân cỏ có đủ vạch, khung thành có lưới;
- hai băng ghế dự bị, màn VAR, màn hình lớn.

**Góc máy**
- **Truyền hình (mặc định):** nhìn chéo từ trên xuống nửa sân tấn công, khung thành ở bên trái. Khung hình phải chứa cả ba vùng (đọc, sửa, test), khung thành, màn VAR, và chỗ đứng của task đang cần người dùng.
- **Theo cầu thủ:** bấm vào một cầu thủ (hoặc nút "Cầu thủ kế tiếp") thì máy hạ xuống sau lưng cầu thủ, nhìn về khung thành và đi theo.
- **Từ trên** và **sau khung thành.** Góc từ trên chỉ hiện dòng đầu của bảng tên cho đỡ rối.
- **Bảng chiến thuật:** góc mặc định khi tính năng còn ở chặng trò chuyện (xem dưới).
- Người dùng vẫn tự xoay và phóng to được ở mọi góc.
- **[CLAUDE]** Cửa sổ hẹp thì nới góc nhìn để giữ nguyên bề ngang thấy được, không ai bị cắt ở hai bên.

**Ngày hay đêm:** dùng chung cho cả hai màn. Mở lần đầu thì theo chế độ sáng/tối của macOS và đổi theo khi macOS đổi. Người dùng bấm nút đổi thì giữ lựa chọn đó, nhớ trong trình duyệt.

**Tính năng còn ở chặng 0–2** (ý tưởng, thiết kế, kế hoạch) chưa có trận đấu. Bấm vào thì vẫn vào sân này, nhưng máy quay tới **bảng chiến thuật** ở đường biên: HLV, "Bạn", và mỗi subagent đang chạy là một trợ lý. Bảng ghi tên chặng và tên tính năng; không ghi nội dung trò chuyện. Sân phía sau để trống, không có cầu thủ nền.

Bảng bên cạnh: xem mục 6.6.

**[CLAUDE]** Góc trên bên trái có **bảng tỉ số** kiểu truyền hình: tên tính năng, "task đã gộp / tổng task", và số phút tính từ `run_started` gần nhất. Màn hình lớn trên khán đài hiện cùng dữ liệu đó.

### 6.4 Ánh xạ sự kiện → cảnh

**Hình dáng** (mẫu: `prototypes/match-preview.html`)

| Nhân vật | Trang phục | Số áo | Bảng tên |
|---|---|---|---|
| Cầu thủ | áo đỏ, quần trắng, tất đen | id task | nền đỏ. Dòng 1: công cụ + id task (`CLAUDE 2`). Dòng 2: model · việc đang làm (`Sonnet · sửa login.ts`). Không rõ model thật thì ghi model mà plan yêu cầu (`yêu cầu: gpt-x · chạy test`); plan cũng không nêu thì ghi `không rõ model` |
| Hậu vệ (ghi chú review) | cả bộ xanh navy | id của task bị cản | nền navy, ghi tiêu đề ghi chú; **chỉ hiện khi task đó đang được chọn** |
| Đối thủ áp sát | cả bộ xanh navy | id của task bị cản | nền navy, chữ vàng: **"CÒN x PHÚT"**; luôn hiện |
| Thủ môn | cả bộ vàng, găng trắng | không có | chỉ hiện khi có kết quả test: "TEST QUA" hoặc "TEST HỎNG", kèm id task |
| Trọng tài | áo xanh nhạt, quần đen | không có | nền xanh nhạt, chỉ hiện khi đang review: model + id task |
| HLV, trợ lý, "Bạn" | áo khoác | không có | nền tối |
| Cầu thủ nền | y như cầu thủ và đối thủ | không có | **không có** |

**[CLAUDE]** Quy tắc chung:
- **Vòng tròn dưới chân:** trắng là worker đang chạy, vàng là cầu thủ người dùng đang chọn.
- **Bảng tên không được đè lên nhau.** Cầu thủ đang chọn được ưu tiên giữ chỗ, rồi tới các worker, rồi tới những người khác; cùng hạng thì người gần máy quay hơn được trước. Bảng còn lại dịch lên trên. Thứ hạng phải cố định để hai người chạy cạnh nhau không liên tục đổi chỗ bảng tên. Hậu vệ đứng lệch sang bên để không bị bảng tên của cầu thủ che.
- **Chữ trên bảng tên phải ngắn:** đường dẫn chỉ hiện tên file; đường dẫn đầy đủ nằm trong ô thông tin.
- **Mũi nhọn của bảng tên nằm hẳn dưới bảng**, không đè lên chữ.

**Cầu thủ nền**

**[NGƯỜI DÙNG]** muốn có các nhóm cầu thủ làm nền cho sân đỡ trống. Cách làm **[CLAUDE]**:

- **Ai có bảng tên và vòng dưới chân thì là task thật.** Cầu thủ nền không có bảng tên, vòng dưới chân, số áo hay bóng, và không bao giờ sút hay ăn mừng. Áo thì giống hệt [NGƯỜI DÙNG].
- **Lấp cho đủ 10 người mỗi đội** (không tính thủ môn): số cầu thủ nền áo đỏ = 10 trừ số worker đang trên sân; áo navy = 10 trừ số hậu vệ và đối thủ áp sát. Task mới vào sân thì một cầu thủ nền rời đi. Đủ 10 rồi thì không còn ai làm nền.
- **Đi theo nhóm** 2–3 người của hai đội, mỗi nhóm trôi chậm quanh một chỗ. Nhóm đứng trong khung của góc truyền hình được xếp trước.
- **Giữ khoảng cách với cầu thủ có task và trọng tài:** áo đỏ ít nhất 6 m, áo navy ít nhất 9 m. Lý do: đối thủ đứng cạnh cầu thủ nghĩa là task đang gặp trở ngại, nên đối thủ nền đứng gần sẽ bị đọc nhầm.
- **Chỉ có ở chặng thực thi, khi run đang chạy.** Run đã dừng thì họ đứng yên như mọi người khác. Chờ duyệt, đã vào `dev` và các chặng trò chuyện thì không có.
- Bấm vào thì ô thông tin ghi "Cầu thủ nền, không ứng với task nào". Họ không có trong tầng trạng thái, nhật ký hay số đếm nào; theme tự vẽ (mục 6.8).

**Đội nhà và trọng tài**

| Nhân vật | Là gì | Ghi chú |
|---------|-------|---------|
| HLV (áo khoác) | chương trình `capo` (`role: program`) | đứng đường biên; cầm bảng/danh sách theo chặng |
| "Bạn" | người dùng | xuất hiện ở chặng 0–2 và khi `run_needs_user` |
| Trợ lý HLV (áo khoác khác màu) | một subagent trong phiên chat ở chặng 0–2 | **[CLAUDE]** đứng quanh bảng chiến thuật khi subagent đang chạy, rời đi khi xong; nhãn: mô tả ngắn + model |
| Cầu thủ | một worker đang làm một task | số áo = id task; tên công cụ nằm trên bảng tên |
| Băng đội trưởng | model mạnh nhất | hiện khi model thực tế (`model`) là model mạnh; không biết thì không đeo và ghi "không rõ" |
| Trọng tài | người review (`role: judge`) | **[CLAUDE]** khi không có review nào, một trọng tài đứng yên trên sân; khi có review thì chạy ra màn VAR. `capo` có thể review nhiều task cùng lúc: mỗi review đang chạy là một trọng tài ở màn VAR |
| Cầu thủ chờ người dùng | `task_blocked` | đứng ở đường biên, bảng tên vàng nhấp nháy "CẦN BẠN · TASK 6", dòng dưới ghi lý do (ví dụ "quyền: npm install zod") |
| Cầu thủ khởi động | task kế tiếp có thể chạy ngay | — |
| Ghế dự bị | task đang chờ task khác | — |

**[CLAUDE]** Model "mạnh nhất" được xác định theo model mà `capo` dùng cho review trong cấu hình của run (ghi vào `run_started.detail`), không theo một danh sách tên model cứng.

**Vị trí và động tác của cầu thủ** (từ `worker_activity`, xem mục 7):

| `kind` | Vị trí | Động tác |
|--------|--------|----------|
| `read` (đọc file, tìm kiếm) | gần vạch giữa sân, cách khung thành khoảng 37–49 m | chạy chậm qua lại |
| `edit` (sửa, ghi file) | trước vòng cấm, khoảng 20–31 m | dẫn bóng |
| `test` (chạy lệnh test) | trong vòng cấm, khoảng 6–15 m | sút |
| `command` (lệnh khác) | giữ vị trí cũ | đứng, chỉ tay |
| đã quá 15 giây không có hoạt động mới | giữ vị trí cũ | đi bộ; dòng 2 giữ hoạt động gần nhất |
| không có hoạt động (công cụ không xuất luồng) | trước vòng cấm | chạy nhẹ, dòng 2 ghi "đang làm" |

**Từ lúc worker dừng tới lúc gộp** (thứ tự sự kiện đúng như `capo` ghi):

1. `tests_started` (`stage: 'worker'`): worker đã dừng, `capo` bắt đầu chạy bộ test. Cầu thủ vào vòng cấm chuẩn bị sút; đối thủ áp sát rời đi vì đồng hồ của worker đã dừng.
2. `tests_finished` (`stage: 'worker'`): cú sút quyết định. Qua thì bóng vào lưới, hỏng thì thủ môn cản phá.
3. `worker_finished` với `outcome: 'changed'`: cầu thủ và trọng tài ra màn VAR. **Cả khi test hỏng** cũng vậy, vì `capo` vẫn đưa kết quả test cho người review. `outcome` khác `changed` thì không có review: sự kiện kế tiếp là `worker_started` (làm lại) hoặc `task_blocked`.
4. `review_passed`: trọng tài ra hiệu bàn thắng hợp lệ, cầu thủ ăn mừng ngắn rồi đứng chờ ở đường biên, dòng 2 ghi "chờ gộp". `review_failed`: cầu thủ quay lại sân, hậu vệ xuất hiện (xem dưới).
5. `tests_started` / `tests_finished` (`stage: 'merge'`): `capo` gộp thử và test lần lượt từng task. Dòng 2 ghi "đang gộp và test"; không vẽ thêm cú sút.
6. `task_merged`: cầu thủ về đứng hàng ăn mừng và bảng tỉ số tăng. Gộp hỏng (`merge_conflict`, `tests_failed_after_merge`) thì là `task_blocked`: cầu thủ chờ người dùng ở đường biên.

**Đối thủ (áo màu khác, dựng đơn giản)**

| Đối thủ | Là gì | Xuất hiện / biến mất |
|---------|-------|----------------------|
| Thủ môn | bộ test | luôn ở khung thành. Cú sút có hai nguồn (xem dưới): hỏng thì thủ môn cản phá, qua thì bóng vào lưới |
| Hậu vệ | mỗi ghi chú review không đạt của task | `review_failed` sinh số hậu vệ = số ghi chú (thay cho các hậu vệ của lần review trước), đứng giữa cầu thủ và khung thành; `review_passed` thì họ rời sân |
| Đối thủ áp sát | lần chạy worker hiện tại sắp hết thời gian | **[CLAUDE]** tính **theo từng lần chạy** từ `worker_started` và `timeoutMs` (mỗi lần làm lại sau review không đạt có đồng hồ riêng, đúng như `workerTimeoutMinutes` của `capo`); xuất hiện khi đã dùng ≥ 75%, áp sát dần. Số phút còn lại làm tròn lên; dưới một phút thì ghi "CÒN < 1 PHÚT". Khi xem lại, tính theo thời điểm đang xem. Nhật ký không có `worker_started` thì không vẽ đối thủ này |
| (phạm lỗi) | worker hết thời gian | cầu thủ ngã, nằm sân; nhãn "hết giờ". **Review** quá giờ thì không phải phạm lỗi: trọng tài VAR đứng chờ, nhãn "review quá giờ" |

**[CLAUDE]** Nguồn cú sút:
- Worker tự chạy test trong lúc làm (`worker_activity` kind `test`): cú sút thử.
- Bộ test mà `capo` chạy ngay sau worker (`tests_finished`, `stage: 'worker'`): cú sút quyết định của task. Mọi task đều có cú sút này, kể cả khi worker không tự chạy test.
- Bộ test `capo` chạy khi gộp thử (`stage: 'merge'`): hiện trên bảng tên, trong nhật ký và ô thông tin, không vẽ thêm cú sút.
- Chỉ có một thủ môn: nhiều task có kết quả test gần nhau thì các cú sút diễn ra lần lượt, bảng tên thủ môn ghi rõ của task nào. Trạng thái và nhật ký vẫn cập nhật ngay, không chờ hoạt hình.

**[CLAUDE]** Mỗi ghi chú review là một hậu vệ. Review cũ không có danh sách ghi chú thì hiện **một** hậu vệ cho cả lần review không đạt.

Hiện **tối đa 4 hậu vệ** cho một task. Nếu có nhiều ghi chú hơn, thêm nhãn "+N". Đây là [CLAUDE], để sân không quá rối.

Nếu kết quả test không xác định được (luồng không cho biết mã thoát), cú sút dừng trước khung thành và mang nhãn "không rõ". Không được vẽ bàn thắng hay cản phá.

**`task_blocked`** vì bất kỳ lý do nào trừ hết giờ: cầu thủ đứng ở đường biên với bảng tên vàng như trên, dòng 2 ghi lý do bằng lời thường. Hết giờ thì nằm sân như bảng trên, bảng tên cũng chuyển vàng vì cũng đang chờ người dùng.

**Sự kiện của `capo`, không thuộc task nào:**
- `config_restored`: bảng tên HLV đổi sang vàng, ghi "đã khôi phục cấu hình"; ô thông tin hiện danh sách file. Worker gây ra việc đó, nếu có, hiện qua `task_blocked` (`outside_write`).
- `tool_overridden`: chỉ hiện trong nhật ký và ô thông tin. Sự kiện này nghĩa là *định nghĩa* của một công cụ bị file khác thay lúc bắt đầu run, **không phải** thay người giữa trận.

**Chạy lại và run bị dừng [CLAUDE]:** `capo` ghi tiếp vào cùng một nhật ký khi chạy lại plan.
- Gặp `run_started` mới: task đã gộp giữ nguyên; task nằm trong `detail.blockedTasks` vẫn bị chặn (người dùng chưa cho chạy lại); mọi task khác quay về chờ. Hậu vệ, đối thủ áp sát và trọng tài đang review của lần trước biến mất.
- Chỉ khi đang xem tới cuối nhật ký: nhật ký cho thấy run còn dở nhưng tiến trình `capo` không còn sống (file `lock` trong thư mục run thiếu, hoặc pid trong đó đã chết): các cầu thủ đứng yên, bảng tỉ số ghi "đã dừng". Không vẽ ai đang chạy khi không có gì đang chạy.

### 6.5 Xem trực tiếp và xem lại

- **Trực tiếp:** máy chủ theo dõi đuôi file `events.jsonl` của run đang chạy và các transcript đang được ghi. Có sự kiện mới thì đẩy lên trang qua Server-Sent Events. Đây là [CLAUDE]; WebSocket không cần vì luồng dữ liệu chỉ chạy một chiều.
- **Xem lại:** cùng một luồng sự kiện, điều khiển bằng một thanh mảnh ở đáy sân:

  ```
  ● TRỰC TIẾP   ▶  ├──●─────◆────────◆───────┤  14:35   ×1 ×10 ×60
  ```

  - Dấu ◆ đánh dấu chỗ test hỏng, review không đạt và chỗ cần người dùng; rê chuột thì hiện câu nhật ký, bấm vào thì nhảy tới đó.
  - Kéo lùi là chuyển sang xem lại, nhãn đổi thành "XEM LẠI". Bấm "Trực tiếp" để về hiện tại. Sự kiện mới vẫn được nhận trong lúc xem lại nhưng không kéo cảnh đi.
  - Run đã xong hoặc đã dừng thì mở ra ở **trạng thái cuối**, không tự phát; nhãn là "ĐÃ XONG" hoặc "ĐÃ DỪNG".
  - **[CLAUDE]** Plan được chạy nhiều lần thì thanh nối các lần chạy liền nhau, bỏ khoảng nghỉ giữa hai lần, có vạch ngăn.
  - **[CLAUDE]** Ô "Cần bạn" (mục 6.6) luôn nói về hiện tại, nên lúc xem lại thì ẩn lệnh đi.
- **Nguyên tắc chung:** cảnh là **một hàm của trạng thái**, và trạng thái được tính từ các sự kiện đã xảy ra tới thời điểm đang xem. Kéo tới đâu thì cảnh dựng lại đúng trạng thái tại đó; chỉ hoạt hình chuyển tiếp là được thêm vào giữa hai trạng thái.

### 6.6 Bảng bên cạnh và nhật ký

**Bấm để kiểm chứng.** Bấm vào bất kỳ nhân vật hay đối thủ nào (trừ cầu thủ nền) thì ô thông tin hiện:
- vai trò, công cụ, model yêu cầu và model thực tế;
- task và hoạt động hiện tại;
- danh sách sự kiện gốc liên quan, kèm thời gian và `summary`.

**Thứ tự trong bảng**, từ trên xuống:
- trong sân: tên và thanh chặng → ô "Cần bạn" (nếu có) → ô thông tin → nhật ký → chú giải (gập sẵn, bấm mới mở);
- ở toàn cảnh: danh sách tính năng → nhật ký gộp.

**Thu gọn.** Người dùng thu gọn bảng bằng nút hoặc phím `N`; sân chiếm phần còn lại.
- Khi thu gọn, còn một dải mảnh bên phải: nút mở, ô vàng đếm việc cần người dùng, và số sự kiện quan trọng chưa xem.
- Sự kiện quan trọng mới lướt qua góc dưới bên phải khoảng 7 giây rồi mờ đi.
- Mặc định mở; cửa sổ hẹp dưới 900px thì thu gọn sẵn. Nhớ lựa chọn cuối trong trình duyệt. **Không bao giờ tự bung ra**, kể cả khi có việc cần người dùng.

**Ô "Cần bạn"** nền vàng, nói: kẹt gì bằng lời thường, nguyên văn `detail`, và lệnh cần chạy kèm nút chép. Màn theo dõi không tự chạy lệnh.

| Tình huống | Lệnh gợi ý |
|---|---|
| có task bị chặn, run đã dừng | `capo retry <plan> <id>` cho từng task, rồi `capo run <plan>`, nối bằng `&&` |
| có task bị chặn, run vẫn đang chạy | như trên, kèm câu "các task khác vẫn đang chạy, đợi run dừng rồi hãy chạy lệnh" |
| chờ duyệt | `capo merge <plan>` |
| run dở dang nhưng tiến trình `capo` đã chết | `capo run <plan>` |

Phải đợi run dừng vì `capo` đang chạy sẽ ghi đè trạng thái mà `capo retry` vừa sửa, trả cấu hình trong `.capo/` về như lúc bắt đầu, và không cho chạy hai run cùng một plan. Đường dẫn có khoảng trắng thì phải đặt trong dấu nháy.

Tiêu đề tab trình duyệt ghi số việc cần người dùng: `(2) Cần bạn · New Chafford`. Số đếm là **số tính năng** ở toàn cảnh và **số task bị chặn** (hoặc 1 nếu chờ duyệt) ở trong sân.

**Nhật ký**
- **Viết bằng lời thường**, không in tên sự kiện: "Task 2 review không đạt, 2 ghi chú". Bấm vào dòng thì mở ra sự kiện gốc, và máy quay hướng tới nhân vật liên quan.
- **Chấm màu kèm chữ cho trình đọc màn hình:** xanh lá là xong, đỏ là hỏng, vàng là cần người dùng, xanh dương là cột mốc, xám là việc lặt vặt.
- **Hai mức xem:** "Quan trọng" (mặc định) và "Tất cả".
- **Lọc theo task:** chọn một cầu thủ thì nhật ký chỉ còn task đó, có nút bỏ lọc.
- **Ở toàn cảnh** mức "Quan trọng" chỉ giữ mốc của tính năng và chỗ cần người dùng.

**[CLAUDE]** Phân loại, dùng chung cho màn theo dõi và lệnh `capo log` (mục 9):

| Màu | Mức | Sự kiện |
|---|---|---|
| xanh lá | quan trọng | `worker_finished` với `changed` ("viết xong code, chuyển sang review"), `review_passed`, `task_merged`, `run_merged_to_dev` |
| đỏ | quan trọng | `tests_finished` không qua hoặc quá giờ, `review_failed`, `config_restored` |
| vàng | quan trọng | `task_blocked`, `run_needs_user`, `run_awaiting_merge` |
| xanh dương | quan trọng | `run_started`, `task_started`, `worker_started` từ lần 2 |
| xám | chỉ ở "Tất cả" | `worker_activity` (kể cả khi worker tự chạy test và hỏng, vì đó là chuyện thường khi đang làm), `worker_started` lần 1, `tests_started`, `tests_finished` qua, `worker_finished` khác `changed` (ngay sau đó là `task_blocked` hoặc lần làm lại, nên không báo hai lần), `libraries_installed`, `tool_overridden` |

Sự kiện lạ (nhật ký do bản `capo` mới hơn ghi) thì hiện `summary`, màu xám.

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
- **Khung chung:** thanh chặng, danh sách tính năng, ô "Cần bạn", ô thông tin, nhật ký, thu gọn bảng, thanh thời gian xem lại, nút sáng/tối. Mọi theme dùng chung phần này, nên đổi theme không mất chức năng. Khung chung nói bằng từ trung tính ("worker", "review", "test").
- **Theme:** nhận trạng thái và vẽ cảnh. Mỗi theme cung cấp:
  - mã và tên hiển thị (theme đầu tiên: `football`, "Sân New Chafford");
  - cảnh toàn cảnh và cảnh chi tiết;
  - bảng từ để khung chung ghi kèm tên nhân vật, ví dụ worker → "Cầu thủ", bộ test → "Thủ môn";
  - các góc máy;
  - cách báo về khung chung là người dùng vừa bấm vào tác nhân nào, và cách hướng camera tới một tác nhân.

**Quy tắc cho theme:**
- Mọi tác nhân và trở ngại trong trạng thái đều phải thấy được trong cảnh. Theme không vẽ được thứ gì thì khung chung vẫn phải hiện nó.
- Theme không tự đọc nhật ký hay transcript, và không tự thêm hành động không có trong trạng thái ("không dữ liệu giả" áp dụng cho mọi theme).
- Theme được vẽ **người nền trang trí**, miễn là họ không mang dấu hiệu của tác nhân thật, và bấm vào thì báo về khung chung là "không ứng với task nào". Với theme sân bóng đó là cầu thủ nền (mục 6.4).
- Sáng hay tối là lựa chọn của khung chung, truyền xuống cho theme.
- Từ ngữ bóng đá chỉ nằm trong thư mục của theme `football`.

**Chọn theme:** menu trên trang, lựa chọn được nhớ trong trình duyệt; `--theme <mã>` ghi đè cho lần chạy đó. Khi chỉ có một theme thì không hiện menu. Đổi theme giữa chừng thì giữ nguyên tính năng và thời điểm đang xem.

Phần test tự động tập trung vào tầng trạng thái. Ranh giới theme được test bằng một theme giả rất nhỏ chỉ dùng trong test: cùng một trạng thái phải chạy được với cả hai theme mà không sửa khung chung.

### 6.9 Nhân vật và tài nguyên 3D

- **[CLAUDE]** Giai đoạn 1 dùng nhân vật dựng bằng code (low-poly, hoạt hình bằng code) theo mẫu trong `prototypes/match-preview.html`. Lý do: các bộ nhân vật CC0 đã tìm (Quaternius, KayKit) không có động tác sút.
- Tài nguyên bên ngoài chỉ được dùng khi **đã kiểm tra giấy phép** là CC0 hoặc tương đương, và phải ghi nguồn trong repo.
- Hai mẫu sân vận động người dùng tìm được (Cinevva, Sketchfab) **chỉ để tham khảo**:
  - Cinevva ghi giấy phép "Unknown".
  - Mẫu Sketchfab có bảng quảng cáo thương hiệu thật.
- Không dùng tên, logo hay thương hiệu thật nào trên sân.

### 6.10 Hiệu năng

**[CLAUDE]** Phải mượt (khoảng 60 khung hình/giây) trên MacBook của người dùng, với sân đầy đủ và khoảng 35 nhân vật, tính cả cầu thủ nền.

Đo trên Apple M4 với khung vẽ 1110×812: cả hai bản xem trước, gồm cả màn toàn cảnh mới, mất khoảng 6–10 ms để vẽ một khung hình, dưới mức 16,7 ms mà 60 hình/giây cần. Số này đã gồm kiểu tả thực, ban đêm có đèn sáng (9,2 ms, nặng nhất) và 13 cầu thủ nền (thêm khoảng 0,8 ms). Cách đo: vẽ rồi đọc lại một điểm ảnh để chờ GPU xong. **Đừng** đo bằng cách đếm khung hình trong trình duyệt của app: cùng một cảnh có lúc ra 8, có lúc ra 120, tùy máy đang bận gì.

Cách giữ nhẹ, đã thử trong bản xem trước:
- ghế và khán giả dạng instanced (~35k ghế, ~22k khán giả), vật liệu đơn giản;
- khán giả nhấp nhô bằng shader, không ghi lại hàng chục nghìn ma trận bằng CPU;
- đổ bóng chỉ tính cho khu vực sân;
- giới hạn độ nét ở 1,5 lần.

Khi tab bị ẩn, màn theo dõi ngừng vẽ nhưng vẫn nhận sự kiện.

## 7. Thay đổi trong `capo`

Đây là phần duy nhất chạm vào dự án 1. Mọi thay đổi phải có test, và không được đổi hành vi hiện có của các sự kiện cũ.

### 7.1 Worker xuất dạng luồng

- **Mục mới trong file định nghĩa công cụ: `modes.work.stream`** (không bắt buộc). Mục này **chỉ mô tả cách đọc output**; đối số vẫn nằm ở `modes.work.args` như cũ, và `args` của `claude` với `agy` đổi sang `stream-json`. **[CLAUDE]** Mục nằm **trong `modes.work`**, không nằm ở cấp ngoài: công cụ `extends` mà tự khai `modes.work` thì thay cả khối, nên đối số và cách đọc luôn đi cùng nhau. Mục này khai báo:
  - cách nhận ra một lần gọi công cụ và kết quả của nó, kèm mã để ghép hai phần;
  - tên công cụ nào là `read` / `edit` / `command`, và trường nào chứa đường dẫn hoặc lệnh;
  - dấu hiệu lệnh chạy **qua** hay **hỏng**; không khớp dấu hiệu nào thì là "không rõ" (ví dụ lệnh bị từ chối quyền thì không phải test hỏng);
  - chỗ lấy câu trả lời cuối, để nói được lý do khi công cụ thoát lỗi mà không ghi gì ra stderr (ví dụ hết phiên đăng nhập);
  - chỗ lấy model thực tế, thay cho `modelFrom`. Công cụ nào báo model trong luồng thì bảng tên có model thật ngay lúc worker còn chạy.
- Công cụ không có mục `stream` thì chạy như hiện nay; cầu thủ hiện "đang làm".
- Chỉ chế độ `work` có luồng. Chế độ `review` giữ nguyên `--output-format json`, nên cách đọc kết quả review không đổi.
- **Đã chạy thử (2027-01-01):** `agy` 1.6.7 với `--output-format stream-json` báo từng lần gọi công cụ (`read_file`, `edit_file`, `run_command`), đường dẫn, lệnh và mã thoát; có lúc không kèm output của lệnh, khi đó kết quả test là "không rõ". `agy` chỉ báo model (ở dòng `init`) khi được gọi kèm `--model`, tức là khi plan ghi `agy / <model>`; plan chỉ ghi `agy` thì nó dùng model mặc định mà không nói là model nào. Giá trị này là model `agy` đã nhận chạy (tên sai thì nó báo lỗi ngay), và với model orchestrator thì là tên orchestrator, không phải các model bên trong. `claude` 2.1.330 cần `--output-format stream-json --verbose`; model nằm trong từng tin nhắn của trợ lý, giá trị `<synthetic>` là tin nhắn do chương trình tự tạo nên phải bỏ qua.
- **Nhận ra lệnh test:** **[CLAUDE]** lệnh Bash nào bắt đầu bằng `config.testCommand` thì là `test`. Lệnh có nối thêm lệnh khác (`npm test | tail`, `npm test; …`) thì mã thoát không phải của test, nên kết quả là "không rõ". Riêng `npm test && …`: thoát 0 chứng tỏ test qua, thoát lỗi thì không rõ lỗi của lệnh nào. Test bị `claude` đưa xuống chạy nền (quá thời hạn của một lệnh, hoặc do worker yêu cầu) cũng là "không rõ", dù `claude` không báo lỗi. Plan không có lệnh test riêng cho từng task, và giai đoạn này không đổi định dạng plan. Không đoán theo tên lệnh.
- `runInvocation` đọc stdout theo từng dòng khi worker đang chạy thay vì chỉ gom lại. Kết quả cuối vẫn phải trả về như cũ để phần review/merge không đổi.
- Các ràng buộc an toàn giữ nguyên: `FORBIDDEN_FLAGS` vẫn kiểm tra toàn bộ đối số, và `capo tool check` chạy đúng bộ đối số mà worker sẽ dùng.
- **[CLAUDE]** Mục `stream` **nằm trong mã băm** của file định nghĩa như mọi mục khác. Vì vậy sau khi nâng cấp, mọi công cụ loại `verify` (gồm `agy`) phải chạy lại `capo tool check <tên>`. `claude` và các tài khoản `extends` nó mà chỉ đổi `env` hay `maxParallel` vẫn là `trusted`, không phải làm gì; bản sao `claude` chép tay cả `modes` thì mất trạng thái `trusted`. Chấp nhận điều này vì nó giữ nguyên mô hình an toàn; `README.md` phải ghi rõ.

### 7.2 Sự kiện `worker_activity`

Sự kiện mới, dùng chung các trường của `CapoEvent`, thêm:

```ts
detail: {
  kind: 'read' | 'edit' | 'test' | 'command';
  target: string | null;        // đường dẫn file (tính từ worktree) hoặc lệnh, đã cắt gọn
  count?: number;               // số lần gộp vào sự kiện này, khi lớn hơn 1
  outcome?: 'pass' | 'fail' | 'unknown';  // chỉ có ở test, khi đã có kết quả
}
```

- **Không ghi nội dung file, prompt hay output.** Chỉ ghi đường dẫn và lệnh (cắt còn tối đa 200 ký tự).
- **[CLAUDE]** Lọc bớt trước khi ghi:
  - mỗi worker ghi tối đa một sự kiện mỗi 2 giây; phần đang giữ lại được ghi khi hết 2 giây, không đợi lần gọi sau;
  - nhiều lần đọc liên tiếp gộp thành một sự kiện (`target` là file cuối, `summary` ghi "đọc 7 file");
  - sự kiện `test` và lần đổi `kind` luôn được ghi ngay. Mỗi lần worker chạy test có hai sự kiện: lúc bắt đầu (chưa có `outcome`) và lúc có kết quả.
- **[CLAUDE]** Không có sự kiện "đang nghĩ". Ghi nó thì số sự kiện tăng gấp đôi mà không biết thêm gì; màn theo dõi tự suy ra từ khoảng lặng (mục 6.4).

### 7.3 Thêm trường `detail` không bắt buộc cho sự kiện cũ

Thêm `detail?: object` vào `CapoEvent`. Sự kiện cũ không có trường này vẫn đọc được.

| Sự kiện | `detail` thêm |
|---------|---------------|
| `run_started` | `planPath`, `reviewModel`, `taskCount`, `blockedTasks: number[]` (các task vẫn đang bị chặn lúc bắt đầu; `capo` không ghi sự kiện khi người dùng cho chạy lại một task) |
| `task_started` | `dependsOn` |
| mới: `worker_started` | `attempt` (1, 2…), `timeoutMs`. Ghi mỗi lần chạy worker, kể cả lần làm lại sau review không đạt |
| `review_failed` | `notes: string[]` (tiêu đề ngắn của từng ghi chú). Xem mục 7.4 |
| `task_blocked` | `reason`: đúng giá trị `BlockKind` mà `capo` đang dùng, thêm `source: 'worker' \| 'review' \| 'program'` để phân biệt worker quá giờ với review quá giờ; `request?`: điều worker xin, chỉ có với `needs_permission` và `needs_library` |
| `worker_finished` | `outcome`: đúng giá trị mà `runWorker` trả về (`changed`, `no_changes`, `blocked`, `timeout`, `error`, `outside_write`) |
| mới: `tests_started` | `stage: 'worker' \| 'merge'`. Cần có để biết worker đã dừng và đang chờ test; thiếu nó thì đối thủ áp sát vẫn đứng đó trong lúc test chạy |
| mới: `tests_finished` | `passed: boolean`, `timedOut: boolean`, `command`, `stage` như trên. `capo` tự chạy `testCommand` ở hai chỗ: trong `runWorker` ngay sau worker, và trong `mergeAndTest` khi gộp thử. Việc gộp nốt task còn dở khi chạy lại cũng đi qua `mergeAndTest` nên là `merge` |
| `config_restored` | `files: string[]` |

Thứ tự trong nhật ký: `tests_started` và `tests_finished` của `stage: 'worker'` đứng **trước** `worker_finished`, vì hiện nay `worker_finished` được ghi sau khi `runWorker` chạy xong cả test. Giữ nguyên thứ tự này.

Người dựng đối chiếu bảng này với `src/orchestrator.ts`, nơi các lệnh `emit(...)` được gọi. Thông tin nào `capo` chưa có sẵn ở chỗ gọi thì để trống, không bịa.

### 7.4 Review trả về danh sách ghi chú

**[CLAUDE]** Hiện nay review trả về một chuỗi `notes`. Mở rộng định dạng trả lời của review thành:

```json
{"verdict":"pass"|"fail","notes":"<như cũ>","items":["<tiêu đề ngắn của từng điều cần sửa>"],"planChange":null}
```

- `notes` giữ nguyên ý nghĩa và vẫn là thứ gửi cho worker khi làm lại, nên hành vi review/làm lại không đổi.
- `items` không bắt buộc. Thiếu hoặc sai định dạng thì coi như không có danh sách, không đánh rớt review vì lý do này.
- `review_failed.detail.notes` lấy từ `items`. Không có thì để trống, và màn theo dõi hiện một hậu vệ (mục 6.4). Không tách chuỗi `notes` bằng cách đoán.
- **[CLAUDE]** Công cụ review thoát lỗi (ví dụ hết phiên đăng nhập) thì task bị chặn với `tool_unavailable` và lý do thật, không tính là "review không đạt", để worker không phải làm lại vô ích.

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
- **Lệnh `capo log <plan.md> [--all]`:** in nhật ký của plan bằng lời thường ngay trong terminal, theo bảng phân loại ở mục 6.6. Mặc định chỉ in mức "Quan trọng"; `--all` in tất cả. Phần chuyển sự kiện thành câu là một module riêng, không biết gì về theme, và màn theo dõi dùng lại đúng module đó.
- **[CLAUDE]** Mã đặt ở:
  - `src/view/`: máy chủ, phần đọc nhật ký và transcript, tầng trạng thái. Không có thư viện chạy.
  - `web/view/`: trang web (TypeScript + Three.js), đóng gói vào `dist/view/` lúc build. Mỗi theme một thư mục: `web/view/themes/football/`.
- Bundler được chọn trong lúc lập plan. Ứng viên là esbuild, cài làm devDependency.
- `prototypes/` là bản thử, không commit. Mã thật viết lại có test, chỉ lấy bản xem trước làm mẫu.

## 10. Để lại cho người dựng

- Câu chữ cụ thể của từng loại sự kiện trong nhật ký (mục 6.6 cho màu và mức).
- Cấu trúc chính xác của từng loại dòng trong transcript, và các quy tắc suy ra chặng cho trường hợp lạc quy trình. Ví dụ: phiên viết plan mà không gọi skill nào.
- Cách đặt nhiều cầu thủ trên sân để không chồng lên nhau, và nhịp của từng động tác.
- Kích thước, khoảng cách và cỡ chữ của bảng bên cạnh, thanh thời gian và nhãn.
- Cách đóng gói và phục vụ file tĩnh trong `dist/`.
- Chiến lược test cho phần 3D. Tối thiểu là chạy thử bằng trình duyệt và chụp màn hình; tầng trạng thái thì test bằng vitest.
- Cập nhật `README.md` (lệnh `capo view`, `capo log`) và mục lục trong `CLAUDE.md`.

## 11. Thứ tự làm

**[NGƯỜI DÙNG]** đồng ý tách như sau (2027-01-01):

1. **Plan 1: thêm sự kiện cho `capo`** (mục 7). Không có phần 3D.
2. **Một plan nhỏ chạy thật bằng `capo`, ngay trong repo này:** thêm lệnh `capo log` (mục 9), khoảng 3 task, giao cho cả `claude` lẫn `agy`. Vừa là lần dùng thật đầu tiên của `capo`, vừa sinh ra nhật ký thật. Viết plan này sau khi plan 1 xong.
3. **Plan 2: dựng màn theo dõi** (mục 6, 8, 9) trên nhật ký thật đó. **[CLAUDE]** Một bản chép của nhật ký được đưa vào `tests/fixtures/` để test tầng trạng thái.

## 12. Các đợt sau (đã ghi nhận, không làm ở giai đoạn 1)

- Theme thứ hai. **[CLAUDE]** Nếu người dùng vẫn thích không khí làng ninja, làm một làng ninja tự nghĩ ra, không dùng tên hay nhân vật của Naruto.
- Cho người dùng tự viết và nạp theme từ thư mục riêng.
- Tab agent team (giai đoạn 2): hiện cả công cụ/model của `capo` và subagent trong phiên chat, từ dữ liệu giai đoạn 1 đã lưu.
- Bộ nhân vật từ bên ngoài, sau khi kiểm tra giấy phép.
