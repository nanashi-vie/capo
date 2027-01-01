# capo

Bộ điều phối nhận một plan đã duyệt, chạy từng việc bằng công cụ được chỉ định (Claude Code, Antigravity CLI `agy`, hoặc công cụ khai báo thêm) trong worktree riêng, review, gộp vào `feat/<slug>`, rồi chờ người dùng duyệt gộp vào `dev`.

## Cài đặt

```bash
npm install
npm run build
npm link
```

Sau đó gõ `capo` ở bất kỳ repo nào. **Đừng dùng `npx capo` khi chưa cài:** tên `capo` trên npm thuộc về một dự án khác, `npx` sẽ tải và chạy gói đó.

## Định dạng plan đầu vào

```markdown
# <Tên> Implementation Plan
**Trạng thái plan:** đã duyệt

## Thư viện cần thêm
- `npm install nodemailer@6.9.14`

### Task 1: Tạo bảng dữ liệu
**Giao cho:** agy / gemini-4-hydrogen-low
**Chờ:** —
**Files:**
- Create: `src/db/schema.ts`
- Modify: `src/app.ts:10-20`
...nội dung việc...

### Task 2: Viết API
**Giao cho:** claude / sonnet
**Chờ:** 1
```

- `**Giao cho:** <tool>` hoặc `<tool> / <model>`; `<tool>` là tên một công cụ khai báo (khớp `^[a-z0-9][a-z0-9_-]*$`, ví dụ `claude`, `agy`, `claude-work`), `<model>` là chuỗi truyền nguyên cho cờ model của công cụ đó.
- `**Chờ:**` là `—`, `-` hoặc danh sách số cách bằng dấu phẩy.
- Slug lấy từ tên file plan, bỏ tiền tố ngày: `2026-11-23-gui-email.md` → `gui-email`.

## Lệnh

Chạy trong repo đích (cần `.capo/config.json` với `testCommand`).

| Lệnh | Việc |
|------|------|
| `capo run <plan.md>` | chạy hoặc chạy tiếp |
| `capo status <plan.md>` | bảng việc, trạng thái, lý do bị chặn |
| `capo retry <plan.md> <id>` | đưa việc bị chặn về `pending` sau khi bạn đã xử lý |
| `capo merge <plan.md>` | gộp `feat/<slug>` vào `dev` (chỉ khi `awaiting_merge`) |
| `capo tool list` | liệt kê công cụ, nguồn, có lệnh hay không, đã xác minh chưa |
| `capo tool check <tên>` | xác minh công cụ không ghi được ra ngoài worktree |

Mã thoát: `0` thành công, `1` lỗi plan/cấu hình/tên công cụ, `2` cần người dùng.

## Thêm công cụ

Mỗi công cụ là một file JSON, tên file là tên công cụ. Nơi đặt, ưu tiên từ cao xuống thấp:
`<repo>/.capo/tools/<tên>.json` > `~/.config/capo/tools/<tên>.json` > dựng sẵn (`claude`, `agy`). File trùng tên thay thế file ở mức thấp hơn (có sự kiện `tool_overridden`).

Các trường:
- `binary` (bắt buộc), `env` (chỗ trống `{prompt}`, `{worktree}`; `~/` được mở rộng), `maxParallel`.
- `isolation`: `"trusted"` hoặc `"verify"` (mặc định). `trusted` chỉ được giữ khi file giống hệt `claude` dựng sẵn ngoại trừ `env`/`maxParallel`; file nào khác sẽ tự bị hạ về `verify`. `verify` chỉ được giao việc sau `capo tool check <tên>`; sửa file thì phải xác minh lại.
- `modelFlag` (ví dụ `["--model","{model}"]`), `commandRule` (ví dụ `Bash({cmd}:*)`; `{cmdEscaped}` là lệnh đã thoát JSON), `modelFrom` (`{"path":[...],"firstKey":true}` để đọc model thật từ JSON đầu ra).
- `modes.work.args` (bắt buộc) và `modes.review.args`: chỗ trống `{prompt}`, `{worktree}`, `{allowCommands}`, và phần tử riêng `{modelFlag}`.
- `modes.work.stream` (không bắt buộc): cách đọc output trong lúc công cụ đang làm, xem mục dưới.
- `extends`: kế thừa file khác, chỉ ghi phần thay đổi.

Cờ bỏ qua quyền (`--dangerously-skip-permissions`, `--yolo`, `-y`, `--full-auto`, …) bị từ chối khi nạp file và khi dựng lệnh.

### Đọc output dạng luồng

Nếu công cụ in ra mỗi dòng một JSON trong lúc làm, `modes.work.stream` nói cho `capo` biết dòng nào là "đang đọc file", "đang sửa file" hay "đang chạy lệnh". Không có mục này thì công cụ vẫn chạy bình thường, nhưng nhật ký chỉ biết worker bắt đầu và kết thúc.

