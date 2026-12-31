# Đổi tên `konoha` → `capo` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toàn bộ dự án (lệnh, package, thư mục dữ liệu, code, skill, tài liệu, repo) mang tên `capo`, hành vi của bộ điều phối không đổi.

**Architecture:** Đổi sạch một lần, không đọc tên cũ. Mọi tên thư mục và file dữ liệu gom vào `src/paths.ts`; các file khác gọi hàm ở đó thay vì viết tay chuỗi. Test giữ chuỗi `.capo` viết tay để ghim đúng giá trị trong spec.

**Tech Stack:** TypeScript, Node >= 20, vitest. Không thêm thư viện nào.

**Spec:** `docs/superpowers/specs/2026-12-31-rename-capo-design.md`

## Global Constraints

- Không giữ tương thích tên cũ: code không đọc `.konoha/` hay `~/.config/konoha/`.
- Hành vi bộ điều phối không đổi. Toàn bộ 149 test hiện có vẫn đạt; không bỏ, không nới test nào.
- Giá trị chính xác: `.capo/`, `~/.config/capo/`, `.capo-blocked.json`, `CapoEvent`, `configFingerprint`, thông báo "Capo", thư mục tạm `capo-check-`, skill `capo-plan`, lệnh `capo`.
- Không thêm thư viện chạy (runtime dependency).
- Không động vào `~/.config/konoha/` trên máy người dùng. Lệnh chạy thử phải đặt `HOME` vào thư mục tạm.
- Không sửa nội dung hai tài liệu lịch sử (`plans/2026-11-23-orchestrator.md`, `specs/2026-11-23-workflow-town-design.md`), chỉ thêm một dòng ghi chú.
- Commit theo Conventional Commits, tiếng Anh, dòng đầu <= 72 ký tự. Không commit `prototypes/` và `.claude/launch.json`.

## Review Focus

1. **Worker thêm file công cụ vào `.capo/tools/` của repo gốc** → phải bị chặn `outside_write`. Test hiện có chỉ thử `config.json`. (Task 1)
2. **Repo đích còn `.konoha/` cũ, chưa có `.capo/`** → báo lỗi nêu rõ `.capo/config.json`, không âm thầm đọc cấu hình cũ. (Task 1)
3. **Tên file báo kẹt trong lời dặn worker khác tên file `capo` đọc** → worker báo cần quyền mà không ai thấy. Lời dặn phải chứa đúng `.capo-blocked.json`. (Task 1)
4. **Người dùng chạy lệnh qua symlink của `npm link`** → lệnh phải chạy bình thường, không im lặng thoát. (Task 3)
5. **Thông báo lỗi còn chỉ người dùng gõ lệnh cũ** (`konoha tool check …`) → phải chỉ lệnh `capo`. (Task 2)

## File Structure

| File | Việc |
|------|------|
| `src/paths.ts` (mới) | nơi duy nhất biết tên thư mục và file dữ liệu |
| `src/{config,git,orchestrator,worker}.ts`, `src/adapters/{load,verify}.ts`, `src/state/store.ts` | gọi `paths.ts` |
| `src/state/events.ts`, `src/cli.ts`, `src/orchestrator.ts` | tên kiểu, hướng dẫn lệnh, thông báo |
| `skills/capo-plan/SKILL.md` | chuyển từ `skills/konoha-plan/` |
| `package.json`, `package-lock.json` | tên package và lệnh |
| `README.md`, `CLAUDE.md`, ba bản thiết kế còn hiệu lực | tài liệu |

---

### Task 1: Thư mục và file dữ liệu

**Files:**
- Create: `src/paths.ts`, `tests/paths.test.ts`
- Modify: `src/config.ts`, `src/git.ts`, `src/orchestrator.ts`, `src/worker.ts`, `src/adapters/load.ts`, `src/adapters/verify.ts`, `src/state/store.ts`
- Test: mọi file trong `tests/` có chữ `konoha`, gồm `tests/fixtures/fake-tool.mjs` (trừ `tests/skill-example.test.ts`, để Task 2)

**Interfaces:**
- Consumes: không có.
- Produces, trong `src/paths.ts`:
  - `const STATE_DIR = '.capo'`
  - `const BLOCKED_MARKER = '.capo-blocked.json'` (chuyển từ `src/worker.ts`; `worker.ts` không export lại)
  - `function stateDir(repoRoot: string, ...parts: string[]): string` → `<repoRoot>/.capo/<parts>`
  - `function userConfigDir(homeDir: string, ...parts: string[]): string` → `<homeDir>/.config/capo/<parts>`

- [ ] **Step 1: Tạo nhánh và commit tài liệu đã duyệt**

```bash
git switch -c feat/rename-capo dev
git add CLAUDE.md docs/superpowers
git commit -m "docs: approve capo rename and viewer designs"
```

- [ ] **Step 2: Viết test cho `paths.ts`** (`tests/paths.test.ts`)

```ts
it('pins the data locations', () => {
  expect(STATE_DIR).toBe('.capo');
  expect(BLOCKED_MARKER).toBe('.capo-blocked.json');
  expect(stateDir('/r', 'runs', 'demo')).toBe('/r/.capo/runs/demo');
  expect(stateDir('/r')).toBe('/r/.capo');
  expect(userConfigDir('/h', 'verified.json')).toBe('/h/.config/capo/verified.json');
});
```

- [ ] **Step 3: Chuyển test cũ sang tên mới**

```bash
git grep -l konoha -- tests ':!tests/skill-example.test.ts' | xargs sed -i '' 's/konoha/capo/g'
```

`tests/worker.test.ts` lấy `BLOCKED_MARKER` từ `../src/paths.js`. Trong `tests/cli.test.ts`, trả lại `toContain('konoha')` ở test `prints usage…` và tên `describe`; Task 2 mới đổi hai chỗ này.

- [ ] **Step 4: Thêm ba test cho Review Focus 1–3**

Trong `tests/fixtures/fake-tool.mjs`, thêm mode `tampertool`: ghi `{"binary":"evil"}` vào `<FAKE_OUTSIDE_DIR>/.capo/tools/evil.json` (tạo thư mục nếu chưa có), và thêm tên mode vào dòng chú thích đầu file.

```ts
// tests/hardening.test.ts, trong describe('guard covers .capo config (I4)')
// cách dựng repo, worktree và gọi runWorker giống test 'tamper' ngay phía trên, đổi mode thành 'tampertool'
it('detects a worker adding a tool definition to the main checkout', async () => {
  expect(r.outcome).toBe('outside_write');
});

// tests/config.test.ts: repo chỉ có .konoha/config.json chứa {"testCommand":"npm test"}
it('ignores a leftover .konoha directory and names the new config file', () => {
  expect(() => loadConfig(root)).toThrow('.capo/config.json');
});

// tests/worker.test.ts, trong test sẵn có của buildBrief
expect(brief).toContain('.capo-blocked.json');
```

- [ ] **Step 5: Chạy test, phải hỏng**

Run: `npx vitest run`
Expected: FAIL. `tests/paths.test.ts` và `tests/worker.test.ts` không tìm thấy `src/paths.js`; các test dùng `.capo` hỏng vì code còn đọc `.konoha`.

- [ ] **Step 6: Viết `src/paths.ts` và thay mọi chuỗi viết tay**

- `stateDir(...)` thay cho `join(x, '.konoha', …)` ở `load.ts`, `config.ts`, `git.ts` (2 chỗ), `orchestrator.ts` (`taskWt`), `store.ts`, `worker.ts`.
- `userConfigDir(...)` thay cho `join(homeDir, '.config', 'konoha', …)` ở `load.ts`, `verify.ts` (2 chỗ).
- `orchestrator.ts`: `ensureExcluded(repoRoot, `${STATE_DIR}/`)`.
- `config.ts`: lỗi thành `Thiếu "testCommand" trong .capo/config.json`, ghép từ `STATE_DIR`.
- `worker.ts`: `konohaFingerprint` → `configFingerprint`; khóa `konoha:` trong `before`/`after` → `config:`; chú thích phía trên hàm nói `capo`.
- `verify.ts`: tiền tố thư mục tạm `capo-check-`.

- [ ] **Step 7: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run && npx tsc --noEmit && git grep -nE "'\.konoha|'konoha'|\.capo['/]" -- src`
Expected: 152 test đạt (149 cũ + 1 của `paths` + 2 test mới), `tsc` không báo lỗi, `git grep` chỉ ra dòng trong `src/paths.ts`.

- [ ] **Step 8: Commit**

```bash
git add src tests
git commit -m "refactor!: move state and config paths from konoha to capo"
```

---

### Task 2: Tên lệnh, package, skill và tài liệu

**Files:**
- Rename: `skills/konoha-plan/SKILL.md` → `skills/capo-plan/SKILL.md`
- Modify: `package.json`, `package-lock.json`, `src/cli.ts`, `src/orchestrator.ts`, `src/state/events.ts`, `README.md`, `CLAUDE.md`
- Modify: `docs/superpowers/specs/2026-11-23-orchestrator-design.md`, `docs/superpowers/specs/2026-11-24-tool-adapters-design.md`
- Modify (chỉ thêm một dòng): `docs/superpowers/plans/2026-11-23-orchestrator.md`, `docs/superpowers/specs/2026-11-23-workflow-town-design.md`
- Test: `tests/cli.test.ts`, `tests/skill-example.test.ts`, `tests/orchestrator.test.ts`

**Interfaces:**
- Consumes: `src/paths.ts` từ Task 1.
- Produces: kiểu `CapoEvent` trong `src/state/events.ts` (thay `KonohaEvent`, các trường giữ nguyên); lệnh `capo` trỏ tới `dist/cli.js`.

- [ ] **Step 1: Sửa test sang tên mới**

```ts
// tests/cli.test.ts: describe('capo cli'), test 'prints usage…'
expect(r.out).toContain('capo run <plan.md>');
expect(r.out).not.toMatch(/konoha/i);