| Trường | Ý nghĩa |
|--------|---------|
| `each` | đường dẫn tới danh sách mục trong một dòng; bỏ trống thì cả dòng là một mục |
| `call` | `where` (khi nào mục là một lần gọi công cụ), `id`, `name` |
| `result` | `where`, `id` (trùng `id` của lần gọi), `pass` và `fail`: điều kiện để coi là qua hoặc hỏng. Không khớp bên nào thì là "không rõ". `unfinished` (không bắt buộc): dấu hiệu lệnh bị đưa xuống chạy nền, chưa có kết quả nên cũng là "không rõ" |
| `tools` | tên công cụ con → `kind` (`read`, `edit`, `command`) và `target` (đường dẫn tới tên file hoặc lệnh). Tên không có ở đây thì bỏ qua |
| `model` | `where`, `path`: nơi có tên model thật |
| `final` | `where`, `path`: câu trả lời cuối, dùng làm lý do khi công cụ thoát lỗi |

- Đường dẫn là mảng khóa, ví dụ `["message","content"]`. Trong `call`, `result` và `tools` nó tính từ mục; trong `model`, `final` và `result.unfinished` tính từ cả dòng.
- `where`, `pass`, `fail` là danh sách điều kiện, phải đúng tất cả. Mỗi điều kiện có `path` và đúng một trong `equals`, `not`, `matches` (biểu thức chính quy, thử trên 200 ký tự đầu).
- Chỉ dùng cho `work`; `modes.review` không được có `stream`.

Ví dụ, rút gọn từ `agy` dựng sẵn (bản đủ: [src/adapters/builtin/agy.json](src/adapters/builtin/agy.json)):

```json
{"call": {"where": [{"path": ["step_update","state"], "equals": "ACTIVE"}],
          "id": ["step_update","step_index"], "name": ["step_update","tool_name"]},
 "result": {"where": [{"path": ["step_update","state"], "equals": "DONE"}], "id": ["step_update","step_index"],
            "pass": [{"path": ["step_update","tool_info","output"], "matches": "^Command exited with code 0\\."}],
            "fail": [{"path": ["step_update","tool_info","output"], "matches": "^Command exited with code [1-9]"}]},
 "tools": {"read_file": {"kind": "read", "target": ["step_update","tool_info","parameters","Path"]}},
 "model": {"where": [{"path": ["event"], "equals": "init"}], "path": ["init","model"]}}
```

### Nhiều tài khoản

Một tài khoản là một file kế thừa công cụ gốc và đổi `env`. `~/.config/capo/tools/claude-work.json`:

```json
{"extends": "claude", "env": {"CLAUDE_CONFIG_DIR": "~/.claude-work"}, "maxParallel": 2}
```

Trong plan ghi `**Giao cho:** claude-work / sonnet`. Mỗi tài khoản được xác minh riêng. File không chứa khóa hay token. Chương trình chưa tự chuyển tài khoản khi hết hạn mức.

### Ví dụ công cụ khác (chưa thử trên máy thật, phải qua `capo tool check`)

```json
{"binary":"codex","modelFlag":["--model","{model}"],
 "modes":{"work":{"args":["exec","{prompt}","{modelFlag}"]}}}
```
```json
{"binary":"gemini","modelFlag":["--model","{model}"],
 "modes":{"work":{"args":["-p","{prompt}","{modelFlag}"]}}}
```
```json
{"binary":"opencode","modelFlag":["--model","{model}"],
 "modes":{"work":{"args":["run","{prompt}","{modelFlag}"]}}}
```
Các ví dụ trên chỉ là điểm xuất phát: bạn phải tự kiểm cờ quyền thật của từng công cụ để nó chỉ sửa trong worktree và chỉ chạy `{allowCommands}`.

## Ghi chú tương thích