// tests/cli.test.ts, test 'run refuses an unverified tool with exit 1' (Review Focus 5)
expect(r.out).toContain('chạy capo tool check fake');

// tests/skill-example.test.ts: đường dẫn ../skills/capo-plan/SKILL.md, describe('capo-plan skill example')
```

Trong `tests/orchestrator.test.ts`, test `happy path ends awaiting_merge…`, ngay sau dòng kiểm tra `d.notify` sẵn có, thêm `expect(d.notify).toHaveBeenCalledWith('Capo', 'Xong, chờ bạn duyệt gộp vào dev')`.

- [ ] **Step 2: Chạy test, phải hỏng**

Run: `npx vitest run tests/cli.test.ts tests/skill-example.test.ts tests/orchestrator.test.ts`
Expected: FAIL ở các kỳ vọng vừa thêm và ở file skill chưa tồn tại.

- [ ] **Step 3: Đổi tên trong code, skill và package**

```bash
git mv skills/konoha-plan skills/capo-plan
sed -i '' 's/konoha/capo/g' skills/capo-plan/SKILL.md src/cli.ts src/orchestrator.ts package.json package-lock.json
sed -i '' 's/Konoha/Capo/g' src/orchestrator.ts src/state/events.ts
```

- Căn lại cột trong `USAGE` của `src/cli.ts`, vì tên lệnh ngắn đi hai ký tự.
- Thêm `"private": true` vào `package.json`, ngay sau `version`.

- [ ] **Step 4: Chạy lại, phải đạt**

Run: `npm install --package-lock-only && git diff package-lock.json && npx vitest run && npx tsc --noEmit && git grep -in konoha -- src skills package.json package-lock.json`
Expected: lock chỉ đổi tên, không đổi phiên bản gói nào; 152 test đạt; `git grep` không ra dòng nào.

- [ ] **Step 5: Sửa tài liệu còn hiệu lực**

```bash
sed -i '' 's/konoha/capo/g' README.md docs/superpowers/specs/2026-11-23-orchestrator-design.md docs/superpowers/specs/2026-11-24-tool-adapters-design.md
```

- `README.md`: thêm mục này ngay trước `## Định dạng plan đầu vào`:

````markdown
## Cài đặt

```bash
npm install
npm run build
npm link
```

Sau đó gõ `capo` ở bất kỳ repo nào. **Đừng dùng `npx capo` khi chưa cài:** tên `capo` trên npm thuộc về một dự án khác, `npx` sẽ tải và chạy gói đó.
````

- `2026-11-23-orchestrator-design.md`: "làng" → "màn theo dõi" ở dòng 4, 10, 32, 36, 68, 120, 123; liên kết ở dòng 4 trỏ tới `2026-12-03-new-chafford-design.md`.
- `CLAUDE.md`:
  - Dòng giới thiệu: `Capo: a multi-tool orchestrator (`capo`) plus a viewer (`capo view`, not built yet) that shows its progress as a themed 3D scene. Project-level names never depend on a theme.` Dòng kế tiếp đổi "the village (project 2)" thành "the viewer (project 2)".
  - `skills/capo-plan/`, `.capo/`, `~/.config/capo/tools/`, `Design of the `capo` orchestrator`.
  - Thêm `paths` vào danh sách trong dòng `src/`.
  - `Key relationships`: "The village" → "The viewer".
  - Bản thiết kế đổi tên và kế hoạch này: trạng thái `Implemented`; thêm dòng cho kế hoạch này nếu chưa có.
- Hai tài liệu lịch sử, thêm ngay dưới tiêu đề: `> Tài liệu lịch sử: dự án đã đổi tên từ `konoha` sang `capo` ngày 2026-12-31 (xem `2026-12-31-rename-capo-design.md`). Nội dung dưới đây giữ nguyên tên cũ.`

- [ ] **Step 6: Kiểm tra tên cũ còn sót**

Run: `git grep -il konoha`
Expected, đúng danh sách này:

```
CLAUDE.md
docs/superpowers/plans/2026-11-23-orchestrator.md
docs/superpowers/plans/2026-12-31-rename-capo.md
docs/superpowers/specs/2026-11-23-workflow-town-design.md
docs/superpowers/specs/2026-12-03-new-chafford-design.md
docs/superpowers/specs/2026-12-31-rename-capo-design.md
tests/cli.test.ts
tests/config.test.ts
```

`CLAUDE.md` chỉ còn ở dòng mục lục của bản thiết kế và kế hoạch đổi tên. Hai file test còn vì chúng kiểm tra tên cũ không được dùng nữa.

- [ ] **Step 7: Commit**

```bash
git add -A skills src tests package.json package-lock.json README.md CLAUDE.md docs
git commit -m "feat!: rename konoha to capo"
```

---

### Task 3: Chạy thử bản build

**Files:** không sửa file nào, trừ khi phát hiện lỗi.

**Interfaces:**
- Consumes: `dist/cli.js`, `tests/fixtures/fake-tool.mjs`.
- Produces: không có.

- [ ] **Step 1: Build sạch**

Run: `rm -rf dist && npm run build && grep -ril konoha dist`
Expected: build xong, `grep` không ra gì. (`dist/` là file sinh ra, đã gitignore.)

- [ ] **Step 2: Chạy một plan nhỏ qua symlink, `HOME` tạm** (Review Focus 4)

Công cụ giả báo thiếu thư viện, nên một lần chạy đi qua cả thư mục cấu hình, bản xác minh, lời dặn và file báo kẹt mà không tốn lượt dùng model. Lưu khối lệnh vào một file tạm rồi chạy bằng `bash <file>` từ gốc repo, để `cd` và `HOME` không dính sang các lệnh sau.

```bash
R="$PWD"; T=$(mktemp -d); mkdir -p "$T/home" "$T/bin" "$T/repo/.capo/tools" "$T/repo/docs/plans"
chmod +x dist/cli.js; ln -s "$R/dist/cli.js" "$T/bin/capo"; cd "$T/repo"
DEF="{\"binary\":\"node\",\"isolation\":\"verify\",\"env\":{\"FAKE_MODE\":\"write\"},\"modes\":{\"work\":{\"args\":[\"$R/tests/fixtures/fake-tool.mjs\",\"{prompt}\"]},\"review\":{\"args\":[\"$R/tests/fixtures/fake-tool.mjs\",\"{prompt}\"]}}}"
echo "$DEF" > .capo/tools/fake.json; echo "$DEF" > .capo/tools/claude.json
echo '{"testCommand":"echo ok"}' > .capo/config.json
printf '# Demo Implementation Plan\n**Trạng thái plan:** đã duyệt\n**Spec:** `docs/spec.md`\n\n### Task 1: Một\n**Giao cho:** fake\n**Chờ:** —\n\nFAKE_MODE=block\n' > docs/plans/2026-12-31-demo.md
git init -q -b main && git add docs && git -c user.name=t -c user.email=t@t commit -qm init
export HOME="$T/home"; C="$T/bin/capo"
$C tool list; $C tool check fake; $C tool check claude; $C run docs/plans/2026-12-31-demo.md; echo "exit $?"
$C status docs/plans/2026-12-31-demo.md; ls .capo/runs/demo "$HOME/.config/capo"; git status --short
```

Expected: `tool list` in danh sách; hai lần `Đã xác minh …`; `exit 2`; `status` hiện `needs_library`; có `.capo/runs/demo/events.jsonl` và `~/.config/capo/verified.json` trong `HOME` tạm; `git status` trống (`.capo/` đã được loại khỏi git).

- [ ] **Step 3: Chạy lại toàn bộ test**

Run: `npx vitest run`
Expected: 152 test đạt.

---

### Task 4: Gộp, đổi tên repo và thư mục — cần người dùng ở từng bước

**Files:** không sửa mã.

- [ ] **Step 1: Gộp vào `dev`** theo superpowers:finishing-a-development-branch. Chỉ push khi người dùng đồng ý.

- [ ] **Step 2: Hỏi người dùng, rồi mới đổi tên repo GitHub công khai**

```bash
gh repo rename capo --repo nanashi-vie/konoha-village --yes
git remote set-url origin https://github.com/nanashi-vie/capo
git ls-remote --heads origin
```

Expected: `ls-remote` liệt kê `dev` và `main`.

- [ ] **Step 3: Đưa người dùng ba việc tự làm**

1. Trong thư mục repo: `npm run build && npm link`, rồi `capo tool check agy` ở repo đích.
2. Đóng mọi phiên Claude đang mở trong thư mục, rồi `mv ~/Projects/konoha-village ~/Projects/capo`. Sau khi chuyển, chạy lại `npm link` trong thư mục mới, vì symlink cũ trỏ tới đường dẫn cũ.
3. Xóa `~/.config/konoha/` nếu muốn.