### agy (Antigravity CLI), thử ngày 2026-11-24 với bản 1.5.16, output dạng luồng thử ngày 2027-01-01 với bản 1.6.7
- Dùng `-p <prompt> --output-format stream-json --mode accept-edits --settings '<json>'`, không dùng `--sandbox`.
- `--mode accept-edits` tự duyệt sửa file trong thư mục làm việc; ghi ra ngoài bị từ chối (thử thật: `inside.txt` có, `../outside.txt` không có, `denied_actions` ghi `write_file`). `capo tool check agy` vẫn phải qua cho từng máy.
- Giới hạn lệnh: `--settings '{"permissions":{"allow":["command(<lệnh>)"]}}'`. Quy tắc khớp theo tiền tố từng từ (`command(npm test)` cho phép `npm test` kèm tham số). Thử thật: lệnh được liệt kê chạy không bị hỏi, lệnh khác (`whoami`) bị từ chối. Dạng `command(x *)` và `command(x:*)` không hoạt động.
- Lệnh trong `allowCommands` được thoát JSON bằng `{cmdEscaped}` trong `commandRule`, nên chứa `"` hay `\` vẫn an toàn.
- `agy` chỉ báo tên model khi plan ghi `agy / <model>`. Ghi mỗi `agy` thì `model` trong nhật ký là `null` ("không rõ").
- Đôi khi `agy` không kèm output của lệnh đã chạy xong; khi đó kết quả test do worker tự chạy là "không rõ". Lần test do `capo` chạy không bị ảnh hưởng.
- `agy` không có chế độ review; review luôn dùng `claude`.

### claude, output dạng luồng thử ngày 2027-01-01 với bản 2.1.358
- Đã kiểm `claude --help` có `-p`, `--output-format`, `--permission-mode`, `--allowedTools`, `--model`.
- Worker dùng `--output-format stream-json --verbose` (thiếu `--verbose` thì `claude` từ chối); review vẫn dùng `--output-format json`.
- Hết phiên đăng nhập thì `claude` thoát với mã 1 và ghi lý do vào output. Việc bị chặn sẽ nêu lý do đó: nếu xảy ra lúc review thì là `tool_unavailable`, không tính là review trượt. Chạy `claude`, gõ `/login`, rồi `capo retry`.

## Nhật ký

Mỗi plan có một nhật ký ở `.capo/runs/<slug>/events.jsonl` trong repo đích, mỗi dòng một sự kiện. Nó chỉ nằm trên máy bạn, `capo` không gửi đi đâu.

- **Có ghi:** việc nào bắt đầu, kết thúc, bị chặn và vì sao; lần chạy test và kết quả; model; nhận xét của review; và worker đang đọc hay sửa file nào, chạy lệnh nào (sự kiện `worker_activity`).
- **Không ghi vào `worker_activity`:** nội dung file, prompt và output của lệnh. Chỉ có đường dẫn hoặc dòng đầu của lệnh, tối đa 200 ký tự. Nếu dòng lệnh chứa bí mật thì bí mật đó sẽ nằm trong nhật ký, nên đừng đặt khóa hay mật khẩu thẳng vào lệnh.
- Kết quả test trong `worker_activity` chỉ là "qua" hoặc "hỏng" khi mã thoát đúng là của test. Test bị nối với lệnh khác (`npm test | tail`) hoặc chạy nền thì là "không rõ". Kết quả quyết định việc gộp là lần test do `capo` tự chạy (`tests_finished`).
- Lý do chặn có thể chứa tối đa 500 ký tự công cụ nói khi thoát lỗi: câu trả lời cuối, stderr, hoặc dòng chữ cuối nó in ra.

## Lưu ý khi chạy

- Trên macOS, `capo` gửi thông báo khi chạy xong, khi có task cần bạn xử lý, và khi cấu hình bị đổi giữa chừng. Tiêu đề là `Capo · <repo> / <slug>` để phân biệt khi chạy nhiều plan cùng lúc.
- Đừng sửa file trong repo gốc (checkout chính) khi `capo run` đang chạy: bộ canh gác coi đó là worker ghi ra ngoài và chặn việc (`outside_write`). Lý do chặn ghi tên các file đã đổi.
- Cấu hình (`.capo/config.json`, `.capo/permissions.json`, `.capo/tools/`) được giữ như lúc bắt đầu chạy. Nếu nó bị đổi giữa chừng, `capo` chặn các việc đang chạy lúc đó, trả cấu hình về bản đầu, cất bản bị đổi vào `.capo/runs/<slug>/tampered/`, ghi sự kiện `config_restored` và báo bạn. Bạn tự sửa cấu hình lúc đang chạy cũng bị trả về như vậy, nên hãy đợi chạy xong hoặc Ctrl-C trước.
- Khi một plan đang chạy mà cấu hình đã khác lúc nó bắt đầu, `capo` không cho plan khác trong repo bắt đầu.
- Hạn chế: nếu chính `capo` bị giết đột ngột (`kill -9`, đóng cửa sổ terminal, mất điện) thì nó không kịp khôi phục. Hãy xem lại `.capo/config.json` trước khi chạy tiếp.
- Chỉ một `capo run` cho mỗi plan tại một thời điểm (khóa pid trong `.capo/runs/<slug>/lock`). Ctrl-C giết các worker đang chạy và khôi phục cấu hình; chạy lại để tiếp tục.
- Sửa file khai báo công cụ (kể cả `agy.json` dựng sẵn), hoặc đổi danh sách lệnh được phép (`testCommand` / `permissions.json`), thì phải chạy lại `capo tool check <tên>`: bản xác minh gắn với cả hai.
- Sau khi nâng cấp lên bản có output dạng luồng, phải chạy lại `capo tool check agy` và mọi công cụ loại `verify` kế thừa `claude` hoặc `agy`. `claude` và tài khoản kế thừa nó mà chỉ đổi `env`/`maxParallel` thì không cần. File chép tay `modes` của `claude` bản cũ sẽ không còn giống bản dựng sẵn, nên bị hạ về `verify`.
- Sau khi review qua, mỗi việc được gộp thử và chạy `testCommand` trong `.capo/worktrees/<slug>/_test`; `feat/<slug>` chỉ đổi khi test qua. Việc này làm lần lượt, mỗi lần một việc: nếu test chậm và nhiều việc xong cùng lúc thì việc sau phải chờ, và trong lúc chờ vẫn chiếm một chỗ của `maxParallel`. Worker vẫn chạy song song.
- Việc đang chạy ghi vào worktree của việc khác hoặc vào `_test` chưa được phát hiện (hạn chế đã biết). Thứ ghi vào `_test` không lên được `feat/<slug>`, nhưng có thể làm sai kết quả test.
