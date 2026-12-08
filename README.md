# Bình Tĩnh Nào, Cậu Bé! / Calm Down, Kid!

Game mobile hài hước kiểu "tưởng dễ mà không dễ". Màn hình dọc, mỗi màn 10–20 giây, thua là chơi lại ngay.
Hai ngôn ngữ: Tiếng Việt / English (đổi ở menu).

**Chơi ngay: https://loc16021998.github.io/GameZone/**

- Mỗi lần đẩy lên `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) chạy typecheck, toàn bộ test rồi build.
- Nếu đạt, bản build được đẩy lên nhánh `gh-pages`, và GitHub Pages (Settings → Pages: Deploy from a branch → `gh-pages` / root) tự đăng lại sau 1–2 phút.
- Không sửa tay nhánh `gh-pages`: mỗi lần đăng sẽ ghi đè nhánh này.

**Phiên bản hiện tại: 1.5.0** (64 màn; bản kế tiếp có 68 màn), xem [CHANGELOG.md](CHANGELOG.md). Số phiên bản lấy từ `package.json` và hiện ở cuối menu. Người chơi cũ thấy toast "Có gì mới" một lần sau mỗi bản cập nhật ([src/data/releaseNotes.ts](src/data/releaseNotes.ts)).
Khi phát hành bản mới:
1. Đổi `version` bằng `npm version X.Y.Z --no-git-tag-version` (cập nhật cả `package-lock.json`).
2. Thêm một mục mới ở đầu `CHANGELOG.md` và đầu `RELEASE_NOTES`.

`tests/whats-new.test.ts` báo lỗi nếu 4 chỗ này lệch phiên bản.

**Xem trước link (Facebook / Zalo / Messenger):**
- Thẻ Open Graph / Twitter nằm trong `index.html`; lúc build, [src/config/site.ts](src/config/site.ts) điền vào đó địa chỉ tuyệt đối và số màn (đếm từ `src/levels`).
- Địa chỉ công khai mặc định là `https://loc16021998.github.io/GameZone/`. Host ở chỗ khác thì build bằng `SITE_URL=https://địa-chỉ-của-bạn/ npm run build`.
- Ảnh xem trước: `public/og-image.png` (1200×630). Tạo lại từ `scripts/og-image.html`.
- `tests/share-meta.test.ts` kiểm thẻ meta, ảnh và link trong mọi tin nhắn chia sẻ.

Công nghệ: **Vite + TypeScript**, Canvas 2D kết hợp lớp DOM. Không dùng engine, không có file ảnh/âm thanh:
nhân vật được vẽ bằng code, âm thanh tổng hợp bằng WebAudio. Bản build khoảng 25 KB (gzip).

---

## Chạy thử

```bash
npm install
npm run dev          # mở server cho cả mạng LAN
```

### Trên điện thoại (cùng Wi-Fi với máy tính)
1. `npm run dev` sẽ in ra một dòng kiểu `Network: http://192.168.1.23:5173/`.
2. Mở đúng địa chỉ đó bằng trình duyệt trên điện thoại. Sửa code xong, điện thoại tự tải lại.
3. Nếu không vào được: cho phép Node.js qua Windows Firewall (Private network).

### Cài như app (PWA)
PWA cần HTTPS, nên cần deploy bản build:
```bash
npm run build        # tạo thư mục dist/
```
Kéo thả `dist/` lên **Netlify Drop** (app.netlify.com/drop), hoặc đẩy lên Vercel / GitHub Pages.
Mở link HTTPS trên điện thoại, chọn **"Thêm vào màn hình chính"** (Safari: nút Chia sẻ; Chrome: menu ⋮).
Game sẽ chạy toàn màn hình, khoá chiều dọc, và chơi được offline.

`npm run preview` dùng để chạy thử bản build ở máy (http://localhost:4173).

### Lối tắt khi phát triển
| URL | Tác dụng |
|---|---|
| `?level=3` | Vào thẳng màn 3 |
| `?perf` | Thanh đo hiệu năng (fps, độ trễ chạm, voice, số màn mount) |
| `?touch` | Soi cảm ứng (ngón, down/up/cancel, zoom) |
| `?fx=off` | Tắt hiệu ứng troll / near-miss |
| `?stats` | Mở bảng "Thống kê nội bộ" (hoặc chạm 5 lần vào tên game) |
| `?hook` | Chơi lại màn Chào Sân |
| `?daily` | Vào thẳng thử thách hôm nay |
| `?date=2026-11-08` | Giả lập ngày (thử thách ngày / chuỗi) |
| `?c=BT-12-7-4-XX` | Mở một lời thách đấu |
| `?locker` / `?hall` | Mở Tủ đồ / Phòng Trưng Bày |
| `?away=72` | Giả lập vắng 72 giờ (thẻ Chào mừng quay lại) |
| `?debug` | Bảng debug trên điện thoại (FPS, viewport, safe area, cú chạm, state) |
| `?share=sheet` / `?share=nocopy` | Giả lập trình duyệt không chia sẻ được ảnh / clipboard bị chặn |
| `?all` | Mở khoá tất cả các màn |

Xoá tiến độ: DevTools → Application → Local Storage → xoá key `binh-tinh-nao/progress/v2`.

---

## Cấu trúc thư mục

```
├─ index.html                 # #app (vùng an toàn, tránh tai thỏ) > #stage (canvas + 2 lớp DOM), lớp phủ "xoay dọc"
├─ vite.config.ts             # PWA: manifest, service worker, cache font
├─ scripts/gen-icons.mjs      # tự vẽ icon PNG (npm run icons)
└─ src/
   ├─ main.ts                 # khởi động + chặn cuộn/zoom/menu nhấn giữ trên mobile
   ├─ styles.css              # layout mobile-safe, HUD, màn hình, overlay
   ├─ core/
   │  ├─ GameStateMachine.ts  # FSM: menu | level_select | playing | fail_excuse | win
   │  ├─ Game.ts              # nối FSM với level, UI, hiệu ứng (vòng lặp chính)
   │  ├─ LevelTimer.ts        # đếm ngược của từng màn (chỉ chạy khi đang chơi, chậm theo slow-mo)
   │  ├─ Progress.ts          # localStorage: màn đã mở, kỷ lục, số lần thua, ngôn ngữ, âm thanh
   │  ├─ Renderer.ts          # canvas theo DPR, toạ độ ảo 360×(600–800), camera
   │  ├─ SoundFX.ts          # SoundFXEngine: mọi âm thanh tổng hợp bằng Web Audio (không file ngoài)
   │  ├─ Haptics.ts          # HapticEngine: rung nhẹ qua navigator.vibrate (tự bỏ qua nếu không hỗ trợ)
   │  ├─ Feedback.ts         # 1 cue = âm + rung; luật phản hồi khi thua
   │  ├─ Input.ts · Clock.ts · draw.ts
   ├─ systems/
   │  ├─ LevelManager.ts      # tạo/huỷ instance màn, dựng LevelContext, tự dọn DOM và listener
   │  ├─ ExcuseSystem.ts      # chọn câu bào chữa (gọi ExcuseSelector) + gợi ý tăng dần
   │  ├─ ExcuseSelector.ts    # ngữ cảnh thua → trộn thoại riêng của màn + kho chung, chống lặp
   │  ├─ Titles.ts            # 8 danh hiệu "Báo Thủ" (evaluateTitles, TitleStore)
   │  └─ Juice.ts             # rung, hạt, chữ bay, pháo giấy
   ├─ ui/
   │  ├─ TitleScreen.ts       # state menu
   │  ├─ LevelSelect.ts       # state level_select
   │  ├─ ExcuseOverlay.ts     # state fail_excuse: "LỜI BÀO CHỮA" + nút "Thử lại ngay"
   │  ├─ WinOverlay.ts        # state win
   │  ├─ Transition.ts       # ScreenTransition: lớp hiển thị chuyển cảnh (transform/opacity, Web Animations)
   │  ├─ TouchDebug.ts       # ?touch: soi cảm ứng trên máy thật
   │  └─ Hud.ts · boyFace.ts · dom.ts
   ├─ characters/             # Boy.ts (9 biểu cảm), Adult.ts
   ├─ i18n/                   # chuỗi giao diện chung VI/EN
   ├─ data/excuses.ts         # thoại riêng từng màn, song ngữ, có gắn tag
   ├─ data/excuseBank.ts      # kho chung 50 câu bào chữa theo ngữ cảnh thua
   └─ levels/
      ├─ types.ts             # HỢP ĐỒNG: LevelDef, LevelContext, LevelInstance, FailReason
      ├─ LevelRegistry.ts     # tự tìm + kiểm tra hợp lệ mọi màn
      ├─ 01-shy-button/ … 10-final-sign/   # 10 màn chính (xem bảng bên dưới)
      ├─ 11-alarm-clock/      # bonus
      ├─ 12-dont-touch/       # bonus
      └─ 13-pour-water/ … 17-count-sheep/   # nghịch lý nhỏ (xem bảng Màn 13–17)
```

### State machine

```
menu ──▶ level_select ──▶ playing ──▶ fail_excuse ──(Thử lại ngay)──▶ playing
  └────────────────────────▶   │                └──▶ level_select / menu
                               └──▶ win ──(Màn tiếp)──▶ playing
```
- Chuyển trạng thái không hợp lệ bị từ chối và ghi log (`[FSM] refused ...`).
- Trong `playing` có 3 pha nhỏ: `intro` (1.1s, khi chơi lại chỉ 0.3s) → `live` → `ending`.
  Pha ending kéo dài 0.55s, hoặc 1.3s tua chậm + zoom nếu thua với `closeness ≥ 0.85`.
- **Restart dưới 0.5 giây:** "Thử lại ngay" huỷ rồi dựng lại màn đồng bộ, sau đó intro 0.3s.
  Đo thực tế được **~290 ms** từ lúc chạm đến lúc chơi được. Ở chế độ `npm run dev`, console in ra `[restart] tap → playable in N ms`.

Nguyên tắc thiết kế: **nút "Thử lại ngay" không bao giờ trêu người chơi.** Ức chế chỉ nằm trong màn,
và mọi trò lừa đều có manh mối nằm sẵn trong màn.

---

## Thêm một màn mới vào LevelRegistry

**Bước 1.** Tạo `src/levels/06-ten-man/index.ts`. Tên thư mục chính là `id`: định dạng `NN-ten-man`, và thứ tự màn = thứ tự tên.

**Bước 2.** Export default một `defineLevel(...)`:

```ts
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings { boom: string }   // chuỗi riêng của màn (có type-check)

export default defineLevel<S>({
  id: '06-ten-man',
  mechanic: 'troll-ui',          // 'troll-ui' | 'timing' | 'physics' | 'environment' | 'patience'
  timeLimit: 15,                 // giây
  // surviveToWin: true,         // nếu hết giờ = thắng
  strings: {
    vi: { title: 'Tên Màn', instruction: 'Làm gì đó', hints: ['gợi ý 1', 'gợi ý 2', 'gợi ý 3'], boom: 'Bùm!' },
    en: { title: 'Level Name', instruction: 'Do something', hints: ['hint 1', 'hint 2', 'hint 3'], boom: 'Boom!' },
  },
  create(ctx) {
    // ctx: W, H, input, audio, fx, s (chuỗi đã dịch), failCount, time, over,
    //      addDom(el), on('down'|'move'|'up', fn), win(focus?), lose({ tag, closeness, focus })
    ctx.on('down', (p) => ctx.lose({ tag: 'trick.boom', closeness: 0.3, focus: p }));
    return {
      update(dt) { /* logic; dt đã nhân hệ số tua chậm */ },
      render(g) { /* vẽ lên canvas, toạ độ ảo 360 × ctx.H */ },
      // timeoutReason() { return { tag: 'time.out', closeness: 0.5 }; },
      // dispose() { /* nếu tự tạo timer/listener ngoài ctx */ },
    };
  },
});
```

**Bước 3.** Không có bước 3. `LevelRegistry` tự phát hiện mọi `levels/*/index.ts` (qua `import.meta.glob`)
và **kiểm tra hợp lệ ngay khi khởi động**: id đúng định dạng và không trùng, `timeLimit > 0`, có `mechanic`,
có `create()`, đủ `title/instruction/hints` cho cả `vi` và `en`. Màn sai sẽ báo lỗi rõ ràng ngay từ đầu,
thay vì vỡ giữa lúc chơi.

Muốn đăng ký thủ công (ví dụ màn sinh động, hoặc test): `levelRegistry.register(myLevelDef)`.

**Mẹo:**
- `closeness` (0..1) cho biết người chơi đã gần thắng tới đâu. Từ 0.85 trở lên sẽ kích hoạt tua chậm "SUÝT!!!".
- `tag` dùng để chọn câu bào chữa. Thêm câu vào `src/data/excuses.ts`; tag khớp theo tiền tố (`trick` khớp `trick.boom`).
- DOM thêm qua `ctx.addDom()` và listener qua `ctx.on()` được dọn tự động khi restart.
  Listener chỉ chạy ở pha `live`, không chạy lúc intro hay khi đang hiện overlay.
- `ctx.failCount` dùng để "nhân nhượng" dần (màn 3 giảm độ nhạy vật lý, màn 4 hiện manh mối sớm hơn).

---

## Phase 2: hiệu ứng cảm xúc

Ba hệ thống tách rời. Tất cả công tắc nằm ở **[src/config/effects.ts](src/config/effects.ts)**.

### 1. Giao diện phản chủ: [TrollUILayer](src/systems/TrollUILayer.ts)
Phần tử nào muốn "phản chủ" chỉ cần khai báo bằng thuộc tính:
```html
<button data-troll="dodge sass wobble" data-troll-key="exit" data-troll-face="😏">✕</button>
```
| Hành vi | Tác dụng |
|---|---|
| `dodge` | Né tối đa 10px khi ngón tay hoặc chuột lại gần |
| `wobble` | Run nhẹ khi sắp hết giờ (dưới 25%) |
| `sass` | Hiện bong bóng chê bai (lời thoại lấy từ `ui.troll[key]` trong i18n), có thể đổi chữ thành mặt 😏 |

**Cam kết không làm kẹt thao tác:**
- Mỗi phần tử có vùng chạm phụ 14px (`::before`), lớn hơn mức né tối đa 10px. Vì vậy chạm vào **vị trí ban đầu** luôn trúng. Điều này đã được kiểm chứng bằng test tự động.
- Phần tử không bao giờ di chuyển khi đang bị nhấn.
- Bong bóng có `pointer-events: none`. Hệ thống không bao giờ disable hay ẩn nút.
- Nút **"Thử lại ngay" chỉ được nói, không bao giờ di chuyển.**

Đang dùng ở: nút ✕ trên HUD, tiêu đề + thanh thời gian, nút "Thử lại ngay" (chỉ sass), link "Chọn màn" trên overlay.

### 2. Khoảnh khắc suýt thắng: [NearMissDirector](src/systems/NearMissDirector.ts)
```
thua với closeness ≥ threshold:
  dừng hình 0.09s → rung khung + rung camera + tua chậm 0.16x + zoom + "SUÝT!!!"
  → cậu bé hiện lên NGƠ NGÁC ("Ơ...?", mắt láo liên, dấu ? bay quanh) → overlay lời bào chữa
thắng khi còn < 15% thời gian (clutch):
  dừng hình → tua chậm ngắn + "PHÙ!!!" → overlay thắng
```
Timeline chạy theo thời gian thật, nên không bị chính hiệu ứng tua chậm làm chậm theo.

### 3. Sổ sưu tầm lời bào chữa: [ExcuseDex](src/systems/ExcuseDex.ts)
- Lưu riêng ở key `binh-tinh-nao/dex/v1`. Mỗi câu có id ổn định (hash nội dung), không phụ thuộc thứ tự trong mảng.
- **Độ lầy** 🤪 tính theo tier của câu: Hợp lý / Đổ thừa / Phi lý.
  **Độ ức chế** 😤 tính theo lần *tệ nhất* người chơi nghe câu đó, tức là lúc họ suýt thắng nhất (Nhẹ / Cay / Cay xè).
- Trình chọn câu ưu tiên câu chưa gặp (60%) để sổ đầy dần. Câu mới có badge "📖 MỚI!".
- Màn hình sổ (state `excuse_dex`, mở từ menu): % sưu tầm, nhóm theo tier, câu chưa mở hiện "? ? ?" kèm gợi ý "Gặp khi: ...".

### Bật/tắt theo màn
```ts
export default defineLevel({
  id: '03-pho-delivery',
  effects: {
    nearMiss: { shake: 11, zoom: 1.6 },       // chỉnh từng thông số
    trollUI: { dodge: false, intensity: 0.5 }, // hoặc trollUI: false để tắt hẳn
  },
  ...
});
```
| Màn | Thiết lập |
|---|---|
| 1 | HUD không né (nút START đã né rồi, tránh rối) |
| 2 | Ngưỡng "suýt" 0.8, đúng mốc phấn gãy |
| 3 | Rung mạnh hơn, zoom gần hơn |
| 5 | HUD đứng yên, không có clutch |

Tắt toàn cục: thêm `?fx=off` vào URL. Thiết bị bật **Reduce motion** thì tự bỏ né/rung/zoom mạnh nhưng vẫn giữ câu đùa.

---

## Phase 3: 10 màn, âm thanh, game feel

### Danh sách màn
| # | Màn | Cơ chế | Đánh lạc hướng | Đổi luật | Áp lực giây cuối |
|---|---|---|---|---|---|
| 1 | Nút Nhút Nhát | Giữ yên ngón tay | nút bỏ chạy | – | – |
| 2 | Ngủ Gật Trong Lớp | Giữ / thả theo nhịp | hắt xì giả | 80%: nhịp ×2, cảnh báo ngắn | ✔ |
| 3 | Bưng Phở Cho Ông | Kéo chậm (quán tính) | mèo, vũng nước | – | – |
| 4 | Mẹ Bảo Lấy Áo | Chạm chọn áo | chữ ≠ màu, mực lừa | áo 4–6: theo CHỮ | dây phơi lắc |
| 5 | Đập Muỗi Ban Đêm | Chạm đúng lúc đậu | bóng muỗi to trên tường | – | đậu ngắn ×½, bay nhanh |
| 6 | Thả Diều | Giữ / thả điều khiển | gió giật | gió đổi chiều: điều khiển ngược | vùng xanh hẹp + trôi |
| 7 | Vuốt Ve Mèo | Vuốt theo chiều | bụng lấp lánh (bẫy) | mèo lật ngửa ×2 | chỉ vuốt chậm |
| 8 | Chụp Ảnh Gia Đình | Canh thời điểm | flash hàng xóm | pin yếu: chụp trễ 0.45s | chớp mắt dày hơn |
| 9 | Mở Khoá Điện Thoại | Bàn phím xoay số | số +1 mỗi lần bấm | nhập NGƯỢC | màn hình tối dần |
| 10 | Tấm Biển Của Cậu Bé | Tổng hợp | banner giả to đùng | 3 lần đổi luật | rung + đếm ngược |
| 11–12 | Tắt Báo Thức / Đừng Chạm | (bonus từ prototype) | | | |

Nguyên tắc công bằng chung: **mỗi trò lừa đều có một tín hiệu nhất quán.**
Ví dụ: "E hèm!" luôn báo trước khi thầy quay lại, tiếng vo ve tắt nghĩa là muỗi đã đậu,
cái ống gió quay đầu khi gió đổi chiều, hàng xóm ló mặt trước đèn flash, và chỉ tấm biển cậu bé cầm là thật.

### Âm thanh: [SoundFX](src/core/SoundFX.ts)
- Toàn bộ tạo bằng Web Audio API (oscillator + noise lọc), không có file âm thanh nào.
- Âm do engine phát: `press` (mọi nút UI), `slip` (trượt ngã), `almost` (suýt ăn), `clear` (qua màn), `taunt` (tiếng châm biếm, kêu khi lời bào chữa bắt đầu lầy).
- Nút 🔊/🔇 nằm trên HUD khi đang chơi và trên menu. Trạng thái tắt tiếng được lưu lại.
  Âm thanh tự tạm dừng khi ẩn tab hoặc chuyển app.

### Game feel trên mobile
- **Rung** ([Haptics](src/core/Haptics.ts)): `tap` khi bấm nút, `bump` khi đổi luật hoặc va chạm, cùng các mẫu riêng cho thua, suýt thua và thắng.
  Chạy trên Android Chrome. iOS Safari không có API rung nên tự bỏ qua. Bật/tắt bằng nút 📳 ở menu.
- **Chuyển cảnh**: khi chơi lại, một vòng tròn khép về đúng chỗ bạn vừa chạm (0.26s); khi sang màn tiếp, một tấm màu trượt ngang.
  Cả hai chạy song song với intro 0.3s nên restart vẫn dưới 0.5s.
- **Kiểm tra cảm ứng**:
  - Nhả ngón tay khi chuyển app hoặc khi hệ thống huỷ thao tác (`pointercancel`, `blur`, `visibilitychange`), tránh trường hợp "kẹt giữ".
  - Danh sách màn và sổ bào chữa cuộn được bằng tay (`touch-action: pan-y`), còn phần còn lại khoá cuộn và zoom.
  - Mở `?touch` để hiện công cụ soi cảm ứng: số ngón, sự kiện down/up/cancel, mức zoom.

### Điểm cần cân bằng (ưu tiên kiểm thử trên máy thật)
| Màn | Hằng số | Rủi ro | Hướng chỉnh |
|---|---|---|---|
| 1 | `MOVE_SPEED = 70`, `CALM_NEEDED = 0.8` | Ngón tay thật rung nhẹ có thể vượt 70 đơn vị/s, khiến nút không bao giờ lại gần | Tăng lên 90–110 nếu người chơi "giữ yên" mà vẫn bị né |
| 2 | ahem cuối 0.5s, `TURN_GRACE 0.12`, double-check 40% | Phản xạ thực tế ~0.25s, có thể thấy bất công | Đưa ahem cuối lên 0.6s hoặc double-check xuống 25% |
| 3 | `DRAG`, `INERTIA` (mô phỏng: an toàn ≤80 u/s) | Kéo trên điện thoại thường giật hơn mô phỏng | Theo dõi tỉ lệ đổ tô ở nửa đầu |
| 4 | 18s / 6 áo + 1.1s pause | ~2.8s mỗi áo, có thể quá dễ với người đọc nhanh | Hạ còn 15s nếu tỉ lệ qua màn lần đầu > 60% |
| 5 | `HIT_R = 30`, đậu 1.1s → 0.55s | Muỗi nhỏ hơn đầu ngón tay; ở 5s cuối dễ hụt | `HIT_R` 34–36 |
| 6 | `LIFT/SINK`, band 60 → 32, đổi gió lúc 8s | Đảo điều khiển + vùng hẹp cùng lúc, nhiều khả năng là màn khó nhất | Band tối thiểu 40, hoặc đổi gió sớm hơn (6s) để có thời gian quen |
| 7 | `dx/900`, `SLOW_SPEED = 380` | 2 lần lật bụng tiêu 5.2s trên 20s | OK nếu người chơi hiểu tín hiệu "duỗi người" |
| 8 | Xác suất cả nhà mở mắt ~50% → ~25% (5s cuối), trễ 0.45s | Kết hợp trễ + chớp dày có thể quá gắt | Trễ 0.35s, hoặc nhân chu kỳ 0.7 thay vì 0.55 |
| 9 | 26s cho 8 số, tối dần 6s cuối | Bàn phím xoay đòi đọc kỹ; rủi ro thấp | Có thể rút còn 22s |
| 10 | P1 6s, P2 ≤ 8s, P3 giữ 3s | Tổng 22s khá dư, áp lực cuối yếu | Rút `TIME` còn 18–19s để đếm ngược thật sự dồn ép |

**Đường cong độ khó:** theo thiết kế, Màn 6 (diều) và Màn 8 (ảnh) có thể khó hơn Màn 9–10.
Sau khi chơi thử, nếu đúng vậy thì đổi thứ tự bằng cách đổi tên thư mục (ví dụ `06-kite` → `08-kite`).
Ngưỡng tua chậm "suýt" và cường độ hiệu ứng chỉnh trong `effects` của từng màn.

---

## Phase 4: chia sẻ và hoàn thiện

### Thẻ "Báo cáo pha xử lý đi vào lòng đất"
- Hiện khi qua màn, và mở lại được từ nút 📊 trên từng thẻ màn ở màn chọn màn.
- Nội dung: số lần thua, thời gian (lượt vừa chơi hoặc kỷ lục), số lần "suýt", câu bào chữa **đau nhất** của màn đó, và thanh **độ nhọ** 5 mức (Thiên tài → Nhọ đi vào lòng đất).
  - "Đau nhất" được chấm theo độ gần thắng lúc nghe câu đó, có cộng điểm nếu là thua sát nút và nếu câu lầy hơn ([LevelReport.ts](src/systems/LevelReport.ts)).
- **📸 Chia sẻ ảnh**: ảnh PNG 1080×1350 (tỉ lệ 4:5, hợp Facebook/Instagram/Zalo) vẽ bằng canvas ([shareImage.ts](src/ui/shareImage.ts)).
  - Ảnh được vẽ sẵn ngay khi thẻ hiện ra, nên lệnh chia sẻ chạy ngay trong thao tác chạm (iOS bắt buộc điều này).
  - Có Web Share API thì mở bảng chia sẻ của hệ điều hành. Không có thì tải ảnh về và chép kèm phần chữ.
- **📋 Chép chữ**: bản text gọn để dán vào chat. Nếu game chạy trên HTTPS thì có kèm link.

### Màn chọn màn
- Lưới 2 cột. Mỗi thẻ hiện số lần thua 💀, kỷ lục ⏱ và thanh độ nhọ.
- Nền thẻ "nóng" dần từ xanh sang đỏ theo độ nhọ. Màn nhọ nhất có viền đỏ nhấp nháy.
- Dòng tổng ở đầu màn: tổng số lần thua và màn "nhọ nhất".

### Hiệu năng và responsive
- Canvas giới hạn DPR 2 (máy 3× không cần vẽ gấp 2.25 lần số pixel). Nếu trung bình dưới ~45fps trong 2 giây, độ phân giải tự hạ 2 → 1.5 → 1.
- TrollUILayer đọc layout trước rồi mới ghi style, tránh layout thrashing mỗi frame.
- Màn hình thấp (H < 690) dùng bố cục overlay gọn (`#stage[data-short]`).
- Đã kiểm tra tự động trên 320×568, 360×640, 375×667, 390×844, 412×915, 430×932 và iPad 768×1024: không phần tử nào tràn khung, không cuộn ngang.

### Build và PWA
- `npm run build` = `tsc --noEmit` (strict) + `vite build` + tạo service worker.
- Đã kiểm tra trên bản build: Service Worker activated và điều khiển trang, manifest hợp lệ (standalone, portrait, 3 icon), **tải lại được khi offline**.

---

## Phase 5: hiệu năng và cảm giác chạm

### Đã tối ưu
| # | Điểm nghẽn | Cách sửa |
|---|---|---|
| 1 | Listener `touchmove` **không passive** trên toàn trang: trình duyệt phải chờ JS ở mỗi lần di ngón tay, gây trễ đầu vào | Bỏ hẳn. Chặn cuộn/zoom/pull-to-refresh hoàn toàn bằng CSS: `touch-action: none` trên vùng chơi, `overscroll-behavior: none`; danh sách cuộn dùng `pan-y` |
| 2 | Nút "Thử lại"/"Màn tiếp" chờ nhấc tay (`pointerup`) | `onPress`: kích hoạt ngay khi **chạm xuống**, nhanh hơn ~80–150 ms; vẫn có khoá 150 ms và chỉ bắn 1 lần |
| 3 | Vùng chạm mở rộng 14 px của TrollUI áp cho cả nút đứng yên, có thể lấn nút bên cạnh | Chỉ áp cho phần tử thật sự né (`[data-troll~="dodge"]`). Ruy băng, chip, nhãn trang trí đều `pointer-events: none` |
| 4 | Logic chạy theo tần số màn hình (vật lý màn 60 Hz khác 120 Hz) | **Fixed timestep 1/120 s** với accumulator; render đúng 1 lần mỗi frame; giới hạn 12 bước/frame để máy yếu không bị "xoáy chết" |
| 5 | Chuyển tab / khoá màn hình làm thời gian nhảy cóc | Mỗi frame tối đa 0.1 s, frame đầu sau khi tiếp tục có dt = 0. **Tự tạm dừng** khi ẩn tab hoặc xoay ngang (đóng băng cả animation CSS) |
| 6 | Âm thanh lượt trước còn ngân sau restart (nhạc thua 0.9 s) | 2 bus âm thanh: **bus cảnh** bị thay mới mỗi lần restart/đổi màn (cắt ngay mọi âm đã lên lịch), **bus UI** cho tiếng bấm. Tối đa 32 voice; node tự `disconnect` khi kết thúc |
| 7 | Timer `setTimeout` của lượt trước (tiếng châm biếm) bắn vào lượt sau | `later()`: timer có đăng ký, tự huỷ khi đổi cảnh. Rung (`vibrate`) cũng bị huỷ |
| 8 | TrollUI vừa đọc vừa ghi layout trong 1 vòng lặp (layout thrashing) | Đọc toàn bộ trước, ghi sau |
| 9 | Ghi DOM thanh thời gian mỗi frame; tạo gradient và mảng mới mỗi frame | HUD chỉ ghi khi giá trị đổi > 0.2%; gradient tạo 1 lần cho mỗi màn; mảng hạt/chữ dọn tại chỗ (không sinh rác cho GC) |
| 10 | Canvas vẽ ở DPR 3 | Giới hạn DPR 2, tự hạ 2 → 1.5 → 1 nếu dưới ~45 fps (từ Phase 4) |

### Edge case đã vá
- **Spam "Thử lại"**: `restart()` chỉ hợp lệ ở state `fail_excuse`; `onPress` chỉ bắn 1 lần; Enter giữ lâu (auto-repeat) bị bỏ qua.
  Test: 30 lần chạm cách nhau 15 ms + 10 lần Enter → luôn đúng **1** màn được mount.
- **Xoay / đổi kích thước liên tục**: canvas co theo ngay; màn chơi chỉ được dựng lại **1 lần** sau khi viewport ổn định 150 ms. Có nghe thêm `orientationchange` và `visualViewport`.
  Xoay ngang thì game tạm dừng dưới lớp "Xoay dọc điện thoại nhé!", xoay lại thì chơi tiếp.
- **localStorage hỏng / mất** ([SafeStorage.ts](src/core/SafeStorage.ts)):
  - JSON hỏng → bắt đầu mới, bản hỏng được cất ở `<key>.corrupt`.
  - Sai kiểu dữ liệu (ví dụ `fails: "abc"` từng làm **crash** khi ghi) → được làm sạch từng trường; khoá `__proto__` bị loại.
  - `setItem` lỗi (bộ nhớ đầy) hoặc storage bị chặn hoàn toàn → chạy bằng bộ nhớ tạm, menu hiện cảnh báo "Không lưu được tiến độ".
  - Tự chuyển dữ liệu từ bản lưu v1 cũ.

### Kiểm tra nhanh
**Chrome DevTools, chế độ mobile** (F12 → Ctrl+Shift+M → chọn một máy, ví dụ iPhone 14 / Pixel 7):
1. Mở `?perf`: thanh đo hiện fps, frame chậm nhất, thời gian logic/render, **tap→frame** (độ trễ chạm), số voice âm thanh, số màn đang mount (phải là 0 hoặc 1).
2. **Performance** → ⚙ CPU **6× slowdown** → Record khi chơi màn 5/6. Tìm task dài > 50 ms (vạch đỏ) và mục "Layout" lặp lại (trước đây do TrollUI).
3. **Rendering** → bật *Paint flashing* và *Layout shift regions*: khi đang chơi, chỉ canvas và vài nút được vẽ lại.
4. **Sensors** → Orientation: xoay ngang/dọc khi đang chơi → game tạm dừng / chơi tiếp, không thua oan.
5. **Application → Local Storage**: sửa giá trị `binh-tinh-nao/progress/v2` thành rác rồi tải lại → game vẫn chạy.
   **Application → Storage → "Simulate custom storage quota"** để thử bộ nhớ đầy.
6. Spam: thua 1 màn rồi bấm "Thử lại" thật nhanh → `levels:1` trên thanh `?perf`.

**Điện thoại thật** (`npm run dev` rồi mở địa chỉ Network, hoặc bản deploy HTTPS):
- `?perf` để xem fps / tap→frame ngay trên máy; `?touch` để soi từng ngón chạm và mức zoom.
- Android: `chrome://inspect` trên máy tính → *Inspect* tab của điện thoại → dùng Performance như trên với dữ liệu thật.
- iOS: Safari trên Mac → menu Develop → tên iPhone → Web Inspector → Timelines.
- Kiểm tra tay: vuốt mạnh xuống ở đầu màn (không được tải lại trang), chạm đúp nhanh (không zoom), khoá màn hình giữa màn rồi mở lại (game đang dừng, không nhảy thời gian).

---

## Phase 6: cân bằng độ ức chế

### Theo dõi "độ nhọ" theo chuỗi chơi ([StreakTracker.ts](src/systems/StreakTracker.ts))
- `attemptCount` (số lượt đã chơi liên tiếp ở màn đó mà chưa thắng) và `nearMissCount` (số lần thua sát nút trong chuỗi).
  Chuỗi vẫn giữ nếu ra menu rồi quay lại đúng màn đó; reset khi thắng hoặc khi chơi màn khác.
- **Mức thương hại** 0–3: `điểm = số lần thua + số lần suýt`. Mốc mặc định `PITY_AT = [3, 5, 8]`.
  Ai đã thua ≥ 10 lần ở một màn (tính trọn đời) thì vào phiên chơi mới bắt đầu luôn ở mức 1.
- **Chế độ thương hại hài hước**: từ mức 1, thẻ bào chữa có thêm một lời của cậu bé (🥺 → 🥺🥺 → 😭).
  Mỗi màn có 3 câu, chỉ nói về *quy luật* hoặc *cú lừa*, không bao giờ nói lời giải đầy đủ.
- **Mercy (nới tay thầm lặng)**: ở mỗi mức thương hại, một số thông số được nới nhẹ (xem cột *mercy* bên dưới).
  Tắt toàn bộ bằng `MERCY_ENABLED = false`.
- Thẻ bào chữa ghi rõ "lần thử #4 · suýt 2 lần".

### Công bằng và nhịp
- **Không còn trường hợp ngẫu nhiên khiến màn không thể thắng**, đã kiểm chứng bằng mô phỏng:

  | Màn | Trước | Sau |
  |---|---|---|
  | 5 Đập Muỗi | 2.9 % số lượt **không thể thắng** (người chơi trượt 1 lần mỗi 2 lần muỗi đậu); muỗi có thể 5.2 s không đậu | 0 %; tối đa 3.5 s giữa hai lần đậu (muỗi chỉ chọn 3 chỗ đậu gần nhất và bổ nhào nhanh) |
  | 8 Chụp Ảnh | Pha chớp mắt ngẫu nhiên: 3.5 % số lượt có lúc chờ > 3 s mới có khoảnh khắc cả nhà mở mắt (tệ nhất 5.8 s) | 3 mẫu pha đã kiểm chứng: luôn có cửa sổ ≥ 0.31 s, cách nhau tối đa 0.92 s, kể cả 5 s cuối |
  | 2 Ngủ Gật | Ở đoạn cuối, "E hèm!" + thời gian ân hạn chỉ 0.62 s | 0.72 s: thắng 100 % trong 20 000 lượt mô phỏng, kể cả với phản xạ 0.5 s |

- **Khoá nút "Thử lại" 220 ms** sau khi thẻ bào chữa hiện (nút mờ đi, rồi bật sáng).
  Ngón tay vẫn đang bấm loạn sẽ không vô tình chơi lại trước khi kịp đọc lý do thua.

### Cấu hình tập trung: [src/levels/balance.ts](src/levels/balance.ts)
Mọi con số chỉnh độ khó nằm ở **một file**: `timeLimit`, `tune` (thông số), `mercy` (mức nới mỗi bậc thương hại) và `pity` (3 câu × 2 ngôn ngữ).
`LevelRegistry` gộp file này vào từng màn lúc khởi động và **cảnh báo nếu gõ sai tên thông số**.
Logic màn đọc `ctx.tune.X`, không còn hằng số cứng.

```ts
'05-mosquito': {
  timeLimit: 20,
  tune:  { HIT_R: 34, LAND: 1.1, LAND_LATE: 0.7, ... },
  mercy: { HIT_R: 0.1 },        // mỗi bậc thương hại: vùng đập to thêm 10 % của giá trị gốc
  pity:  { vi: ['…', '…', '…'], en: ['…', '…', '…'] },
},
```
Công thức: `giá trị = gốc × (1 + mercy × bậc)`, không bao giờ nhỏ hơn 5 % giá trị gốc.

**Cách tinh chỉnh:**
1. Thấy người chơi kẹt ở đâu: xem `?perf` (có `pity` và `attempt`) và mục "Báo cáo" (số lần thua, số lần suýt).
2. **Bỏ cuộc sớm** (thua ở 30 % đầu màn): nới thông số *nhận diện* (thời gian cảnh báo, vùng chạm, tốc độ chậm lại).
   **Thua sát nút liên tục**: nới thông số *giây cuối* (`*_LATE`, `FINAL_AT`, `BAND_MIN`...).
3. Chỉnh từng bước nhỏ khoảng 10 %. Ưu tiên chỉnh `mercy` trước `tune`, để người chơi giỏi không thấy màn dễ đi.
4. Màn có yếu tố ngẫu nhiên: thêm một bài mô phỏng giống `sim5`/`sim8` (đếm % lượt không thể thắng) trước khi đổi số.

---

## Phase 7: PWA hoàn chỉnh và số liệu chơi thử

### PWA
- Manifest ([vite.config.ts](vite.config.ts)): `id`, tên đầy đủ và tên ngắn, mô tả, `display: standalone` (+ `display_override`), `orientation: portrait`,
  `theme_color #ffcf5c` / `background_color #fff4e0` (trùng màu giao diện), `categories`, 3 icon (192, 512, **maskable 512** có vùng an toàn),
  3 **screenshots** 1080×1920 (để Android hiện bảng cài đặt đầy đủ). Có thêm `apple-touch-icon` 180 và favicon 32 trong `index.html`.
- Screenshots **không** nằm trong precache, nên người chơi không phải tải về.
- `npm run icons` tạo lại icon; `npm run screenshots` chụp lại ảnh cài đặt (cần đang chạy `npm run preview`).
- Nút cài đặt ([Install.ts](src/core/Install.ts)) **chỉ hiện ở menu chính**, nằm dưới các nút, không bao giờ đè vùng chơi:
  - Android / Chrome / Edge: nút "📲 Cài vào màn hình chính", gọi hộp thoại cài thật (`beforeinstallprompt`).
  - iOS Safari: một dòng hướng dẫn "⬆️ Chia sẻ → Thêm vào MH chính".
  - Đã cài, hoặc bấm ✕ thì ẩn 7 ngày.

### Số liệu chơi thử ([PlayMetrics.ts](src/systems/PlayMetrics.ts))
Lưu **chỉ trên máy**, không gửi đi đâu: số lần mở app, số lượt chơi, thắng/thua/bỏ ngang và số lần suýt theo từng màn,
thời gian chơi, thời gian mở app, lý do thua (tag), lượt thắng đầu tiên.

**Bảng "Thống kê nội bộ (Dev/Test)"**: chạm **5 lần vào tên game** ở menu, hoặc mở `?stats`.
- Tổng quan + "💀 Màn thua nhiều nhất".
- Mỗi màn có nhãn: 🔥 **Quá khó** (thắng < 20 % sau ≥ 5 lượt, hoặc ≥ 8 lần thua mà chưa qua, hoặc bỏ ngang > 30 %),
  😴 **Quá nhạt** (thắng ≥ 80 %, qua ngay lượt đầu, thời gian thắng < 40 % giới hạn), ✅ Ổn, hoặc "ít dữ liệu" (< 3 lượt).
- **📋 Chép JSON** để người chơi thử gửi lại cho bạn; **🗑 Xoá số liệu** (chạm 2 lần) trước mỗi buổi test.

### Checklist trước khi gửi bản test
**Build**
- [ ] `npm run build`: không có lỗi TypeScript, không có cảnh báo Vite/PWA.
- [ ] `npm run preview` → DevTools → Application → Manifest: không có lỗi; Service Worker *activated*; tick "Offline" rồi tải lại vẫn chơi được.
- [ ] Deploy lên **HTTPS** (Netlify / Vercel / GitHub Pages). PWA và nút chia sẻ có link chỉ hoạt động khi có HTTPS.

**Thiết bị** (ít nhất 1 Android + 1 iPhone, 1 máy màn hình nhỏ ~5", 1 máy màn hình dài 20:9)
- [ ] Cài ra màn hình chính: icon tròn trên Android không cắt mặt cậu bé; mở lên toàn màn hình, khoá dọc.
- [ ] Xoay ngang → hiện "Xoay dọc điện thoại nhé!", game tạm dừng; xoay lại thì chơi tiếp.
- [ ] Vuốt mạnh, chạm đúp, chụm 2 ngón: trang không cuộn, không zoom, không tải lại.
- [ ] Âm thanh bật sau lần chạm đầu tiên; nút 🔇 trên HUD hoạt động; rung chạy trên Android.
- [ ] Mở `?perf` một lần: fps ≈ 60, tap→frame < 50 ms, `levels: 1`.

**Nội dung**
- [ ] Chơi hết 10 màn chính ít nhất 1 lần, cả **VI** và **EN**.
- [ ] Thua 3 và 5 lần liên tiếp ở một màn → câu thương hại hiện ra, đổi bậc.
- [ ] Thẻ báo cáo: "📸 Chia sẻ ảnh" mở bảng chia sẻ (thử gửi vào Zalo/Messenger), "📋 Chép chữ" dán ra đúng.

**Chuẩn bị buổi test**
- [ ] Trên máy test: `?stats` → **🗑 Xoá số liệu** (và xoá tiến độ nếu cần chơi từ đầu: Application → Local Storage).
- [ ] Gửi người chơi: link HTTPS + 1 câu "chơi tự nhiên, không ai hướng dẫn". **Không** gợi ý cách qua màn.
- [ ] Sau buổi test: người chơi chạm 5 lần vào tên game → **📋 Chép JSON** → gửi lại cho bạn.
- [ ] Đọc số liệu: màn 🔥 / 😴 → chỉnh trong [balance.ts](src/levels/balance.ts) theo mục Phase 6.

---

## Màn 13–17: nghịch lý nhỏ

| # | Màn | Thao tác | Quy luật thật sự | Điểm gây ức chế |
|---|---|---|---|---|
| 13 | Rót Nước Cho Bố | Giữ | Thả tay rồi nước **vẫn chảy thêm ~0.6 s**, nên phải thả *trước* vạch. Soda: rót tới khi bọt chạm vạch, chờ bọt xẹp, rót thêm | Thả đúng giữa vạch thì kết thúc ở 0.81, tràn khỏi vạch 0.70–0.78. Bọt soda đầy tới vạch nhưng nước thật chỉ được một nửa |
| 14 | Giành Lại Chiếc Tất | Kéo / buông / chạm | **Buông tay** cho chó chán; chó ngáp nhả tất thì chạm vào tất. Chiếc thứ 2: ngáp mà **hé một mắt** là ngáp giả | Bản năng là kéo, mà kéo thì chó càng hăng và tất càng rách |
| 15 | Mở Nắp Lọ Mật Ong | Vuốt xoay tròn | Theo **mũi tên nhỏ trên nắp**, không theo nhãn dán to ⟲. Lọ úp ngược thì chiều vặn đảo. 5 s cuối tay dính mật: vuốt chậm | Vòng 2 nhãn to vẫn chỉ ⟲ trong khi chiều đúng đã đổi. Vặn sai thì nắp kẹt cứng |
| 16 | Ném Giấy Vào Sọt | Búng | **Ném lệch về phía quạt**, để gió thổi giấy về sọt. Sau 2 lần trúng quạt quay qua lại: ném lúc ruy băng rủ xuống | Ném thẳng hoàn hảo luôn trượt khoảng 32 px |
| 17 | Đếm Cừu Đi Ngủ | Chạm | Chỉ chạm khi cừu **đáp xuống bên kia** rào. Cừu chần chừ ("?") hay bật ngược lại: không đếm. Hai con nhảy cùng lúc: chạm 2 lần | Chạm theo phản xạ khi thấy cừu tới rào là đếm nhầm |

**Đã kiểm chứng:**
- Mô phỏng: màn 13 thắng được ở khoảng 11 s trên 26 s; màn 17 có 0 % lượt không đủ cừu thật (trước khi thêm luật bảo đảm là 0.1 %).
- Trên bản build: một bot làm đúng quy luật đã thắng cả 5 màn.
- Màn 16: ném thẳng trượt 32 px, ném lệch về phía quạt 14–28 px thì trúng.
- Màn chơi có thể khai báo trạng thái nội bộ qua `debug()` (hiện trong `?perf`), dùng cho test tự động.

---

## Phase 9: thu hút người mới và giữ chân

### 1. Màn Chào Sân: "Chiếc Nút Dễ Nhất Quả Đất" (8 s, [levels/special/hook.ts](src/levels/special/hook.ts))
- **Lần đầu mở app thì vào chơi luôn.** [`bootRoute`](src/core/BootRoute.ts) quyết định:
  - người chơi mới (`onboarded = false` trong `binh-tinh-nao/progress/v2`) → màn chào sân;
  - người chơi cũ → menu;
  - link thách đấu `?c=` và các tham số dev `?level=`, `?daily`, `?hook` được ưu tiên.
- **Kịch bản:**

| Thời điểm | Diễn biến |
|---|---|
| 0–2,5 s · **mồi** | Nút đỏ to **"BẤM ĐỂ THẮNG NGAY"** ở giữa vùng ngón cái. Cậu bé tự tin: "Game này dễ nhất quả đất!". Đồng hồ ⏱ 8→0 |
| 2,5–5,5 s · **cú lừa có luật** | Chạm vào nút thì nút thu nhỏ (×0,86) và **né** tới vị trí cố định khác (trên-trái, rồi dưới-phải), **đúng 2 lần**. Sau lần né đầu, nút mồi vàng **"🎁 NHẬN THƯỞNG GẤP ĐÔI"** hiện đúng chỗ ngón cái đang đặt. Sau lần né thứ 2, nút đứng yên, viền xanh nhấp nháy: "Giờ thì thật đấy!" |
| **Thắng** | Chạm lần 3 vào nút thật → "Chào mừng!" → **▶ Chơi màn 1** (`onboarded = true`) |
| **Thua** | Bấm nút mồi (`hook.bait`, tính là cú lừa) hoặc hết 8 s (`hook.late`). Cậu bé ngơ ngác 0,35 s rồi hiện thẻ bào chữa. Nếu hết giờ khi nút đã đứng yên (82 %) → nút **"Gỡ gạc ngay"** |

- **Âm + rung:** `dodge_button` khi nút né; `reverse_trap` / `trap_punish` khi dính nút mồi; `fail_excuse` khi thua; `win_level` khi thắng.
- **Thoại bào chữa** riêng cho `hook.bait` / `hook.late` ở đủ các tier. Nút mồi được tính là "bị lừa" (`FOOLED_TAG`).
- **Reset 100 %:** mỗi lần Thử lại là một instance mới, nên số lần né, vị trí, độ thu nhỏ và nút mồi đều về trạng thái đầu. Thời gian từ bấm Thử lại tới chơi được khoảng 300 ms.
- **Lần sau:** từ lần thua thứ hai, dưới nút có thêm gợi ý nhỏ "(nút xịn chỉ né 2 lần 😉)". Luật không đổi.
- **Lối thoát:**
  - **"Bỏ qua ›"** (viên thuốc nhỏ dưới HUD, góc trên phải, ngoài vùng ngón cái) → thẳng Màn 1;
  - ✕ → menu.
  - Cả hai đều đánh dấu `onboarded`.
- **Không nằm trong `LevelRegistry`**, nên thứ tự màn 1–40 giữ nguyên.
- **Test:** [tests/hook-intro.test.ts](tests/hook-intro.test.ts) (63 test, mỗi kịch bản chạy với 5 seed).

### 2. Thử Thách Mỗi Ngày ([systems/Daily.ts](src/systems/Daily.ts))
- Seed là **ngày hiện tại trên máy** (YYYY-MM-DD). Mỗi ngày có 1 màn (chọn trong 17 màn, **kể cả màn chưa mở khoá**, như một món nếm thử)
  và **1 luật troll của ngày**, áp dụng ở mức engine nên dùng được cho mọi màn:
  🪞 Gương soi (lật trái ↔ phải, cả input) · ⚡ Tăng tốc (+25 %) · ⏳ Ít giờ (80 % thời gian) · 🌑 Đèn mờ.
  Thử thách ngày luôn tắt chế độ nới tay, thậm chí khó hơn một bậc.
- Không bao giờ ra cùng một màn hai ngày liền. Kiểm tra 400 ngày: mỗi màn xuất hiện 18–28 lần, mỗi luật 98–102 lần.
- **Chuỗi 🔥**: số ngày *hoàn thành* liên tiếp. Bỏ một ngày thì về 0. Huy hiệu ở mốc 1 / 3 / 7 / 14 / 30 ngày. Quy tắc đầy đủ ở mục "Thử Thách Mỗi Ngày: chuỗi ngày & 'Độ nhọ hôm nay'".
- **"Hôm nay đã 'báo' N lần"**: số lần thua trong ngày, hiện trên thẻ bào chữa, thẻ thử thách và thẻ thắng.
- Thẻ thử thách: màn chơi, luật, chuỗi, kỷ lục, số lần "báo", huy hiệu kế tiếp, và **đếm ngược tới thử thách mới**.
- Thắng thì có nút **📤 Khoe kết quả**, chia sẻ một dòng như: "📅 Thử thách 08/11: Đừng Chạm Gì Cả ⏳ Ít giờ ✅ sau 2 lần "báo" · 🔥 3 ngày liên tiếp".

### 3. Near-Miss Hook
- Hiện khi thua mà **đã đạt ≥ 80 % mục tiêu**, hoặc thua khi **còn dưới 1 giây** (không tính trường hợp hết giờ).
- Hiển thị: một câu châm biếm (*"Cách chiến thắng đúng bằng một sợi tóc!"*, *"Chiến thắng vừa vẫy tay chào bạn đấy."*…),
  thanh **"Bạn đã đi được 92 %"** kèm cờ 🏁, và nút đổi thành **"⚡ Gỡ gạc ngay"** màu cam, phát sáng.
- Vẫn có khoá 220 ms. Thua sớm thì nút giữ bình thường, để hook không bị lạm dụng thành vô nghĩa.

### Các điểm chạm tâm lý giữ chân
| Điểm chạm | Cơ chế tâm lý | Ở đâu |
|---|---|---|
| Vào chơi ngay trong 1 giây | Không có rào cản ban đầu | Màn Chào Sân |
| Bị lừa ở lần đầu, kèm lời bào chữa hài | Bất ngờ → bật cười → muốn thử lại | Màn Chào Sân |
| "Ai lần đầu cũng chạm hết 😌" | Giảm xấu hổ, giữ người chơi ở lại | Thẻ thua của màn Chào Sân |
| Thắng ngay lần thứ 2 | Cảm giác "mình giỏi" sớm | Màn Chào Sân → Màn 1 |
| Câu "suýt" + % tiến độ + "Gỡ gạc ngay" | Near-miss effect: thua sát nút kích thích chơi tiếp | Thẻ bào chữa |
| Chuỗi 🔥 ngày + huy hiệu | Streak / sợ mất chuỗi | Menu, thẻ thử thách |
| Đếm ngược tới thử thách mới | Hẹn quay lại | Thẻ thử thách |
| Màn chưa mở khoá trong thử thách ngày | Tò mò, nếm trước nội dung | Thử thách ngày |
| "Hôm nay đã báo N lần" + khoe kết quả | Tự giễu + chia sẻ, lan truyền | Thử thách ngày |

### Kiểm tra luồng người chơi mới
1. Chrome → DevTools (chế độ mobile) → Application → **Clear site data** → tải lại. Game phải vào thẳng màn Chào Sân.
2. Chạm ngay → phải thấy thẻ "Lời bào chữa" và dòng "Ai lần đầu cũng chạm hết".
3. "Thử lại ngay" → chờ nút xanh → chạm → "Chào mừng!" → "▶ Chơi màn 1" vào thẳng màn 1.
4. Tải lại trang → phải ra menu, không còn màn Chào Sân.
5. Thử thách ngày: `?date=2026-11-08` giả lập một ngày (Màn 12 + ⏳ Ít giờ). Đổi sang ngày hôm sau / bỏ một ngày để thử chuỗi.
   `?daily` vào thẳng thử thách. Xem số liệu ở `?stats` (các lượt thử thách ngày được gộp dưới mã `daily`).
6. Trên điện thoại thật: thử ở chế độ ẩn danh (Safari Private) để xem trải nghiệm "lần đầu" thực sự.

**Lưu ý:** khi bộ nhớ bị chặn (chế độ riêng tư, bộ nhớ đầy), game không nhớ được cờ `onboarded`,
nên **mỗi lần mở** đều có màn Chào Sân 10 giây. Đây là lựa chọn có chủ ý: đa số trường hợp này là người mới.

---

## Phase 10: khoảnh khắc đáng chia sẻ và thách đấu

### 1. Thẻ Báo Thủ ([ui/ReportCard.ts](src/ui/ReportCard.ts), [ui/shareImage.ts](src/ui/shareImage.ts))
- Thẻ hiện **tự động khi qua màn**. Nội dung: tên màn, số lần thua, **danh hiệu báo thủ** (tính theo số lần thua),
  câu bào chữa đau nhất, 3 khoảnh khắc cười, độ nhọ, và 3 nút **📸 Ảnh · 📋 Chép · ⚔️ Thách**.
- Danh hiệu: 😇 Thánh bình tĩnh (0) → 🐣 Báo thủ tập sự (1–4) → 🐥 Báo thủ chính hiệu (5–9) → 🦆 Báo thủ cấp tỉnh (10–19)
  → 🦚 Báo thủ quốc gia (20–34) → 🐉 Huyền thoại báo thủ (35+). Các mốc nằm ở `BAO_AT` trong [systems/LevelReport.ts](src/systems/LevelReport.ts).
- **Thua liên tục:** khi số lần thua chạm mốc lên hạng (5 / 10 / 20 / 35), thẻ bào chữa có thêm dòng "🏅 Lên hạng: 🦆 Báo thủ cấp tỉnh"
  và nút **🧾 Xem thẻ báo thủ**. Thẻ không tự bật lên, để không che nút "Thử lại ngay".
- Ảnh chia sẻ có kích thước **1080×1920 (9:16)**, vừa TikTok, Story Facebook / Instagram và Zalo. Ảnh có mã thách đấu ở cuối,
  nên chính tấm ảnh chụp màn hình cũng là một lời thách.

### 2. Thách bạn bè bằng mã ([systems/Challenge.ts](src/systems/Challenge.ts), [ui/ChallengeCard.ts](src/ui/ChallengeCard.ts))
- Mã có dạng `BT-<màn>-<số lần thua>-<số lượt cho phép>-<checksum>`, ví dụ `BT-12-7-3-KD`. Mã ghi số thư mục của màn
  (`12-dont-touch` → 12) nên không đổi khi thứ tự màn thay đổi. Checksum 2 ký tự bắt lỗi gõ sai.
  Mã chấp nhận chữ thường và dấu cách thay cho gạch ngang.
- Số lượt cho bạn bè = `ceil(số lần thua / 2)`, giới hạn trong 2–10. Ai qua ngay lần đầu thì thách bạn qua trong **1 lượt**.
- Nút ⚔️ gửi một tin nhắn như: *"⚔️ Mình thua "Đừng Chạm Gì Cả" (màn 12) 7 lần… Cậu qua được trong ≤ 4 lượt không?"*,
  kèm mã và link `…/?c=BT-12-7-4-XX`.
- Bạn bè mở link → thẻ **"⚔️ Lời thách đấu"** → Nhận lời. Hoặc nhập mã ở menu (**🎯 Có mã thách đấu?**).
- Chế độ thách đấu:
  - HUD hiện "⚔️ Lượt 2/4". Thẻ thua ghi "còn N lượt" hoặc "😬 Còn đúng 1 lượt!".
  - **Không nới tay**, không tính vào tiến độ, không mở khoá màn. Màn chưa mở khoá vẫn chơi được.
  - Hết lượt thì hiện "❌ Thua thách đấu" và nút **🏳️ Thú tội với bạn**. Vẫn chơi tiếp được, nhưng qua màn chỉ được "😅 Qua rồi, nhưng trễ".
  - Thắng thì hiện **📤 Khoe + thách lại**, tự tạo mã mới từ kết quả của chính mình để thách tiếp.
  - Số lượt đã dùng được lưu lại. Tải lại trang không "hồi lượt".
  - Số liệu chơi thử được gộp dưới mã `challenge`.

### 3. Khoảnh khắc cười ([systems/MomentLog.ts](src/systems/MomentLog.ts))
Engine tự ghi lại sự kiện, **không cần sửa code màn nào**. Mỗi khoảnh khắc được chấm điểm độ hài, rồi chọn 3 cái hay nhất, xếp theo thứ tự thời gian:
```
#1 · 0:00 — chạm khi không được chạm  (toang sau 0.3s 🏎️)
#4 · bấm thử lại chỉ sau 0.3s 😤
#6 · 0:09 — làm đổ phở  (suýt 92% 😱)
#7 · 0:12 — QUA MÀN 🎉
```
Các sự kiện được ghi: thua (nguyên nhân lấy từ nhãn trong Sổ bào chữa), suýt thắng (≥ 80 %), thua nhanh kỷ lục,
bấm thử lại trong < 0,6 s, chạm liên tục ≥ 15 lần, mỗi bậc cậu bé thương hại, câu bào chữa lầy nhất, và lúc qua màn.
Nhật ký có trên thẻ, trong ảnh, trong đoạn chữ chép và trong tin nhắn khoe / thú tội.

### Luồng chia sẻ trên trình duyệt di động ([ui/share.ts](src/ui/share.ts), [ui/ShareSheet.ts](src/ui/ShareSheet.ts))
| Nút | Bước 1 | Không được thì… | Cuối cùng |
|---|---|---|---|
| 📸 Ảnh | `navigator.share({ files: [png] })`: Android Chrome, iOS Safari 15+, PWA đã cài | Trình duyệt trong app (Zalo, FB, Messenger, IG, TikTok) hoặc điện thoại không chia sẻ file được → **hiện ảnh ngay trong game**: nhấn giữ → "Lưu ảnh", kèm đoạn chữ để chép | Máy tính: tải file PNG về và chép chữ |
| 📋 Chép | `navigator.clipboard.writeText` | `execCommand('copy')` (WebView cũ) | **Ô chữ chọn sẵn** để nhấn giữ → Sao chép |
| ⚔️ / 📤 | `navigator.share({ text })` | Clipboard | Ô chữ chép thủ công |

- Ảnh PNG được **vẽ sẵn** khi thẻ mở ra, nên lúc chạm nút, lệnh share chạy ngay trong cử chỉ chạm (iOS bắt buộc điều này).
- Ảnh trong khung lưu dùng **data: URL**: WebView của Zalo / Facebook lưu được, còn `blob:` thường lỗi.
- Trong trình duyệt của app có thêm mẹo: *"Bấm ⋯ → Mở bằng trình duyệt để chia sẻ thẳng"*.
- Game chặn menu nhấn giữ và bôi chọn chữ để chơi không bị vướng. **Riêng** ảnh và ô chữ của khung chia sẻ được mở lại (class `allow-native`).
- Link `?c=` bị xoá khỏi thanh địa chỉ sau khi đọc, nên tải lại trang hay "Thêm vào MH chính" không hỏi lại.
- Thử trên máy tính: `?share=sheet` ép hiện khung lưu ảnh, `?share=nocopy` giả lập clipboard bị chặn.

---

## Phase 11: phần thưởng cho vui

Mọi phần thưởng **chỉ để giải trí**: không đổi độ khó, không đổi thời gian. Chúng **không bao giờ hiện trong lúc chơi**,
chỉ xuất hiện ở menu, thẻ thua / thẻ thắng và ảnh chia sẻ.

### 1. Tủ Biểu Cảm & Phụ Kiện Lầy Lội ([systems/Locker.ts](src/systems/Locker.ts), [ui/LockerScreen.ts](src/ui/LockerScreen.ts))
Menu → **🎁 Tủ đồ & Kỷ lục nhọ**. Có 22 món, chia 4 ngăn; mỗi ngăn có 1 món mặc định:

| Ngăn | Hiện ở đâu | Món (điều kiện mở) |
|---|---|---|
| 🧢 Phụ kiện | Cậu bé ở menu, mặt trên các thẻ, ảnh chia sẻ | 🧢 qua 1 màn · ⛑️ thua trong < 0,6 s · 🕶️ suýt thắng 3 lần · 🎩 gặp 10 câu bào chữa · 🍜 bị đồ giả lừa 5 lần · 🦆 thua 25 lần · 👑 qua 10 màn |
| 🎭 Biểu cảm khi thua | Mặt cậu bé trên thẻ bào chữa | 😏 gặp 5 câu · 😭 thua 10 lần · 😵 thua khi còn < 0,5 s · 😁 bấm thử lại trong 0,6 s (3 lần) |
| 💥 Hiệu ứng khi thua | Âm thanh + con dấu trên thẻ bào chữa | 🎺 "TOANG" (thua 5 lần) · 🎻 "BI KỊCH" (suýt thắng 1 lần) · 👏 "HAY LẮM" (chạm ≥ 15 lần mà vẫn thua) · 🥁 "HÀI ĐẤY" (gặp 15 câu) |
| 🎉 Hiệu ứng khi qua màn | Âm thanh + con dấu trên thẻ thắng | 📯 "HUYỀN THOẠI" (qua 3 màn) · 🤷 "CŨNG ĐƯỢC" (qua một màn sau ≥ 8 lần thua) · 🎶 "ĐỈNH CỦA CHÓP" (thắng thử thách ngày / thách đấu) |

- Không cần cày: phần lớn các món mở ra tự nhiên trong 10–20 phút chơi. Nhiều món mở **nhờ thua một cách ngớ ngẩn**.
- Thông báo mở khoá (🎁 …) và kỷ lục mới (🏛️ …) **được giữ lại**, chỉ hiện trên thẻ thua / thẻ thắng / menu tiếp theo.
  Bắt đầu lượt mới là mọi thông báo bị xoá ngay.
- Món mới có **chấm đỏ** trên nút ở menu và trên ô trong tủ, cho tới khi bạn mở tủ ra xem.
- Chạm một món đã mở để dùng ngay. Món âm thanh sẽ phát thử. Món còn khoá hiện điều kiện kèm thanh tiến độ (6/10).
- 7 âm thanh mới (kèn buồn, ba-dum-tss, vỗ tay mỉa, bi kịch, kèn hơi, "meh", kazoo) đều tổng hợp bằng WebAudio, không cần file.

### 2. Phòng Trưng Bày Cú Lừa ([systems/HallOfFame.ts](src/systems/HallOfFame.ts))
Mỗi hạng mục chỉ giữ **1 kỷ lục**, gồm: giá trị, màn chơi, ngày, chế độ (📅 / ⚔️) và **câu bào chữa của đúng lúc đó**.

| Hạng mục | Ví dụ | Điều kiện để được vào phòng |
|---|---|---|
| ⏱️ Hụt ở giây chót | thua khi chỉ còn 0.08s | còn ≤ 1 s (hết giờ không tính) |
| 🤏 Suýt chạm đích | đã đi được 97% | ≥ 80 % |
| 🏎️ Toang nhanh nhất | thua sau 0.01s | ≤ 1 s |
| 🎭 Nạn nhân của đồ giả | bị lừa 9 lần ở cùng một màn | ≥ 2 lần (thua vì nút giả, banner giả, cái bóng, thẻ thua giả…) |
| 👆 Bão ngón tay | chạm 42 lần trong 1 lượt mà vẫn thua | ≥ 10 lần chạm |
| 📉 Chuỗi thua dài nhất | thua 15 lần liên tiếp | ≥ 3 |
| 😤 Thử lại trong cơn giận | bấm thử lại sau 0.23s | < 0,6 s |
| 🐂 Lì đòn nhất | qua màn sau 23 lần thua | ≥ 5 (tính ở lần qua màn đầu tiên) |

"Bị đồ giả lừa" được nhận ra qua nhãn lý do thua mà các màn vốn đã gửi lên
(`trick.*`, `misdirect.*`, `patience.*`, `mixed.fake`, `tug.fake`, `hook.early`), nên **không phải sửa màn nào**.

### Cấu trúc dữ liệu lưu trữ
Các dữ liệu này nằm trong localStorage, dưới các khoá riêng, và đi qua `SafeStorage`: nếu bộ nhớ bị chặn thì giữ tạm trong RAM.
Khi đọc, dữ liệu luôn được **lọc lại**: sai kiểu hay id lạ thì bỏ, khoá `__proto__` thì bị chặn, món chưa mở thì không thể đang dùng.

`binh-tinh-nao/locker/v1`
```jsonc
{
  "version": 1,
  "stats": {                    // bộ đếm trọn đời, số nguyên ≥ 0 (không tính màn Chào Sân)
    "wins": 7, "fails": 31, "near": 4, "fast": 2, "lastSecond": 1,
    "rage": 5, "spam": 1, "fooled": 9, "stubborn": 0, "special": 1
  },
  "unlocked": { "hat.cap": 1764300000000, "fail.trombone": 1764300123456 }, // id món → thời điểm mở (epoch ms)
  "equipped": { "hat": "hat.cap", "face": "face.auto", "fail": "fail.trombone", "win": "win.classic" },
  "fresh": ["fail.trombone"]    // đã mở nhưng chưa xem → chấm đỏ
}
```
Số câu bào chữa đã gặp **không** lưu lại ở đây: mỗi lần cần, game đọc trực tiếp từ Sổ bào chữa, nên không bao giờ lệch.
Danh mục món nằm trong code (`ITEMS`). Muốn thêm món mới chỉ cần thêm một dòng: id, ngăn, emoji, tên VI/EN, `need: { stat, n }`.

`binh-tinh-nao/hall/v1`
```jsonc
{
  "version": 1,
  "records": {                  // mỗi hạng mục 1 kỷ lục; hạng mục chưa có thì không có khoá
    "lastSecond": { "value": 0.08, "levelId": "03-pho-delivery", "at": 1764300000000, "ex": "k3x9a", "mode": "normal" },
    "fooled":     { "value": 9,    "levelId": "12-dont-touch",   "at": 1764301000000, "ex": "q81zz", "mode": "daily" }
  },
  "fooledBy": { "12-dont-touch": 9, "11-alarm-clock": 2 } // bộ đếm theo màn, dùng cho kỷ lục "đồ giả"
}
```
`ex` là id câu bào chữa (giống Sổ bào chữa). Câu chữ hiển thị được tra lại theo ngôn ngữ đang chọn.

Thử nhanh: `?locker` / `?hall` mở thẳng tủ đồ / phòng trưng bày.

---

## Phase 12: vòng lặp quay lại chơi

### 1. Chào Mừng Quay Lại ([ui/WelcomeCard.ts](src/ui/WelcomeCard.ts), `Game.maybeWelcome`)

> **Đã nâng cấp**: xem mục "Chào mừng quay lại v2" bên dưới (ngưỡng, 3 tầng lời chào và nút hành động mới). Phần dưới đây là bản đầu.

- **Khi nào hiện:** người chơi đã qua màn Chào Sân, vắng mặt **≥ 6 giờ**, và game đang ở menu. Thời gian vắng được tính
  từ lúc app **bị ẩn / đóng** lần cuối, không phải từ lúc mở app. Cũng áp dụng khi mở lại PWA đang chạy nền.
- Mỗi phiên chỉ hiện 1 lần. Không hiện khi đang mở link thách đấu hoặc đang có thẻ khác.
- Câu chào đổi theo khoảng vắng:

| Vắng | Ví dụ |
|---|---|
| 6 giờ – 2 ngày | *"Nghỉ xả hơi đủ chưa? Ngón tay nguội hết rồi đấy."* |
| 2 – 7 ngày | *"Tưởng bỏ cuộc luôn rồi chứ?"* |
| 7 – 30 ngày | *"Hơn một tuần! Tớ đã kịp mọc thêm một sợi tóc."* |
| > 30 ngày | *"Ơ… người quen? Hình như mình từng gặp nhau."* |

- Thẻ đưa ra **đúng 1 mục tiêu nhanh**, bấm **▶ Chơi luôn** là vào thẳng:
  1. Thử thách hôm nay, nếu chưa làm. Thẻ ghi luật troll của ngày, chuỗi 🔥 đang chờ, hoặc "chuỗi cũ đã đứt".
  2. Nếu đã làm: màn kế tiếp chưa qua.
  3. Nếu đã qua hết: "gỡ hận" màn đã hạ bạn nhiều lần nhất.
- Thử nhanh: `?away=72` giả lập vắng 72 giờ.

### 2. Nhịp Mở Khóa & Bất Ngờ ([systems/Rhythm.ts](src/systems/Rhythm.ts), [levels/special/bonus.ts](src/levels/special/bonus.ts))
Cứ 2–3 màn, **ở lần qua màn đầu tiên**, có một điều mới chen giữa hai màn:

| Sau màn | Bất ngờ | Người chơi thấy gì |
|---|---|---|
| 2 | 🔮 Câu thoại đặc biệt | *"Màn sau: "Bưng Phở Cho Ông". Cậu bé vừa xem trước và… im lặng khá lâu."* |
| 4 | 🔄 **Ngược Đời: CHẠM ĐI!** | Nút "Màn tiếp" đổi thành **"🎁 Khoan… có gì lạ lắm"** → nút "ĐỪNG CHẠM" phải chạm 12 lần |
| 6 | 🎁 Quà bất ngờ | Trên băng rôn chiến thắng: "Quà bất ngờ: 🎀 Nơ bí ẩn" (phụ kiện chỉ có qua quà) |
| 9 | 🔄 **Ngược Đời: HOẢNG LOẠN ĐI!** | Thanh "độ hoảng loạn" tự tụt, phải chạm loạn xạ cho đầy (bình tĩnh là thua) |
| 11 | 🔮 Câu thoại đặc biệt | Gợi ý về màn 12 |
| 13 | 🎁 Quà bất ngờ | Hiệu ứng thua 👻 "HÙ!" |
| 15 | 🔄 **Ngược Đời: THUA ĐI!** | Nút "THUA" chạy trốn ngón tay; phải bắt lúc nó đang thở dốc 💦 |
| 17 | 🏁 Lời kết | Dẫn sang thử thách ngày |

- Màn Ngược Đời dài 6–8 giây và **không thể thua**: hết giờ chỉ hiện "Màn thưởng không tính thua 😌".
  Không tính lần thua, không có lời bào chữa, không ảnh hưởng tiến độ. Qua được thì mở khoá 🎈 Bóng bay ngược đời.
- Mỗi bất ngờ chỉ diễn ra 1 lần, lưu ở `binh-tinh-nao/rhythm/v1 = { version: 1, seen: [2, 4, 6] }`.

### 3. Rà soát UI/UX: chống làm phiền
| Quy tắc | Áp dụng |
|---|---|
| Không bao giờ có gì đè lên lúc đang chơi | Thông báo mở khoá / kỷ lục được giữ lại tới thẻ hoặc menu kế tiếp. Bắt đầu lượt là xoá hết |
| Mỗi lúc tối đa 1 thẻ phủ (modal) | Chào mừng / Thử thách ngày / Thách đấu / Khung chia sẻ loại trừ nhau. Chào mừng chỉ 1 lần/phiên |
| Thẻ bào chữa tối đa 2 khối phụ | Ưu tiên: "Gỡ gạc ngay" → thương hại → dòng phụ. Đang có khối khác thì dòng "Lên hạng" chuyển thành toast |
| Tối đa 2 toast cùng lúc | Toast thứ 2 gộp phần còn lại: "🎁 +2 điều mới trong Tủ đồ" |
| Nút Thử lại không "cà khịa" khi thẻ đã đông | Chỉ trêu khi không có thương hại, không có gỡ gạc, không có dòng phụ |
| Lời mời cài app chờ người chơi gắn bó | Chỉ hiện sau khi qua ≥ 2 màn. Luôn là một dòng gọn ở cuối menu, không bật lên |
| Phần thưởng không đòi được chú ý ngay | Chấm đỏ "MỚI" trên nút tủ đồ, không bật thẻ riêng |

### 3 chỉ số nên theo dõi khi cho người thật chơi (đã có trong `?stats`)
1. **Tỉ lệ "Thử lại ngay"** = số lần bấm thử lại / số lần thua, kèm thời gian chờ trung bình.
   Đây là sức khoẻ của vòng lặp lõi. Mục tiêu ≥ 70–80 % và chờ dưới 2 s. Nếu tụt thì lời bào chữa đã hết vui, hoặc màn bị coi là bất công.
2. **Phễu màn + điểm bỏ cuộc**: người chơi đi tới màn mấy, và bỏ ngang (✕ / đóng app) nhiều nhất ở màn nào.
   Bảng theo từng màn đã có sẵn: tỉ lệ qua, lần thắng đầu tiên, nhãn "🔥 Quá khó / 😴 Quá nhạt".
   Muốn tìm màn đang "giết" người chơi: xem tỉ lệ người qua màn N chia cho người qua màn N−1, gom từ JSON của nhiều người thử.
3. **Tỉ lệ quay lại D1 / D7**: các phiên được chia nhóm theo khoảng vắng (<6h · 6h–2 ngày · 2–7 ngày · 7–30 ngày · >30 ngày),
   cộng thêm **tỉ lệ thẻ chào mừng được bấm chơi**. Nếu người chơi có quay lại nhưng không bấm chơi, mục tiêu gợi ý chưa đủ hấp dẫn.

Dữ liệu mới trong `binh-tinh-nao/metrics/v1`:
`returns` (đếm theo nhóm khoảng vắng), `retryMs` (tổng thời gian chờ trước khi bấm thử lại),
`welcome: { shown, played }`, và `retries` cho từng màn.
Nút "📋 Chép JSON" xuất toàn bộ để người thử gửi lại.

---

## Kiểm tra & tối ưu trên điện thoại dọc

### Lỗi phát hiện và đã sửa
| # | Lỗi | Cách phát hiện | Cách sửa |
|---|---|---|---|
| 1 | **Nhả tay ngoài nút vẫn tính là bấm.** Trên cảm ứng, `pointerup` luôn được gửi về nút ban đầu (implicit capture), nên trượt khỏi nút rồi nhả vẫn kích hoạt | Đo bằng CDP: nhả cách nút 200 px vẫn mở "Chọn màn" | `onTap` kiểm tra điểm nhả nằm trong nút (± 16 px), chỉ nhận ngón đã bắt đầu nhấn, và nghe `pointerup/cancel` ở `window` để nút không bao giờ bị kẹt |
| 2 | Chấm "●" của nút Thử thách ngày là `<em>` (inline), nên `transform` **không có tác dụng**: hiệu ứng nhấp nháy vô hình mà vẫn bắt trình duyệt tính lại style mỗi khung hình | `document.getAnimations()` + Performance metrics: tạm dừng animation thì style giảm từ 60 xuống 0,5 lần/s | `display: inline-block` + `will-change` |
| 3 | Màn 1: chữ trên nút xấu hổ (`<span>` inline) **không rung** khi "sợ" | Cùng đợt rà inline | `display: inline-block` |
| 4 | Màn 10 ghi lại `textContent` của banner **mỗi khung hình**, gây 18,5 lần layout/s | Đo theo từng màn (17 màn) | Thêm `setText` / `setTransform` / `px` ([ui/dom.ts](src/ui/dom.ts)): chỉ ghi DOM khi giá trị đổi. Áp dụng cho màn 1, 10, 11 |
| 5 | Camera ghi `transform` vào `#world-inner` mỗi khung hình, kể cả khi đứng yên | Đọc code vòng lặp | Chỉ ghi khi chuỗi transform thay đổi |
| 6 | Lớp troll UI gọi `querySelectorAll` + `getBoundingClientRect` cho mọi nút **mỗi khung hình** | Đọc code + đo layout | Bỏ qua hoàn toàn khi không có ngón tay gần, không áp lực thời gian, không đang "cà khịa" |
| 7 | Hiệu ứng phát sáng của "⚡ Gỡ gạc ngay" và thẻ màn "nhọ" animate `box-shadow`, nên **vẽ lại mỗi khung hình** | Danh sách keyframes không phải transform/opacity | Bóng đặt tĩnh trên `::before`/`::after`, chỉ animate `opacity`/`transform` |
| 8 | 7 nút nhỏ hơn 44 px (VI/EN 35, 🔊/📳 41, "🎯 Có mã" 35, ✕ cài app 33, 📊 33, 🔊 HUD 39) | Đo kích thước + `elementFromPoint` ở ngoài mép nút | Vùng chạm vô hình bằng `::before` (giữ nguyên giao diện), `min-width`/`min-height`. Tất cả nút chính giờ ≥ 44 px |
| 9 | Ảnh trong khung chia sẻ dùng `46vh` | grep `vh` | `46dvh` (giữ `vh` làm dự phòng) |

**Đã kiểm tra và không có lỗi:**
- **Rò rỉ:** 30 lần thử lại liên tục mà số listener không đổi, giọng audio về 0, luôn chỉ 1 màn được mount.
- **Tab ẩn:** game tự tạm dừng, AudioContext bị suspend.
- **Đa chạm:** ngón thứ 2 bị bỏ qua; ngón bị huỷ (`pointercancel`) thì giải phóng trạng thái "giữ".
- **Bố cục:** không tràn ngang, không cắt chữ ở 8 kích thước, từ 320×568 tới 430×932.
- **Safe area:** giả lập tai thỏ 59 px + thanh home 34 px (`Emulation.setSafeAreaInsetsOverride`) thì vùng chơi nằm gọn giữa hai vùng đó.

**Thiết kế viewport:** game không dùng `100vh`.
- `#app` là `position: fixed`, bốn cạnh bằng `env(safe-area-inset-*)`, nên luôn khớp vùng nhìn thấy thật (giống `dvh`, mà trừ sẵn tai thỏ / thanh home).
- JS đọc `#app.clientHeight` (cập nhật cả khi `visualViewport` đổi), rồi tính chiều cao ảo H trong khoảng 600–800. Bố cục lấy H làm chuẩn, nên không có gì bị đẩy ra ngoài.

**Không áp dụng:** game không dùng React (DOM + Canvas thuần), nên không có chuyện re-render.
Phần tương đương đã xử lý là "ghi DOM thừa mỗi khung hình" (lỗi 4–6). Trạng thái tần suất cao (vị trí, thời gian) nằm trong JS và vẽ lên canvas.

**Giới hạn không sửa được bằng web:** cử chỉ vuốt mép để "Quay lại" trên iOS Safari và thanh điều hướng Android không chặn được.
Game xử lý an toàn: `pointercancel` / `blur` → nhả ngón, tự tạm dừng khi bị ẩn.

### Bảng debug trên điện thoại ([ui/DebugOverlay.ts](src/ui/DebugOverlay.ts))
- **Cách bật:**
  - Thêm `?debug` vào URL.
  - Hoặc **không cần URL:** chạm nhanh 5 lần vào tên game → bảng "Thống kê nội bộ" → **🐞 Debug overlay: ON**. Cài đặt được nhớ trên máy đó, nên vẫn dùng được trong PWA đã cài.
- **Hiển thị** (4 lần/giây, không bao giờ chặn cú chạm):
  - FPS, khung hình tệ nhất, long tasks, DPR của canvas
  - Trạng thái state machine / pha chơi / chế độ / màn
  - Viewport thật: inner, visualViewport (kèm mức zoom), screen, dọc/ngang, standalone hay trình duyệt
  - **Safe area T/R/B/L**, kích thước stage, H ảo, tỉ lệ scale
  - **Cú chạm cuối:** loại sự kiện, ngón #, toạ độ CSS → toạ độ ảo, phần tử nhận, cách đây bao lâu, số ngón đang chạm, bộ đếm down/up/cancel
  - Trạng thái audio + số giọng đang phát, heap JS
- Một vòng tròn hồng loé lên đúng chỗ ngón tay chạm, để kiểm tra lỗi "chạm mà không ăn".
- Có thể dùng kèm `?perf` (đo hiệu năng) và `?touch` (soi từng ngón).

### Kiểm tra trên Chrome DevTools
1. `npm run dev` → mở `http://localhost:5173/?debug` → F12 → **Toggle device toolbar** (Ctrl+Shift+M).
2. Chọn máy (iPhone 14 Pro, Pixel 7, Galaxy S20…) hoặc nhập 360×740, 430×932. Chọn **Dimensions: Responsive** và kéo chiều cao để thử thanh địa chỉ co giãn.
3. ⋮ → **Show device frame** + chọn máy có tai thỏ để thấy safe area. Hoặc trong console của trang DevTools, giả lập tai thỏ bằng CDP: `Emulation.setSafeAreaInsetsOverride`.
4. Tab **Rendering**:
   - **Paint flashing**: lúc đứng yên, gần như không có gì nhấp nháy xanh, trừ canvas.
   - **Layout shift regions**
   - **Frame rendering stats**: xem FPS.
5. Tab **Performance**: ghi 5 giây khi đang chơi và khi bấm "Thử lại ngay" liên tục, với **CPU 4× slowdown**. Kiểm tra: không có "Recalculate Style"/"Layout" lặp mỗi khung hình, và không có long task > 50 ms.
6. Tab **Memory → Heap snapshot**: chụp trước và sau 20 lần thử lại; số node / listener không được tăng dần.
7. Mô phỏng chạm: device toolbar đã giả lập touch. Thử nhấn giữ nút rồi trượt ra ngoài và nhả: không được kích hoạt.

### Kiểm tra trên điện thoại thật
- **Cùng mạng Wi-Fi (LAN):**
  1. Chạy `npm run dev` (đã có `--host`). Vite in ra `Network: http://192.168.x.x:5173`.
  2. Mở địa chỉ đó trên điện thoại, thêm `?debug`.
  3. Nếu không vào được: mở cổng 5173 trong Windows Firewall (Private network).
  4. Lưu ý: qua HTTP thường thì Service Worker, cài PWA, clipboard và Web Share bị hạn chế. Để thử các phần đó, dùng tunnel hoặc bản build HTTPS.
- **Tunnel HTTPS:** `npx cloudflared tunnel --url http://localhost:5173`, hoặc `ngrok http 5173`.
  Có link https dùng được trên mọi máy, nên test được cài PWA, chia sẻ và `?c=` thách đấu qua Zalo/Messenger.
- **Bản build:**
  1. `npm run build && npm run preview -- --host` (cổng 4173), hoặc kéo thư mục `dist/` lên Netlify Drop / Cloudflare Pages / GitHub Pages.
  2. Chỉ bản build mới đo đúng hiệu năng thật (bản dev chưa tối ưu).
- **Soi từ máy tính khi cần:**
  - Android: USB debugging → Chrome máy tính mở `chrome://inspect` → **Inspect**.
  - iPhone: Cài đặt → Safari → Nâng cao → **Web Inspector**, cắm cáp → Safari trên Mac → Develop.
- **Bộ kiểm tra tay** (bật `?debug`):
  1. Xoay ngang → thấy màn "xoay dọc" và game tạm dừng. Xoay lại → chơi tiếp.
  2. Vuốt xuống từ đầu màn hình: không được reload (pull-to-refresh).
  3. Nhấn đúp: không zoom (vv ×1.00). Nhấn giữ chữ: không hiện menu chọn văn bản.
  4. Ở màn cần giữ (màn 10): giữ ngón, kéo thông báo hệ thống xuống → "cancel" tăng 1, game không kẹt trạng thái giữ.
  5. Hai ngón cùng lúc: "fingers 2", game chỉ theo ngón đầu.
  6. Ở thẻ thua: bấm "Thử lại ngay" thật nhanh 10 lần liên tục, FPS phải ổn định.
  7. Khoá màn hình rồi mở lại: game đang tạm dừng, âm thanh không phát trong nền.
  8. Mở PWA đã cài trên máy có tai thỏ: "safe T/R/B/L" khác 0, nút ✕ và 🔊 không bị che.

---

## Chơi một tay & phản hồi tức thì

### Vị trí nút theo vùng ngón cái
Đo tâm nút theo % chiều cao màn hình (🟢 dễ với ≥ 58 %, 🟡 phải duỗi 38–58 %, 🔴 khó < 38 %), trên 360×640 → 430×932:

| Màn hình | Nút | Trước | Sau |
|---|---|---|---|
| Menu | ▶ **CHƠI** (dùng nhiều nhất) | 🟡 53–59 % (nút đầu tiên) | 🟢 **86–88 %**: nút to nằm thấp nhất, đúng chỗ ngón cái |
| Menu | Thử thách ngày / Chọn màn / Tủ đồ | 🟢 63–83 % | 🟢 59–79 % (xếp phía trên nút Chơi) |
| Chọn màn | ‹ Quay lại | 🔴 4–5 % (góc trên trái) | 🟢 **94–95 %**: thanh to ở đáy |
| Chọn màn | Màn cần chơi tiếp | 🟢 88 % … **ra ngoài màn hình (107 %)** trên máy 16:9 | 🟢 59–66 %: tự cuộn tới |
| Sổ bào chữa, Tủ đồ | ‹ Quay lại | 🔴 4–5 % | 🟢 95 % |
| Thẻ thua | ⚡ Thử lại ngay | 🟢 69–72 % | giữ nguyên (đã tối ưu từ trước) |
| Thẻ thắng | Màn tiếp ▶ | 🟢 83–86 % | giữ nguyên |

**Cố ý để ở trên:**
- ✕ thoát màn và 🔊 trong HUD: thoát là thao tác hiếm, để xa thì tránh bấm nhầm giữa lúc đang chơi căng thẳng.
  Nút ✕ còn "né" ngón tay theo đúng chất troll.
- Tiêu đề màn hình.

Vùng tương tác bên trong các màn chơi giữ nguyên thiết kế từng màn.

### Phản hồi tức thì
- **Nút lún xuống ngay frame đầu tiên:** lớp `.pressing` được gắn trong chính sự kiện `pointerdown`, nên không có transition lúc nhấn (chỉ có lúc nhả, 0,14 s nảy lại).
  Dùng thuộc tính `scale` riêng nên cộng dồn được với `transform` sẵn có (nhịp đập, né troll) thay vì đè lên nhau.
  Nhả tay, huỷ chạm hay chuyển app thì đều tự bỏ lớp này.
  Không dùng `:active` vì iOS Safari không kích hoạt nó ổn định, và nút "Thử lại" đổi màn ngay khi nhấn nên `:active` không kịp hiện.
- **Chạm vào vùng chơi** (không phải nút): hiện một vòng gợn nhạt tại chỗ chạm, ngay khung hình sau. Vòng này chạy theo thời gian thật nên vẫn nhanh khi đang tua chậm. Tắt bằng `?fx=off`.
- **Rung** ([core/Haptics.ts](src/core/Haptics.ts)): luôn kiểm tra `typeof navigator.vibrate === 'function'` và bọc `try/catch`. iOS không có API rung nên bị bỏ qua êm.

| Khoảnh khắc | Kiểu rung |
|---|---|
| Bấm nút giao diện | chạm nhẹ 8 ms |
| **Mắc bẫy / bấm nhầm đồ troll** (nút giả, banner giả, cái bóng, chạm khi không được chạm…) | "cười khúc khích" 10-30-10-30-10-30-40 |
| **Thua sát nút** | ngắt quãng rồi rung dài 15-40-15-40-120 |
| Thua thường | 40-50-70 |
| **Qua màn** | 20-40-20-40-60 |

**🔇 tắt âm thanh = im lặng hoàn toàn, tắt luôn cả rung**: áp dụng cả với nút 🔊 trong HUD, và mọi rung đang dở bị dừng ngay.
Nút 📳 ở menu vẫn tắt riêng phần rung, và hiện mờ khi đang tắt tiếng.

### Vòng chơi lại nhanh: reset 100 %
Mỗi lần "Thử lại ngay", game dựng màn mới hoàn toàn (`create()` lại từ đầu) và dọn sạch mọi thứ còn sót:
- **Hiệu ứng:** tua chậm, camera zoom, giật khung, chữ "SUÝT!!!", mặt choáng, hạt, chữ bay, vòng gợn, rung màn hình.
- **Thời gian và âm thanh:** bộ hẹn giờ `later()`, âm thanh đang ngân (đổi bus âm), rung đang chạy (`vibrate(0)`).
- **Điều khiển:** ngón tay đang giữ từ lượt trước (bị bỏ qua), trạng thái nhấn của nút, các nút troll đang "nói" hoặc lệch chỗ (mới thêm `troll.calm()`).
- **Giao diện:** toast, khung chia sẻ, luật troll của ngày (được áp lại đúng chế độ).

**Kiểm tra tự động:** 12 lần thử lại nhanh nhất có thể (235 ms sau khi thẻ hiện), xen kẽ 3 kiểu thua: thua ngay, thua sát nút có tua chậm, mắc bẫy.
- Sau mỗi lần, trạng thái nội bộ (`__dev.snap()` với `?perf`) được so với một lần mở màn mới tinh: tốc độ thời gian, camera, hiệu ứng, bộ đếm giờ, các lớp phủ, nút troll, toast, số màn đang mount.
- Kết quả **trùng khớp cả 12 lần**. Từ lúc chạm "Thử lại" tới lúc chơi được ≈ 0,3 s.
- Ngoại lệ duy nhất là cố ý: thua ≥ 3 lần thì nút ✕ có 50 % khả năng trêu "Bỏ cuộc à? 😏" ngay đầu lượt mới.

### Cách test trên điện thoại
1. Mở bằng `?debug` (hoặc bật trong bảng thống kê ẩn), cầm máy **bằng một tay**.
2. **Menu:** ngón cái phải với tới ▶ CHƠI mà không cần đổi tư thế. Vào "Chọn màn": màn cần chơi tiếp nằm nửa dưới, "‹ Quay lại" ở đáy.
3. Nhấn giữ một nút bất kỳ: nút phải lún ngay lúc chạm. Trượt tay ra ngoài rồi nhả: nút nảy lại và **không** kích hoạt.
4. Vào **màn 12**, chạm ngay: rung "cười khúc khích". Chờ tới ~11 giây rồi chạm: tua chậm + rung dài.
   Ngay khi thẻ hiện, bấm "Thử lại" liên tục 10 lần. Mỗi lượt mới phải: thanh thời gian đầy, không zoom, không chữ "SUÝT", không mặt choáng, nút ✕ đứng yên, không toast.
   Trên bảng debug: `state playing/live`, `fingers 0`.
5. Bấm 🔊 trong HUD để tắt tiếng, rồi thua: không rung. Bật lại: có rung.
6. Ở các màn kéo/giữ (màn 3, 10): đang giữ thì vuốt thanh thông báo xuống. Lượt chơi không bị kẹt, chữ "cancel" trên bảng debug tăng lên.

---

## Gói 10 màn mẫu (màn 18–27)

Thêm **sau** 17 màn cũ (không đổi id cũ), để tiến độ, mã thách đấu, thử thách ngày và kỷ lục nhọ đã lưu đều còn nguyên.
Mỗi màn là một thư mục `levels/NN-ten/index.ts`. `LevelRegistry` tự tìm và sắp theo id. Thông số, mức nới tay và câu thương hại nằm trong [levels/balance.ts](src/levels/balance.ts).
Lời bào chữa VI/EN nằm trong [data/excuses.ts](src/data/excuses.ts): mỗi màn ≥ 4 câu, kèm 1 câu dành riêng cho lúc thua sát nút.

| # | Thư mục (key) | Giờ | Thắng | Thua | Suýt thắng (closeness) |
|---|---|---|---|---|---|
| 18 | `18-polite-door` | 10 s | Vuốt KÉO cửa xuống một mạch | Đẩy 5 lần → cửa đập vào mặt (`door.push`) · hết giờ | độ mở cửa tốt nhất |
| 19 | `19-skip-ad` | 12 s | Chạm dấu × thật 3 lần (né 2 lần) | ✕ góc 2 lần → QC toàn màn hình (`ad.grow`) · hết giờ | 0,85 sau 2 lần né |
| 20 | `20-boss-watch` | 15 s | Giữ để đi tới cửa thoát hiểm | Đi khi sếp mở mắt (`boss.caught`, `boss.double`) · đứng im ≥ 4 s → hắt xì (`boss.sneeze`) | quãng đường đã đi |
| 21 | `21-bubble-tea` | 15 s | Đi hết 20 m không đổ | Nghiêng quá 35° (`tea.spill`, `tea.pearls`, `tea.smug`) | quãng đường |
| 22 | `22-elevator` | 10 s | Bấm 18 | 81 (`elevator.81`, **0,9**) · nút ĐÓNG · tầng khác · cửa đóng | 81 = suýt |
| 23 | `23-battery` | 12 s | Thử ≥ 2 lần, lật đầu sạc rồi cắm | Bấm OK tắt nguồn (`battery.ok`) · sập nguồn | 0,92 nếu đã đủ lần thử + đã lật |
| 24 | `24-group-photo` | 15 s | Vuốt tắt flash, chụp lúc không ai chớp mắt | Chụp khi bật flash (`photo.flash`) · có người chớp (`photo.blink`) | số người mở mắt / 4 |
| 25 | `25-crush-text` | 14 s | Huỷ Gửi, chọn "cậu" trên thanh gợi ý (khoá chữ), rồi Gửi | Gửi chữ bị tự sửa (`text.autocorrect`, 0,9) | 0,9 khi gửi sai |
| 26 | `26-runaway-flag` | 15 s | Đứng yên chờ cờ quay lại, rồi chạm nhanh 4 cái | Hết giờ (`flag.slow`) | khoảng cách đã thu hẹp |
| 27 | `27-final-cup` | 15 s | Giữ 3 s; ở 99 % một ngón giữ, ngón kia gạt đồ rơi | Đồ rơi đập cúp (`final.cup`, 0,99) · bấm HỦY (`final.cancel`) | 0,99 |

**Gợi ý:** mỗi màn có 3 dòng `hints` và 3 câu thương hại châm biếm trong `balance.ts`. Thua liên tiếp 3 / 5 / 8 lần thì cậu bé lần lượt "thì thầm".
Mỗi bậc thương hại cũng nới nhẹ đúng điểm khó của màn (ví dụ: tầm chạm rộng hơn, thời gian phản ứng dài hơn).

**Mở rộng engine an toàn:** `LevelContext.onTouch(evt, (p, id) => …)` theo dõi **mọi ngón**, kèm `ctx.multiTouch`.
Hai trường này là phần bổ sung, nên 17 màn cũ không phải sửa.
Có thể yên tâm khi dùng: lớp `Input` tự nhả mọi ngón khi app bị ẩn hoặc mất focus, và quên hết ngón tay cũ khi bắt đầu lượt mới.

**Cân bằng đã kiểm chứng:**
- **Màn 21:** mô phỏng 2000 lượt. Người phản ứng 0,25 s, chạm tối đa 6 lần/s thì thắng ≈ 85 %. Phản ứng 0,3 s thì ≈ 64 %. Không chạm thì luôn thua.
- **Màn 26:** chờ rồi chạm dồn 4–8 lần/s thì bắt được cờ. Chạm liên tục ở mọi tốc độ thì luôn thua (đúng chủ đích "càng đuổi càng chạy").
- **Cả 10 màn** đều có bài test tự chơi: lời giải đúng thì thắng, mỗi bẫy thua với đúng nhãn, và "Thử lại ngay" đưa màn về trạng thái ban đầu.

---

## Gói màn mẫu, phần 2: học đường & đời sống (màn 28–37 = màn 11–20 của gói)

Nối tiếp sau gói 18–27. Tiến độ, mã thách đấu, thử thách ngày và kỷ lục nhọ cũ vẫn còn nguyên.

| Màn gói | Thư mục (key) | Giờ | Thắng | Thua (tag) | Suýt thắng |
|---|---|---|---|---|---|
| 11 | `28-raise-hand` | 12 s | Giơ tay lúc cô viết bảng, hạ nửa chừng khi cô sắp quay lại, đủ 2,4 s là được đi | Tay giơ cao khi cô nhìn lớp (`hand.called`) | đã được "nghe" ≥ 85 % |
| 12 | `29-hide-draft` | 13 s | Kéo vở vào ngăn **từ từ**, đè góc giấy tới khi giám thị đi qua | Giật mạnh → rách (`draft.rip`) · góc lòi ra lúc giám thị đi qua (`draft.seen`) | vở đã vào, chỉ lộ cái góc |
| 13 | `30-school-bell` | 12 s | Bấm khi kim **đứng hẳn** trên vạch 45:00 | Sớm (`bell.early`) · tin cú "nhảy vạch giả" (`bell.fake`) · muộn | cú nhảy giả (0,96) |
| 14 | `31-lunch-box` | 14 s | Hé nắp **2 lần** (mỗi lần chỉ xả được một phần hơi), rồi nhấc hẳn | Nhấc ngay (`lunch.rush`) · nhấc khi còn nóng (`lunch.burn`) | đồng hồ hơi sát vùng xanh |
| 15 | `32-sticky-rice-queue` | 15 s | NHẤN GIỮ "Giữ chỗ" khi bị xin chen (được nhường tối đa 2 lần) | Nhường lần 3 (kể cả im lặng) → xuống cuối hàng, hết xôi (`queue.yield`) | lần nhường thứ 3 đúng lúc sắp tới lượt |
| 16 | `33-nail-clip` | 12 s | Chạm nhanh khi vạch nằm trên phần trắng, 3 móng, móng sau ngắn hơn | Cắt vào thịt (`nail.ouch`); giữ lâu thì kềm xoay ngược | xong 2 móng, móng 3 lẹm mép |
| 17 | `34-fold-blanket` | 14 s | Vuốt 4 góc vào giữa, góc cuối vuốt nhẹ | Hết giờ (`blanket.slow` / `blanket.pop`); góc 4 vuốt mạnh → bung hết | chỉ thiếu góc cuối |
| 18 | `35-qr-pay` | 13 s | Giữ "Xác nhận", bình tĩnh qua 1,5 s "đang dò sóng" | Bấm "Thử lại" hoặc chạm loạn ≥ 2 lần (`pay.cancel`) | huỷ ở 90 % |
| 19 | `36-what-to-eat` | 14 s | Chọn món theo tin nhắn **mới nhất**, chốt liền tay | Chốt món không ai muốn (`food.wrong`) · món vừa bị đổi (`food.late`) | đổi ý < 0,5 s trước khi chốt |
| 20 | `37-snooze-alarm` | 12 s | Vuốt nút tròn theo mũi tên (chiều đổi theo lượt) | Chạm "Báo lại +5 phút" (`alarm.snooze`) · ngủ quên (`alarm.late`) | đã vuốt ≥ 80 % rồi buông |

Test: `npm test` chạy **562 test** trong khoảng 2 s, gồm 3 file:
- `registry.test.ts` kiểm tra đủ 20 màn của gói và lời bào chữa / gợi ý / reset của từng màn.
- `levels-gameplay.test.ts` cho màn 1–10 của gói.
- `levels-gameplay-part2.test.ts` cho màn 11–20 của gói.

---

## Màn BOSS: "Bài Kiểm Tra Tổng Hợp Không Báo Trước" (màn 38 = màn 21 của gói)

Thư mục `38-boss-gauntlet`, 20 giây, 4 pha. **Mỗi pha có 5 giây riêng**, tính từ lúc pha bắt đầu, nên tổng không bao giờ vượt 20 s.
Xong pha sớm thì sang pha mới ngay. Mỗi lần đổi luật đều có viền màn hình nháy màu kèm chữ "PHA n/4", và thanh tiêu đề pha (nằm dưới HUD) luôn hiện tên pha.

| Pha | Luật thật | Bẫy → thua |
|---|---|---|
| 1 · Cánh Cửa Đảo Chiều | Biển "KÉO" nói thật, nhưng tay nắm là cần gạt: **vuốt ngang →** | Kéo thẳng / đẩy / vuốt ← thì cửa kẹt 0,6 s; sai lần 2 là thua (`gauntlet.p1.wrongway`) |
| 2 · Nút Đóng & Độ Trễ | Chạm [X] lúc nó **còn là X** (cứ 0,6 s lại lật thành +), hoặc dòng "Bỏ qua" | Chạm + (`p2.plus`) · [ĐỒNG Ý] = mất 3 s nghe giảng, hết giờ thì thua (`p2.agree`) · trễ (`p2.late`) |
| 3 · Ánh Mắt Xuyên Tường | **Đảo luật**: mắt MỞ thì đi, mắt NHẮM (đang nghe) thì đứng im | Bước khi mắt nhắm (`p3.caught`) · đứng im 2,5 s → hắt xì (`p3.sneeze`) |
| 4 · Nút Chốt 99.9% | Nút chạy tới 99 % → hiện "HỦY NỘP BÀI" 0,8 s → quay lại "NỘP BÀI": **chạm khi đã ổn định** | Chạm lúc "HỦY" (`p4.cancel`) · hết giờ (`p4.late`): cả hai đều tính là **suýt thắng** |

- **Suýt thắng:** thua ở pha 4, hoặc thua khi còn dưới 1,5 s. Màn này đặt `effects.nearMiss.almostSeconds = 1.5`; các màn khác giữ mặc định 1 s.
- **Test:** [tests/level-boss.test.ts](tests/level-boss.test.ts), 108 test × 5 seed. Toàn bộ dự án: `npm test` → 676 test.

---

## Hai màn cuối hành trình (màn 39–40 = màn 22–23 của gói)

| Màn gói | Thư mục (key) | Giờ | Thắng | Thua (tag) | Suýt thắng |
|---|---|---|---|---|---|
| 22 | `39-paradox-cup` | 22 s | Giữ **từng nhịp ngắn** đi tới cuối hành lang (cúp ở 62 % là hàng nhái), rồi **vuốt nhẹ** dây thả cúp thật xuống | Chạm nút giả "↻ Thử lại ngay?" hiện ở 4 s cuối (`paradox.quit`) · hết giờ (`paradox.slow` / `paradox.stretch`) | 15 % cuối hành lang, hoặc còn dưới 2 s (`almostSeconds: 2`) |
| 23 | `40-grand-finale` | 25 s | **Vuốt** bảng hỏi bay đi → "Bỏ qua & nhận cúp" → **giữ** NHẬN CÚP tới 100 % → màn hình "Error 404" giả → **chạm mặt cậu bé** (búng trán) | Trả lời CÓ / KHÔNG (`finale.yes` / `finale.no`) · bấm nút trên màn hình lỗi (`finale.error`) · hết giờ | đã qua thử thách 1 và thanh nhận cúp > 75 % |

**Chi tiết:**
- **Màn 22:** giữ tay quá 0,8 s một lần thì hành lang **dài ra** thay vì đi tiếp. Giật dây quá mạnh, hoặc buông giữa chừng, thì cúp bật lên lại. Ngón tay đã đặt sẵn ở chỗ nút bẫy trước khi nó hiện ra thì **không** tính là chạm.
- **Màn 23:** vuốt bảng hỏi chưa đủ xa thì nó bật về chỗ cũ. Trong 1,2 s đầu của màn hình lỗi, mọi cú chạm bị bỏ qua (máy "đang tải").
- **Màn 23 là màn cuối của game:** thắng thì hiện dòng kết "Hết 40 màn!" và mở khoá phụ kiện **🏆 Cúp Bình Tĩnh** trong Tủ đồ.
- **Test:** [tests/level-finale.test.ts](tests/level-finale.test.ts), 102 test × 5 seed. Toàn bộ dự án: `npm test` → **790 test**.

---

## Kho 80 câu bào chữa & danh hiệu "Báo Thủ"

### Kho thoại chung ([data/excuseBank.ts](src/data/excuseBank.ts))
- 80 câu `{ id: 'eb01'…'eb80', text, en, tags, tier }`.
- **5 ngữ cảnh chung** (mỗi ngữ cảnh ≥ 10 câu, một số câu thuộc 2 ngữ cảnh): `reverse_input` (bấm bẫy, làm ngược), `timeout_near_miss` (hết giờ, thua sát nút), `physics_fail` (đổ, ngã), `caught_sneak` (bị bắt quả tang), `confused_rule` (lú luật).
- **4 nhóm ưu tiên** (chỉ dùng cho đúng tình huống, không bao giờ làm câu chung). Thứ tự ưu tiên khi nhiều nhóm cùng khớp: `near_miss` → `multi_phase_boss` → `bait_trap` → `timing_rhythm`:
  - `near_miss`: `eb51`–`eb57`, 7 câu, tier `close`, ví dụ "99% rồi, đoạn còn lại chỉ là thủ tục hành chính thôi…";
  - `bait_trap`: `eb58`–`eb65`, 8 câu, ví dụ "Tưởng nút mồi là cú lừa cấp 1, ai ngờ là cú lừa lồng trong cú lừa.";
  - `multi_phase_boss`: `eb66`–`eb72`, 7 câu, cho 3 màn boss nhiều pha (38, 39, 40), ví dụ "Qua 2 pha đầu dễ như ăn kẹo, pha 3 tự dưng boss đổi luật như đổi mood!";
  - `timing_rhythm`: `eb73`–`eb80`, 8 câu, cho các màn canh giờ / giữ nhịp, ví dụ "Nhịp đếm của game lệch 0.1 giây so với nhịp đập của trái tim tôi!".
- Mỗi câu cũng là một `Excuse` với tag `'bank'`, nên Sổ bào chữa, thẻ chia sẻ và chip đánh giá dùng được ngay. Sổ đếm trên `ALL_EXCUSES` (thoại riêng + kho chung = 329 câu).

### Chọn thoại ([systems/ExcuseSelector.ts](src/systems/ExcuseSelector.ts))
1. **Ngữ cảnh:** `lossContexts(tag, near)` ánh xạ tag thua (vd. `paradox.quit`) sang ngữ cảnh. Thua sát nút luôn thêm `timeout_near_miss`. Tag lạ rơi về `confused_rule`.
2. **Trộn nguồn:** thoại riêng của màn đúng tier 50%, kho chung 40%, câu chung "any" 10%. Khi thua sát nút, kho chung ưu tiên câu gắn `timeout_near_miss`, còn thoại riêng dùng tier `close`.
3. **Chống lặp:** trong nguồn đã chọn, tránh 5 câu gần nhất khi còn câu mới. Không bao giờ nói cùng một câu hai lần liền (nguồn chỉ còn đúng câu vừa nói thì bị bỏ qua).
4. **Sưu tầm:** 60% số lần ưu tiên câu chưa có trong Sổ. Id đã gặp (`ExcuseDex.unlockedIds`) được lưu ở `binh-tinh-nao/dex/v1`; câu kho chung giữ id `ebNN`.
5. **Nhóm ưu tiên:**
   - Thua sát nút (`judgeLoss` → `near`) thêm ngữ cảnh `near_miss`. Thua vì nút giả / mồi / bẫy (`FOOLED_TAG` của Hall of Fame, hoặc tag có `trap`/`bait`/`decoy`/`fake`) thêm `bait_trap`.
   - **Theo loại màn:** `Game` truyền `{ id, mechanic }` của màn vào `ExcuseSystem.pick(…, level)`.
     - `multi_phase_boss`: màn `38-boss-gauntlet`, `39-paradox-cup`, `40-grand-finale`, hoặc tag `gauntlet.*` / `paradox.*` / `finale.*`. Màn 20 "Sếp nhìn" chỉ có một luật nên tính là màn nhịp.
     - `timing_rhythm`: màn có mechanic `timing` (02, 08, 13, 20, 28, 30, 33), hoặc tag của chúng (`timing.*`, `boss.*`, `hand.*`, `bell.*`, `nail.*`, `pour.*`), cộng `paradox.stretch`. Một lượt `time.out` ở màn **không** phải nhịp/canh giờ thì không tính.
   - Khi câu được chọn **không** phải thoại riêng của màn (phần 50 % đó giữ "giọng" màn và để Sổ sưu tầm được đủ), câu lấy từ nhóm ưu tiên trước: `near_miss` rồi `bait_trap`, chỉ những câu không vừa nói gần đây.
   - Khi nhóm vừa dùng hết thì chuyển sang nhóm khớp tiếp theo, rồi mới tới kho chung.
   - Các kiểu thua khác dùng đúng chuỗi số ngẫu nhiên như trước, nên kết quả cũ không đổi.

### 8 danh hiệu ([systems/Titles.ts](src/systems/Titles.ts))
| # | Danh hiệu | Điều kiện (`TITLE_AT`) |
|---|---|---|
| 1 | 🐣 Tập Sự Cà Nhắc | thua lần đầu (`totalFails ≥ 1`) |
| 2 | 😱 Chuyên Gia Suýt Thắng | `nearMissCount ≥ 3` |
| 3 | 🔴 Nạn Nhân Của Nút Bấm | `trappedButtonCount ≥ 3` (thua do tag bẫy, `FOOLED_TAG`) |
| 4 | 🔮 Báo Thủ Hệ Tâm Linh | `maxConsecutiveFailsOnLevel ≥ 5` |
| 5 | 🗣️ Vua Bào Chữa Không Nghỉ | `unlockedExcuseCount ≥ 15` |
| 6 | ⚔️ Chiến Thần Gỡ Gạc | `retryStreakWins ≥ 3` (thắng ở lượt bắt đầu bằng nút Thử lại) |
| 7 | 🙃 Kẻ Phản Kháng Quy Luật | `clearedTwistLevels ≥ 3` (màn 12, 18, 19, 20, 37, 38, 39, 40, cộng số vòng bonus đã thắng) |
| 8 | 👑 Huyền Thoại Bình Tĩnh Giả Tạo | `completedFinale` (qua màn 40, hoặc chuỗi Thử thách mỗi ngày ≥ 7) |

- **`evaluateTitles(stats, prev)`** là hàm thuần: danh hiệu sở hữu = danh hiệu cũ ∪ danh hiệu đủ điều kiện. Nó **không bao giờ thu hồi**, kể cả khi reset màn hay số liệu giảm. Danh hiệu đang dùng là danh hiệu hạng cao nhất, trừ khi người chơi tự chọn trong Tủ đồ → Trưng bày.
- **`TitleStore`** lưu ở `binh-tinh-nao/titles/v1`: `{ unlocked, active, pinned, retryWins, maxStreak }`, có sanitize.
- **`collectTitleStats`** lấy số liệu từ các kho sẵn có (Locker, Progress, ExcuseDex, Hall of Fame, Daily), nên không đếm trùng.
- **Hiển thị:**
  - toast "🏅 Danh hiệu mới" (đứng đầu hàng toast);
  - chip nhỏ dưới tagline ở menu (chạm để mở Tủ đồ);
  - icon + tên trên dòng meta nhỏ của thẻ bào chữa, không che nút;
  - danh sách 8 danh hiệu trong tab Trưng bày.
- **Test:** [tests/excuses-and-titles.test.ts](tests/excuses-and-titles.test.ts) gồm 59 test. Toàn bộ dự án: `npm test` → **849 test**.

## Âm thanh tổng hợp & rung theo từng cú lừa

### Kiến trúc
- **[SoundFXEngine](src/core/SoundFX.ts)** (tên cũ `SoundFX` vẫn dùng được) dựng mọi âm bằng `OscillatorNode`, `GainNode` (envelope), `BiquadFilterNode` và noise buffer 1 s. Không có file âm thanh nào.
  - **Mở khóa trên mobile:** `attachUnlock(window)` nghe `pointerdown`, `touchstart`, `touchend`, `click`, `keydown` đầu tiên. Engine tạo và `resume()` AudioContext ngay trong cú chạm, phát 1 mẫu âm im lặng (mẹo "warm-up" của iOS), rồi tự gỡ listener khi context đã chạy.
  - **iOS `interrupted`** (cuộc gọi, Siri): âm đang gọi bị bỏ, engine xin resume và âm kế tiếp phát bình thường.
  - **Restart nhanh:** `newScene()`/`stopAll()` tắt dần bus của lượt cũ trong khoảng 10 ms rồi ngắt kết nối. Tối đa 32 voice cùng lúc; voice kết thúc thì gỡ hết node.
  - **Tách khỏi gameplay:** engine dùng PRNG riêng, **không bao giờ gọi `Math.random`**, nên âm thanh không làm lệch độ ngẫu nhiên của màn hay của test có seed.
  - **Kiểm thử:** `AudioContext` tiêm được (`null` = không có Web Audio, mọi lời gọi thành no-op). `history` và `dropped` cho biết âm nào thật sự được phát.
- **[HapticEngine](src/core/Haptics.ts)** (tên cũ `Haptics`) kiểm tra `typeof navigator.vibrate === 'function'` và bọc mọi lời gọi trong `try/catch`.
  - Rung yếu không cắt ngang rung mạnh đang chạy; cùng một mẫu không lặp trong 120 ms.
  - Công tắc 📳 (`enabled`) và 🔇 (`silenced`) lưu trong `localStorage` (`binh-tinh-nao/progress/v2`: `haptics`, `muted`).
- **[Feedback](src/core/Feedback.ts):** `cue(name)` phát âm + rung tương ứng. Các màn gọi `ctx.cue(...)` đúng lúc cú lừa xảy ra.
  - Khi thua, engine gọi `feedback.loss(tag, near, fooled)` theo **ngữ cảnh thua** (cùng `lossContexts` của hệ thoại): phát tiếng cú lừa trước (bỏ qua nếu màn vừa tự phát trong 250 ms), rồi tiếng thua trễ 0,28 s để hai tiếng không chồng nhau.

### Bảng ánh xạ
| Cue | Âm Web Audio | Rung | Khi nào |
|---|---|---|---|
| `tap_ui` | click vuông 35 ms, phát ngay | `light_tap` 10 ms | mọi nút giao diện |
| `reverse_trap` | "boing" lên rồi dội ngược + 1 nốt lệch nhịp | `trap_punish` [25,30,25] | làm ngược, bấm nút bẫy hoặc nút giả |
| `dodge_button` | tiếng "vút" (noise bandpass) + sine vọt lên | `light_tap` | nút hoặc con muỗi né ngón tay |
| `caught_sneak` | tiếng "giật mình" rồi cao độ rớt nhanh | `trap_punish` | bị bắt quả tang, hắt hơi |
| `physics_wobble` | 5 nốt chao đảo + tiếng "bịch" | `bump` 16 ms | đổ, rơi, mất thăng bằng, bung |
| `near_miss` | căng rồi trượt cao độ xuống + hơi thở | `near_miss_pulse` [20,25,40] | thua sát nút |
| `fail_excuse` | "wah wah" sóng tam giác, < 1 s | `fail` [30,40,45] | thua thường |
| `win_level` | 4 nốt vui + lấp lánh | `win_celebrate` [15,30,15,30,35] | qua màn |

### Gắn vào các màn
- **Tự động khi thua (cả 40 màn + màn Chào Sân + bonus):**
  - `reverse_input` → `reverse_trap`;
  - `caught_sneak` → `caught_sneak`;
  - `physics_fail` → `physics_wobble`;
  - hết giờ hoặc lú luật thì chỉ có tiếng thua.
- **Cú lừa giữa màn (`ctx.cue`):**
  - `reverse_trap`:
    - 11 (nút tắt làm chuông to hơn), 14 (kéo lúc ngáp giả), 17 (đếm nhầm cừu);
    - 18 (đẩy cửa KÉO), 19 (✕ giả), 22 (nút đóng);
    - 23 (cắm ngược pin), 38 (dấu "+" ở pha 2, vuốt sai chiều ở pha 4);
    - 39 (cúp nhái), màn Chào Sân (chạm trước đèn xanh).
  - `dodge_button`: 01 (nút nhút nhát), 05 (muỗi né), 19 (✕ thật trượt đi).
  - `physics_wobble`: 21 (ly đổ), 25 (xe xóc), 26 (bị đẩy lùi), 34 (góc chăn bung), 39 (giật dây mạnh).

### Test
- **[tests/audio-haptics.test.ts](tests/audio-haptics.test.ts)** (113 test):
  - an toàn khi không có AudioContext hoặc `vibrate`, hoặc khi chúng ném lỗi;
  - mở khóa bằng từng loại sự kiện; iOS `interrupted`; nền/tiền cảnh;
  - mỗi công thức âm hợp lệ trên AudioParam giả nghiêm ngặt; tắt tiếng; giới hạn voice; cắt scene; không đụng `Math.random`;
  - pattern rung chính xác, độ ưu tiên, công tắc;
  - bảng cue, luật thua;
  - màn 18, 19, 21, 39 phát đúng cue.
- **Bộ gameplay:** harness chạy engine thật với AudioContext và `vibrate` giả. Mọi kết quả thắng/thua trong các bộ gameplay đều kiểm tra thêm `expectFeedback()` (cue cuối, cú lừa, mức rung).
- **Toàn dự án:** `npm test` → **962 test**.

### Thử trên điện thoại thật
- `?perf`: overlay hiện cue và rung gần nhất; `window.__dev.snap()` trả `audio`, `sounds`, `cues`, `haptic`, `dropped`.
- **iOS Safari:**
  - không có rung (bình thường);
  - âm chỉ chạy sau cú chạm đầu tiên;
  - công tắc im lặng phần cứng có thể tắt Web Audio;
  - thử gọi điện hoặc Siri giữa chừng rồi quay lại.
- **Android Chrome:**
  - rung chỉ hoạt động sau một cử chỉ của người dùng;
  - bật "Rung khi chạm" của hệ thống không ảnh hưởng tới game;
  - thử Retry liên tục để chắc không bị chồng tiếng.

## Thẻ Tổng Kết Màn Chơi & chia sẻ nhanh

### Thành phần
- **[systems/LevelSummary.ts](src/systems/LevelSummary.ts)** (thuần, không DOM):
  - `LevelSummary`: `outcome` (`win` / `fail` / `near`), `levelNo`, `levelTitle`, `title` (danh hiệu Báo Thủ đang dùng), `newTitle` (vừa mở khóa ở lượt này), `excuse`, `attempts`, `nearMisses`, `fails`, `time`, `challenge` (mã + link);
  - `buildSharePayload(summary)` → `{ title, text }`.
- **[ui/SummaryCard.ts](src/ui/SummaryCard.ts):**
  - khối tổng kết: nhãn trạng thái, danh hiệu + chip **MỚI**, thống kê;
  - hàng nút: nút chính co giãn + nút 📤 vuông 72 px, cách 18 px.
- **Gắn vào màn hình có sẵn**, không đổi luồng `fail_excuse` / `win`:
  - thẻ thua / suýt thắng ([ExcuseOverlay](src/ui/ExcuseOverlay.ts)): câu bào chữa vẫn là trích dẫn lớn; khối tổng kết nằm dưới;
  - thẻ thắng ([WinOverlay](src/ui/WinOverlay.ts)): khối tổng kết trên thẻ Báo Thủ, thêm "↻ Chơi lại".
- **[ui/ShareSummaryController.ts](src/ui/ShareSummaryController.ts):** mọi luồng chia sẻ của game (📤, 📸, 📋, ⚔️) đều đi qua đây.

### Nội dung chia sẻ
```
🧘 Bình Tĩnh Nào, Cậu Bé!
😱 Màn 18 · Cánh Cửa Của Sự Lễ Phép: suýt thành huyền thoại (lần thử #4)
🏅 Danh hiệu: 🔮 Báo Thủ Hệ Tâm Linh (vừa mở khoá!)
😤 “Con chỉ định đi lấy cái bút thôi ạ.”
⚔️ Mã thách đấu: 7K2QX · Dám thử không? 👉 https://…/?c=7K2QX
#BinhTinhNaoCauBe
```
- **Dòng kết quả theo trạng thái:**
  - thắng: "QUA MÀN sau N lần thử · ⏱ t s";
  - thua: "toang ở lần thử #N (F lần thua)".
- **Khi thắng**, câu bào chữa là câu "đau" nhất màn đó.
- **Các dòng tùy chọn** (danh hiệu, câu bào chữa, thách đấu) tự ẩn khi không có. Câu bào chữa dài hơn 110 ký tự bị cắt "…".

### Fallback trên mobile
| Bước | Khi nào | Kết quả |
|---|---|---|
| `navigator.share` | có Web Share | `shared`. Người chơi đóng sheet (`AbortError`) → `cancelled`, im lặng |
| `clipboard.writeText` | không có share / share bị từ chối (`NotAllowedError`, `TypeError`…) | toast "Đã sao chép lời thách đấu!" |
| `execCommand('copy')` | clipboard bị chặn (WebView cũ, không https) | như trên |
| sheet sao chép tay | mọi cách đều hỏng | hộp chữ chọn sẵn để nhấn giữ → Sao chép |
| ảnh 📸 | `canShare({files})` | chia sẻ file PNG. Không chia sẻ file được thì: điện thoại hoặc in-app browser → hiện ảnh để nhấn giữ lưu; desktop → tải PNG + chép chữ |
| ảnh lỗi | không có canvas, render lỗi hoặc treo quá 1,5 s | chuyển sang chia sẻ chữ. UI không bao giờ treo |

Bấm 📤 lần nữa khi sheet còn mở → `busy`, tránh `InvalidStateError`. Dev: `?share=noshare`, `?share=nocopy`, `?share=sheet`.

### Chống bấm nhầm
- **"Thử lại ngay" / "Màn tiếp":** chạy khi ngón tay **chạm xuống**, khóa 220 ms.
- **"📤 Khoe":** phải **chạm và nhấc** ngay trên nút, khóa 600 ms. Ngón cái đang bấm Retry liên tục theo quán tính không thể mở sheet.
- **Khoảng cách 18 px ở mọi khung hình:** nút chính "thở" bằng `scale(1.04)` nhưng phóng to **từ mép phải** (`transform-origin: 100% 50%`), nên mép sát nút 📤 đứng yên. Trước đây nút phóng to từ tâm và khoảng cách tụt còn 14 px ở đỉnh nhịp. Đo trên Chrome, lấy mẫu suốt một chu kỳ nhịp: 18 / 18,7 / 19,5 / 21,5 px ở 360 / 375 / 390 / 430 px.
- **Máy thấp:** thẻ thua co lại và cuộn bên trong; banner "suýt", hàng nút và link luôn trong màn hình.

### Test
- **[tests/level-summary.test.ts](tests/level-summary.test.ts)** (36 test):
  - payload VI/EN, phần tùy chọn, cắt câu dài;
  - mọi nhánh của controller: share, hủy, bị từ chối, clipboard, legacy, hỏng hết, busy, ảnh, timeout;
  - flow UI: toast / sheet;
  - thẻ thua, suýt thắng và thắng trên DOM; hit-box và thời gian khóa.
- **Toàn dự án:** `npm test` → **998 test** (sau phần màn chào sân mới: **1061 test**).
- **Script CDP** `p33.mjs` (ngoài repo) đo ở 360×640, 375×667, 390×844:
  - không tràn ngang;
  - hàng nút nằm trọn và ở nửa dưới màn hình;
  - hai hit-box cách nhau ≥ 12 px;
  - Retry → chơi được trong khoảng 300 ms.

## PWA dọc & đợt rà lỗi trước bản test (v0.2.0)

### Cấu hình PWA
- **Manifest** ([vite.config.ts](vite.config.ts), build ra `dist/manifest.webmanifest`):
  - `display: standalone`, `orientation: portrait`;
  - `start_url` / `scope` / `id` = `./`, nên chạy được ở mọi thư mục con trên host tĩnh;
  - `theme_color #ffcf5c`, `background_color #fff4e0`;
  - `launch_handler: focus-existing`: chạm icon lần nữa thì quay lại game đang mở, không mở thêm bản thứ hai.
- **Khóa dọc:** khi chạy dạng app đã cài, `main.ts` gọi thêm `screen.orientation.lock('portrait')` nếu trình duyệt cho phép (Android). Các nơi khác CSS hiện "Xoay dọc điện thoại nhé!".
- **Icon** (`npm run icons`, tự vẽ, không cần thư viện):
  - `icon-16/32` (favicon);
  - `icon-96/144/192/256/384/512`;
  - `icon-maskable-192/512` (mặt cậu bé nằm trong vùng an toàn 80 %);
  - `apple-touch-icon` 180.
- **Thẻ meta** ([index.html](index.html)):
  - `viewport-fit=cover`, `theme-color`;
  - `apple-mobile-web-app-capable` / `mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style: black-translucent`, `apple-mobile-web-app-title`, `application-name`;
  - bố cục dùng `position: fixed; inset: 0` (tương đương `100dvh`) + `env(safe-area-inset-*)`.
- **Cập nhật bản test an toàn** ([core/Updater.ts](src/core/Updater.ts)):
  - service worker chạy chế độ `prompt`: bản mới tải ngầm rồi **chờ**;
  - chỉ áp dụng ở màn an toàn (menu, danh sách màn, sổ bào chữa, tủ đồ), **không bao giờ giữa màn**, trên thẻ thua hay thẻ thắng;
  - **lúc mở app** (10 s đầu) → áp dụng ngay;
  - **khi app vào nền** → áp dụng lặng lẽ;
  - **sau đó** → viên "🆕 Có bản mới · chạm để cập nhật" ở menu;
  - app đã cài hỏi bản mới mỗi 30 phút và mỗi lần quay lại app; `cleanupOutdatedCaches` xóa cache cũ.
- **Số phiên bản** `v0.2.0 · ngày giờ build` hiện dưới menu và nằm trong JSON "📋 Chép" của tester, để biết lỗi thuộc bản nào.

### Rà lỗi trước bản test
- **[tests/pwa-and-storage.test.ts](tests/pwa-and-storage.test.ts)** (41 test):
  - 17 kiểu dữ liệu rác ghi vào **mọi** khóa lưu trữ;
  - save cũ thiếu trường, save v1;
  - `localStorage` ném lỗi;
  - Updater;
  - 5000 bước chuyển trạng thái ngẫu nhiên;
  - manifest, icon, thẻ meta.
- **Script CDP `p35.mjs`** (ngoài repo, chạy trên bản build production):
  - (A) `localStorage` bị chặn;
  - (B) dữ liệu hỏng;
  - (C) 25 lần thua + bấm Thử lại 3 phát liên tiếp;
  - (D) đi qua mọi màn hình;
  - (E) 5 cỡ máy, có mô phỏng tai thỏ / thanh home: menu, danh sách màn, chào sân, 40 màn, thẻ thắng;
  - (F) manifest, icon, service worker, chạy offline.

### Gửi bản test
1. `npm test` → `npm run build` → đưa thư mục `dist/` lên một host **https** (Netlify Drop, GitHub Pages, Vercel, Cloudflare Pages…). Service worker và nút cài đặt chỉ chạy trên https (hoặc localhost).
2. Gửi link cho người chơi thử. Nhắc họ mở bằng **Chrome (Android)** hoặc **Safari (iPhone)**, không mở trong Zalo/Messenger (trình duyệt trong app không cài được).
3. Sau buổi test: chạm 5 lần vào tên game → **📋 Chép JSON** → gửi lại. JSON có số phiên bản.
4. Bản mới: build và deploy lại cùng link. Người chơi nhận bản mới khi mở lại app hoặc bấm viên "🆕".

### Thêm game ra màn hình chính
- **Android (Chrome):**
  - ở menu, chạm **"📲 Cài vào màn hình chính"** → **Cài đặt**;
  - hoặc menu ⋮ → **Thêm vào màn hình chính / Cài đặt ứng dụng**.
- **iPhone (Safari):**
  - chạm nút **Chia sẻ** ⬆️ → **Thêm vào MH chính** → **Thêm**;
  - menu cũng hiện dòng hướng dẫn này;
  - chỉ Safari làm được việc này, Chrome trên iOS bản cũ thì không.
- Mở game từ icon: chạy toàn màn hình, màn dọc, không có thanh địa chỉ.

## Màn chọn màn & bảng thống kê playtest

### Màn chọn màn ([ui/LevelSelect.ts](src/ui/LevelSelect.ts), dữ liệu: [systems/LevelBoard.ts](src/systems/LevelBoard.ts))
- **Header "Báo Thủ"** (≤ 20 % chiều cao màn hình):
  - danh hiệu đang mang (hoặc "Chưa có danh hiệu");
  - **🏅 n/8** kèm thanh tiến độ;
  - "Tiếp theo: …", tức danh hiệu gần nhất chưa có, kèm điều kiện mở;
  - 2 nút **🏅 Danh hiệu** (danh sách 8 danh hiệu trong Tủ đồ → Trưng bày) và **📖 Sổ bào chữa**. Nút Quay lại ở hai màn đó đưa về màn chọn màn.
- **Lưới 2 cột** `minmax(0, 1fr)` (thẻ không bao giờ bị nội dung kéo rộng ra). Mỗi thẻ có:
  - số thứ tự, biểu tượng cơ chế, tên màn;
  - **"💀 Thua: 7 lần" / "😇 Chưa thua pha nào"**, thời gian tốt nhất;
  - thanh "độ nhọ" và chip trạng thái **✔ Đã qua / ▶ Chưa qua / 🔒 Khoá** ở đáy thẻ (góc trên phải dành cho nút 📊 báo cáo);
  - thẻ khóa không có số liệu và không chạm được.
- Nút **Quay lại** ở đáy (vùng ngón cái). Màn cần chơi tiếp được cuộn vào nửa dưới danh sách.
- **Chế độ Test** (`?dev`, `?stats`, debug overlay bật, hoặc đã mở bảng thống kê trong phiên):
  - thêm hàng 🧪 **🔓 Mở hết màn / 🔒 Khoá lại** (chỉ trong bộ nhớ, **không ghi** vào tiến độ đã lưu);
  - nút **📊 Thống kê**.

### Bảng thống kê playtest ([ui/DevStats.ts](src/ui/DevStats.ts))
- **Cách mở:**
  - chạm **5 lần nhanh** vào tên game (menu) hoặc vào chữ **"Chọn màn"**;
  - hoặc nút 📊 ở hàng Test;
  - hoặc `?stats`.
- **Ô tổng:** lần mở app, lượt chơi, **thắng**, **thua**, tỉ lệ qua, **tỉ lệ thua sát nút** (sát nút / thua), thời gian chơi, thời gian mở app, bỏ ngang, tỉ lệ thử lại ngay.
- **💀 Top màn thua nhiều nhất** (5 màn): "3. Bưng Phở Cho Ông · 💀 7 · qua 22%". Nếu số lần thua bằng nhau, màn có tỉ lệ qua thấp hơn đứng trước.
- **Từng màn:** tỉ lệ qua, thua, sát nút, bỏ ngang, thời gian trung bình, lượt qua đầu tiên, nhãn 🔥 Quá khó / 😴 Quá nhạt, lý do thua hay gặp.
- **📋 Chép JSON** (kèm số phiên bản). **🗑 Xoá số liệu** chỉ xóa số liệu.
- **🧨 Reset dữ liệu test:**
  - chạm lần 2 **trong 3 s** để xác nhận, quá hạn thì tự hủy;
  - xóa **mọi** khóa `binh-tinh-nao/*` (kể cả bản `.corrupt`) và bản sao trong bộ nhớ, không đụng dữ liệu của app khác;
  - sau đó tải lại như máy mới (vào màn chào sân).

### Test
- **[tests/level-board.test.ts](tests/level-board.test.ts)** (20 test):
  - thẻ màn, nhãn lần thua, mở khóa Test không ghi đè tiến độ;
  - header đổi theo danh hiệu;
  - tóm tắt playtest từ dữ liệu thật và dữ liệu hỏng;
  - reset sạch;
  - nút reset 2 chạm;
  - CSS lưới không tràn.
- **Toàn dự án lúc đó:** 1122 test.

## Thử Thách Mỗi Ngày: chuỗi ngày & "Độ nhọ hôm nay"

Bản nâng cấp của mục "Thử Thách Mỗi Ngày" ở Phase 9. Logic tách thành 3 module thuần (test được), `Daily.ts` chỉ còn là kho lưu.

| Module | Vai trò |
|---|---|
| [systems/DailyChallenge.ts](src/systems/DailyChallenge.ts) | `generateDailyChallenge(dateKey, levelCount, { seed? })` → màn + luật troll + mã `D-20261201`; khóa ngày `YYYY-MM-DD` (`isDateKey`, `addDays`, `daysBetween`, `todayKey`) |
| [systems/DailyStreak.ts](src/systems/DailyStreak.ts) | `DailyStreakTracker`: `completeStreak` (ghi nhận hoàn thành), `streakView` (chuỗi hiển thị), `sanitizeStreak` |
| [systems/DailyUnluck.ts](src/systems/DailyUnluck.ts) | "Độ nhọ hôm nay": số liệu từng ngày, hạng độ nhọ, nội dung chia sẻ |
| [systems/Daily.ts](src/systems/Daily.ts) | `DailyStore`: localStorage `binh-tinh-nao/daily/v1` (định dạng v2, tự chuyển từ v1) |

### Sinh thử thách
- Cùng một khóa ngày (hoặc cùng `seed`) → **cùng màn + cùng luật** trên mọi máy, suốt cả ngày. Ngày mới → thử thách mới, không bao giờ trùng màn hai ngày liền.
- Thuật toán giữ nguyên như bản cũ (`planFor` = `generateDailyChallenge`), nên người chơi không gặp thử thách khác sau khi cập nhật.
- Khóa ngày theo **lịch địa phương của máy**; mọi phép so sánh ngày làm bằng số học lịch thuần (`Date.UTC`), nên giờ mùa hè (DST) hay múi giờ không làm lệch một ngày.
- Chơi lại không giới hạn trong ngày. Lần đầu qua được thì ghi `completedToday`, số lần thử cho tới khi qua, và thời gian tốt nhất (chơi lại để cải thiện).

### Quy tắc chuỗi ngày (streak)
| Hoàn thành vào… | Chuỗi | Sự kiện |
|---|---|---|
| lần đầu tiên | 1 | `first` |
| lại đúng ngày đó (chơi lại) | giữ nguyên | `same_day` |
| ngày kế tiếp | +1 | `continued` |
| sau khi bỏ lỡ ≥ 1 ngày | về **1** (bắt đầu lại) | `restarted` |
| một ngày **trước** lần hoàn thành cuối (chỉnh giờ lùi, bay về múi giờ phía tây, chơi thử thách hôm qua sau nửa đêm) | giữ nguyên | `past_day` |

- **Chuỗi hiển thị:** còn sống nếu lần hoàn thành cuối là hôm nay hoặc hôm qua; **về 0** khi đã lỡ trọn một ngày. Thẻ ghi "💔 Đứt chuỗi: lỡ n ngày".
- **`bestStreak` không bao giờ giảm.** Huy hiệu mốc 1/3/7/14/30 chỉ báo "mới" khi lần đầu đạt mốc đó.
- **Xem không bao giờ sửa dữ liệu**, nên đồng hồ nhảy tới nhảy lui không xóa được chuỗi. Mỗi lần hoàn thành thật chỉ cộng tối đa +1.
- **Ngày mà một sự kiện thuộc về:** lượt thử thách ngày tính vào **ngày của chính thử thách đó** (bắt đầu lúc 23:59 vẫn tính cho ngày đó). Các lượt khác tính theo hôm nay.

### Dữ liệu "Độ nhọ hôm nay" (`DaySummary`, mỗi ngày một bản, giữ 14 ngày gần nhất)
```jsonc
{
  "dayKey": "2026-12-01",
  "attempts": 7, "wins": 1, "fails": 6,   // mọi lượt trong ngày (màn thường, thử thách ngày, thách đấu; trừ màn Chào Sân)
  "near": 2,                               // thua sát nút
  "traps": 3,                              // thua vì dính nút giả / mồi nhử (FOOLED_TAG)
  "tags": { "trick.decoy": 2 },            // lý do thua → số lần ("cú lừa ruột" trong ngày)
  "worst": { "ex": "eb07", "score": 1.1 }, // câu bào chữa "đau" nhất (điểm đau như Thẻ Báo Thủ)
  "daily": { "attempts": 3, "fails": 2, "near": 1, "cleared": true, "attemptsToClear": 3, "bestTime": 4.2 }
}
```
- **Hạng độ nhọ theo số lần thua trong ngày:** 😶 Chưa ra quân (chưa chơi) · 😇 Bình tĩnh như vại (0) · 😅 Hơi nhọ (1–2) · 😬 Nhọ vừa phải (3–5) · 🙃 Nhọ có hệ thống (6–9) · 🤡 Báo thủ trong ngày (10–19) · 👑 Đại báo thủ hôm nay (20+).
- **Dữ liệu hỏng thì được làm sạch** khi đọc: số NaN/âm → 0, `near`/`traps` không vượt `fails`, khóa ngày sai bị bỏ qua. JSON hỏng → giá trị mặc định.

### Giao diện
- **Menu:** nút lớn **📅 Thử thách hôm nay 🔥n ●/✅**, đã có từ trước.
- **Màn chọn màn:** nút **📅 Hôm nay 🔥n ●/✅** ở bên phải thanh tối "💀 Tổng n lần thua". Đặt ở đây vì header không còn chỗ cho nút thứ ba: đo trên Chrome thật thì cả 3 nút đều bị cắt chữ.
- **Thẻ thử thách**, gồm:
  - "📅 Thử Thách Hôm Nay · 01/12/2026", màn, luật, mã `D-…`;
  - 🔥 chuỗi (kỷ lục), ✅ "xong sau n lần · x.xs" hoặc 💀 số lần "báo";
  - "Xong hôm nay → 🔥 n+1 ngày" hoặc "💔 Đứt chuỗi";
  - khung **Độ nhọ hôm nay**: hạng, 4 ô (lượt thử, lần thua, sát nút, dính bẫy), câu bào chữa đau nhất (tối đa 2 dòng), nút **📤 Khoe**;
  - nút **▶ Chơi thử thách** / **▶ Chơi lại cho vui** ở dưới cùng (vùng ngón cái).
- **📤 Khoe** dùng `summaryShareFlow` có sẵn (Web Share → clipboard → bảng chép tay). Thẻ thắng thử thách thêm dòng "Độ nhọ hôm nay: …".
- Nút "☰ Chọn màn" trên thẻ thua giờ đưa về màn chọn màn ở **mọi** chế độ (trước đây chế độ thử thách ngày/thách đấu lại về menu). Riêng màn Chào Sân vẫn về menu.

### Kiểm tra nhanh
- `?date=2026-12-01` giả lập ngày, `?daily` vào thẳng thử thách.
- Đổi `?date` sang ngày kế tiếp để thấy chuỗi tăng. Nhảy 2 ngày để thấy "Đứt chuỗi". Lùi ngày thì chuỗi phải giữ nguyên.
- `?perf` có thêm `__dev.lose(tag, closeness)` để script tự động ép thua một lượt.

### Test
- **[tests/daily-challenge.test.ts](tests/daily-challenge.test.ts)** (34 test):
  - **Sinh thử thách:** ổn định theo ngày, đổi khi sang ngày mới, seed tường minh, giống `planFor` cũ.
  - **Ngày tháng:** năm nhuận, chuyển tháng/năm, DST ở 4 múi giờ, `?date`.
  - **Chuỗi:** đầu tiên, liên tiếp, chơi lại cùng ngày, bỏ lỡ 1 hoặc nhiều ngày, đồng hồ lùi, đồng hồ tiến rồi lùi, dữ liệu hỏng.
  - **Độ nhọ:** số liệu đúng, các ngày tách biệt, hạng, dọn dữ liệu hỏng, giữ 14 ngày, nội dung chia sẻ VI/EN.
  - **Kho lưu:** đọc/ghi localStorage, chuyển dữ liệu v1 → v2, JSON hỏng.
  - **Giao diện:** thẻ thử thách và nút 📅 trên màn chọn màn.
- **Toàn dự án lúc đó:** 1156 test.

## Chuyển cảnh: nhanh nhưng có nhịp cảm xúc

- [core/TransitionController.ts](src/core/TransitionController.ts) giữ trạng thái và thời lượng, không đụng DOM. Đồng hồ và bộ hẹn giờ inject được để test.
- [ui/Transition.ts](src/ui/Transition.ts) (`ScreenTransition`) là lớp hiển thị.
- Mọi chuyển cảnh vào màn đi qua **một chỗ duy nhất**: `Game.playEnterTransition` ở cuối `enterPlaying`.

| Pha | Khi nào | Thời lượng (giảm chuyển động) | Nhịp cảm xúc | Âm thanh / rung |
|---|---|---|---|---|
| `instant_retry` | "Thử lại ngay", "Chơi lại" sau khi thắng | **160 ms** (90) | Lớp tối khép lại đúng chỗ ngón tay vừa chạm. Đang cay hay đang cười đều không kịp nguội | im lặng (nút đã kêu/rung khi nhấn) |
| `enter_level` | vào màn từ màn chọn màn, màn Chào Sân, Thử thách ngày, thách đấu, màn thưởng | **280 ms** (180) | Tấm màu giữ nhãn ngắn ("Màn 5", "📅 Thử thách", "👋 Chào sân") trong một nhịp chớp mắt, rồi trượt sang trái: "cú lừa mới" | `whoosh` |
| `enter_level` (boss / màn cuối) | màn 38 BOSS, màn 40 | **320 ms** (200) | Nền đỏ sẫm, nhãn "⚠️ BOSS · Màn 38" / "🏁 Màn cuối" | `whoosh` + rung `bump` |
| `near_miss_shock` | thua sát nút | **180 ms** (bỏ qua) | "Phanh gấp": viền đỏ chớp và giật khung, chồng lên hit-stop, slow-mo và banner "SUÝT!!!" | im lặng (Feedback đã phát `near_miss`) |
| `level_clear` | "Màn tiếp" trên thẻ thắng, "tiếp tục" sau màn thưởng | **300 ms** (180) | Vầng sáng vàng bung ra, nhãn "✨ Màn 6 ▶" | `sparkle` |
| `idle` | không có gì chạy | | | |

- Mọi thời lượng đều **ngắn hơn phần mở đầu của màn** (0,3 s khi thử lại, 1,1 s khi vào màn mới). Màn mới đã được dựng sẵn bên dưới, lớp chuyển cảnh chỉ **hé lộ** nó, nên chuyển cảnh không thêm độ trễ nào.
- Nếu màn kế tiếp là boss hoặc màn cuối thì vẫn dùng kiểu vào màn nặng, kể cả khi đi bằng nút "Màn tiếp".

### 60 fps & an toàn khi chạm
- Chỉ animate `transform` / `opacity` bằng Web Animations API, nên chạy trên compositor: không layout, không vẽ lại mỗi khung hình. Iris cũ dùng `clip-path`, phải vẽ lại trên main thread ở **mọi** khung hình. Không còn `offsetWidth` để khởi động lại animation (trước đây gây reflow ép buộc).
- Lớp phủ `.scr-tr` luôn có `pointer-events: none !important` (kể cả nhãn bên trong), `contain: strict`, nằm trong khung `#stage` (không phụ thuộc `100dvh` / safe-area). Lúc nghỉ `opacity: 0; visibility: hidden`. Mọi animation kết thúc ở trạng thái không nhìn thấy (`fill: forwards`), nên kể cả khi mất timer cũng không còn gì trên màn hình.
- **Bấm lại nhanh / spam:**
  - chuyển cảnh mới **hủy** cái đang chạy (`Animation.cancel()`), luôn có **tối đa 1 timer**;
  - mỗi lần `play`/`cancel` tăng một `token`, nên timer cũ (kể cả khi `clearTimeout` bị lỡ) không thể kết thúc nhầm chuyển cảnh mới;
  - vòng lặp khung hình có `tick()` dự phòng: quá thời lượng + 160 ms thì ép về `idle`;
  - các màn kiểu menu gọi `cancel()`.
- **`prefers-reduced-motion`:** chỉ mờ dần (opacity), ngắn hơn, bỏ chớp near-miss, không rung, và tắt cú giật khung `#stage.jolt`.
- Âm thanh / rung là phần thêm tùy chọn: thiếu, tắt tiếng, hay ném lỗi đều không ảnh hưởng chuyển cảnh.
- `?perf` → `__dev.snap()` có `transition` (pha hiện tại) và `transitions` (20 lần gần nhất, dạng `kind:ms`).

### Test
- **[tests/transitions.test.ts](tests/transitions.test.ts)** (19 test):
  - thời lượng nằm trong khung mục tiêu, `instant_retry` + grace < 0,3 s;
  - từng pha đúng thời gian rồi về `idle`;
  - spam 50 lần "Thử lại" (chỉ 1 timer), `cancel` giữa chừng, timer cũ không kết thúc nhầm, watchdog khi mất timer;
  - 2 000 sự kiện ngẫu nhiên không bao giờ kẹt;
  - giảm chuyển động;
  - thiếu hoặc lỗi âm thanh / rung / view;
  - keyframe chỉ `transform`/`opacity`, CSS không nhận chạm.
- **Toàn dự án lúc đó:** 1175 test (1176 sau khi thêm test khoảng cách nút của Thẻ Tổng Kết).

## Chào mừng quay lại v2: WelcomeBack + Daily Troll Challenge

- **Logic thuần:** [systems/WelcomeBack.ts](src/systems/WelcomeBack.ts) (`evaluateWelcome`, `welcomeAction`, `pickWelcomeLine`, `WelcomeStore`). Mọi mốc thời gian đều được truyền vào tường minh (`nowMs`, `lastSeenAt`, `lastShownAt`).
- **Giao diện:** [ui/WelcomeCard.ts](src/ui/WelcomeCard.ts).
- **`Game.maybeWelcome`** chỉ lấy dữ liệu và hiển thị thẻ.

### Khi nào hiện
- Người chơi **đã từng chơi**: đã qua màn Chào Sân và có mốc `lastSeen` từ lần trước (`PlayMetrics`). Lần mở đầu tiên thì không bao giờ hiện.
- Vắng **≥ 4 giờ**, **hoặc** đã sang **ngày mới** và vắng ≥ 1 giờ. 22:30 → 08:00 có hiện; 23:50 → 00:20 không, chỉ là thức khuya.
- **Một lần mỗi phiên**, và **không hiện lại trong 4 giờ** sau lần hiện trước (`binh-tinh-nao/welcome/v1` = `{ lastShownAt }`). Tải lại trang hay mở lại app ngay sau đó đều không làm thẻ hiện lại.
- Chỉ hiện trên menu yên tĩnh, không chồng lên thẻ Daily hay thẻ thách đấu.
- `lastSeen` cập nhật khi mở app, khi ẩn/hiện, sau mỗi lượt chơi, và khi người chơi bấm bất kỳ nút nào trên thẻ (`metrics.touch()`). Nhờ vậy chuyển qua lại giữa các màn không bao giờ làm thẻ hiện lại.

### 3 tầng lời chào (theo số ngày lịch)
| Tầng | Vắng | Ví dụ |
|---|---|---|
| `short_break` | trong cùng ngày, ≥ 4 giờ | *"Đi xả hơi đủ chưa hay sợ quá phải chạy trốn tạm?"* |
| `multi_day` | 1–6 ngày | *"Tưởng bỏ cuộc luôn rồi chứ?"* |
| `long_away` | ≥ 7 ngày | *"Lâu lắm mới thấy bóng dáng nhà vô địch... suýt thắng!"* |

Thứ tự ưu tiên chọn câu:
1. **Tin về chuỗi trước**, vì đó là thứ người chơi còn làm được gì đó:
   - chuỗi vừa đứt (khi vắng từ 1 ngày) → *"Hôm qua vắng mặt làm chuỗi 'báo' 5 ngày đứt mạch rồi!"*;
   - chuỗi đang chờ → *"Hôm qua suýt đứt mạch chuỗi 'báo' đấy, hôm nay giữ nốt nhé!"*.
2. **Đôi khi (35 %) trêu bằng danh hiệu đang mang:** *"Báo Thủ Hệ Tâm Linh đã trở lại! Cả xóm chuẩn bị tinh thần."*.
3. Còn lại là câu theo tầng vắng mặt.

### Kết nối với Daily Troll Challenge
| Tình huống | Nút lớn (nửa dưới, giữ 250 ms để không bị chạm nhầm) | Liên kết nhỏ |
|---|---|---|
| Hôm nay chưa làm thử thách | **▶ Vào Thử Thách Hôm Nay**: màn + luật troll của ngày | ☰ Chọn màn · Bỏ qua · Vào Menu |
| Đã làm, màn kế tiếp đã hạ người chơi ≥ 1 lần | **↩ Gỡ Gạc Màn Đang Dở** | ☰ Chọn màn · Bỏ qua · Vào Menu |
| Đã làm, không có màn dở dang | **☰ Vào Chọn Màn** | Bỏ qua · Vào Menu |

Dòng tóm tắt chuỗi dưới mục tiêu:
- 🔥 *Chuỗi 3 ngày: xong hôm nay để lên 4*;
- 💔 *Chuỗi 5 ngày đã đứt…*;
- ✅ *Thử thách hôm nay xong rồi · 🔥 2 ngày*;
- 🔥 *Xong hôm nay để mở chuỗi ngày đầu tiên*.

### Edge case thời gian / lưu trữ
- Đồng hồ máy bị lùi (`lastSeen` ở tương lai), hoặc mốc thời gian NaN/âm/Infinity → không hiện thẻ, không lỗi.
- `lastShownAt` ở tương lai (chỉnh giờ lùi sau khi đã hiện) → bỏ qua, không chặn vĩnh viễn.
- Số ngày tính bằng ngày lịch địa phương, dùng chung hàm của Daily, nên không bị giờ mùa hè (DST) làm lệch.
- Dữ liệu `welcome/v1` hỏng → coi như chưa từng hiện. Bộ nhớ bị chặn → không có `lastSeen`, nên không hiện thẻ.
- Không gian hẹp (màn ≤ 640 px): ẩn mặt cậu bé. Hai liên kết co theo chữ, không bị cắt ở màn 360 px.
- Thử nhanh: `?away=72` giả lập vắng 72 giờ (bỏ qua chặn "vừa hiện").

### Test
- **[tests/welcome-back.test.ts](tests/welcome-back.test.ts)** (18 test):
  - **Khi nào hiện:** người mới, vắng ngắn, quy tắc ngày mới, 3 tầng, một lần mỗi phiên / 4 giờ, đồng hồ lùi.
  - **Lời chào và hành động:** chọn hành động theo Daily, chọn câu (chuỗi trước, danh hiệu, theo tầng), kho VI/EN đủ nhóm.
  - **Không lặp lại:** lưu `lastShownAt`, cả một phiên chuyển màn liên tục rồi tải lại.
  - **Giao diện thẻ:** các nút và nút lớn giữ 250 ms.
- **Toàn dự án lúc đó:** 1194 test.

## Thách Đấu Bạn Bè v2: danh hiệu, câu bào chữa, "Vượt Mặt Báo Thủ"

Nâng cấp hệ thống thách đấu của Phase 10. Mã cũ `BT-…` và link cũ `?c=` vẫn chạy y nguyên.

### Định dạng (`ChallengePayload`, [systems/challenge-codec.ts](src/systems/challenge-codec.ts))
| Phần | Ở đâu | Ý nghĩa |
|---|---|---|
| `lvl` | trong mã | Số thư mục của màn ("06-kite" → 6), không đổi khi sắp xếp lại màn |
| `fails` (`challengerFails`) | trong mã | Số lần người gửi thua màn đó (0–999) |
| `target` (`targetMaxFails`) | trong mã | Người nhận phải qua trong ≤ target lượt (1–99) |
| checksum | trong mã | 2 ký tự, bắt lỗi gõ và sửa bừa |
| `t` (`challengerTitle`) | tham số link | **ID** danh hiệu Báo Thủ (một trong 8) |
| `x` (`excuseSnippet`) | tham số link | **ID** câu bào chữa (một trong kho của game) |

```
Mã:   BT-3-9-5-K2                     (gõ tay được, hoa/thường, gạch hay dấu cách đều được)
Link: https://…/?c=BT-3-9-5-K2&t=spiritual&x=76u029
      cũng nhận: ?challenge=BT-…  và  #c=BT-…&t=…   (một số app chat bỏ mất phần ?query)
```

- Danh hiệu và câu bào chữa đi dưới dạng **ID trong danh sách của game**. Sửa URL thì cùng lắm chọn được một danh hiệu hoặc câu khác **có sẵn**, không chèn được chữ lạ. ID không hợp lệ thì bị bỏ, lời thách vẫn chạy.
- **Ô nhập mã** nhận mã trần, link, hoặc **dán nguyên tin nhắn chat**: game tự tìm link hoặc mã bên trong. Chỉ đọc tối đa 600 ký tự.
- Mã sai checksum, `target` = 0, rỗng, hoặc màn không có trong bản build → báo "Mã sai rồi…" rồi về menu, không lỗi.
- Mở link xong thì `c`/`challenge`/`t`/`x` bị xóa khỏi thanh địa chỉ, các tham số khác giữ nguyên. Tải lại trang hay "Thêm vào màn hình chính" không hỏi lại.

### Tin nhắn gửi đi
```
⚔️ Mình thua "Bưng Phở Cho Ông" (màn 3) 9 lần trong Bình Tĩnh Nào, Cậu Bé!. Cậu qua được trong ≤ 5 lượt không?
🏅 Người thách: 🔮 Báo Thủ Hệ Tâm Linh
😤 "Tại tô phở nóng quá"
Mã thách đấu: BT-3-9-5-K2
👉 https://…/?c=BT-3-9-5-K2&t=spiritual&x=…
#BinhTinhNaoCauBe
```
Câu bào chữa là câu "đau" nhất của màn đó; dòng nào trống thì bỏ hẳn.

### Người nhận (B)
1. **Mở link**, kể cả người mới tinh chưa qua màn chào sân, sẽ thấy **Thẻ Lời Khiêu Chiến**:
   - màn và "Một người bạn đã thua màn này 9 lần 😵";
   - "🏅 Từ 🔮 Báo Thủ Hệ Tâm Linh" và câu bào chữa của bạn ấy;
   - câu trêu, mục tiêu "Qua trong ≤ 5 lượt";
   - nút **⚔️ NHẬN KÈO NGAY** ở nửa dưới, giữ 200 ms để cú chạm mở link không bấm nhầm.
2. Vào thẳng màn đó (chế độ `challenge`, không nới tay). HUD đếm "⚔️ Lượt a/t". Số lượt được lưu, tải lại trang vẫn còn.
3. **Kết quả** (`challengeOutcome`, so theo **số lần thua**):

| Tình huống | Kết quả |
|---|---|
| Qua màn, thua **ít hơn** người thách (hoặc cả hai đều 0) | huy hiệu **🏅 Vượt Mặt Báo Thủ!** + câu trêu ngược ("Chính thức giỏi hơn 🔮 Báo Thủ Hệ Tâm Linh") + **📤 Khoe + thách lại** |
| Qua màn nhưng thua bằng / nhiều hơn | *"Cùng một hội 'Báo Thủ' cả thôi!"* + **↩ Gỡ Gạc / Gửi Lại Lời Thách Đấu** |
| Chưa qua, đã thua bằng số lần của người thách hoặc hết lượt | thẻ thua hiện *"Cùng một hội 'Báo Thủ' cả thôi!"* + **↩ Gỡ Gạc / Gửi Lại Lời Thách Đấu** (chỉ ở đúng lần thua làm kết quả chuyển sang "cùng hội") |
| Còn lượt, còn thua ít hơn | đang chơi, chưa có kết quả |

"Gỡ gạc" = bấm Thử lại; các lượt quá giới hạn vẫn được tính là "qua trễ". "Gửi lại" = gửi lời thách mới với số lần thua của chính mình.

### Nút "⚔️ Thách" (gửi lời thách)
- **Thẻ thua** (màn thường): nút vuông cạnh "Thử lại ngay" giờ là **⚔️ Thách** (aria "Thách đấu bạn bè"). Nội dung chia sẻ có mã và link mang danh hiệu + câu bào chữa. Cách "Thử lại" 18 px ở mọi khung hình, kể cả lúc nút "thở".
- **Thẻ thắng**: 📤 Khoe (kèm lời thách). **Màn chọn màn**: 📊 → Thẻ Báo Thủ → ⚔️.
- Chia sẻ: `navigator.share` → clipboard ("Đã sao chép lời thách đấu!") → `execCommand` → bảng chép tay. Người dùng bấm hủy bảng chia sẻ thì im lặng, không báo lỗi.

### Test
- **[tests/friend-challenge.test.ts](tests/friend-challenge.test.ts)** (20 test):
  - **Mã hóa / giải mã:** mã ↔ dữ liệu, link có phần phụ, mọi dạng nhập (mã, link, `?challenge=`, `#c=`, nguyên tin nhắn, link bị app chat làm hỏng);
  - **Đầu vào xấu:** rỗng / sai / bị sửa → null, chuỗi rất dài vẫn nhanh, phần phụ bị chèn thì bỏ, màn ngoài phạm vi → null;
  - **Khởi động và lưu:** đọc link lúc mở app, lưu lượt kèm phần phụ;
  - **Tin nhắn và kết quả:** nội dung tin nhắn, bảng "vượt mặt / cùng hội";
  - **Chia sẻ:** `navigator.share`, clipboard, hủy, bảng chép tay;
  - **Thẻ nhận kèo.**
- **Toàn dự án lúc đó:** 1214 test.

## Rà soát trước phát hành (release readiness)

### Đã sửa
| Vấn đề | Ảnh hưởng | Sửa |
|---|---|---|
| Google Fonts nạp bằng `<link rel="stylesheet">` **chặn render** | Lần mở đầu (3G, trình duyệt trong Zalo/Messenger, trước khi service worker kịp cache), máy chủ font chậm thì màn hình **trắng ~5,9 s**: đo với font server trễ 4 s, CPU ×4 | Nạp không chặn (`media="print"` → `onload` đổi thành `all`, có `<noscript>`). Game sẵn sàng sau **1,86 s**; tải lại khi đã có cache **1221 → 218 ms**. Chữ hiện bằng font hệ thống trước, sau đó đổi sang Baloo 2 (đã kiểm) |
| `resetTestData()` đọc `window.localStorage` **ngoài** try/catch | Khi bộ nhớ trang bị chặn, chỉ cần đọc thuộc tính đó đã ném `SecurityError`: nút "🧨 Reset dữ liệu test" gây lỗi | Đưa vào trong try. Có test giả lập thuộc tính ném lỗi |
| Thẻ bào chữa (`.card.fail`) và bảng chia sẻ có `overflow-y: auto` nhưng thiếu `.scrollable` | Trong `#stage` mọi thứ là `touch-action: none`: nếu nội dung tràn (câu bào chữa dài + câu thương hại + hàng phụ trên màn thấp) thì **không vuốt được** | Thêm `.scrollable` (pan-y). Có test |
| Test lưu trữ chưa phủ các khóa mới | `welcome/v1`, Daily dạng v2, lượt thách đấu có phần phụ chưa được thử với dữ liệu hỏng | Thêm vào bộ "mọi kho lưu sống sót qua dữ liệu hỏng" (21 dạng × 11 khóa) |

### Đã kiểm, không cần sửa
- **Animation:** 19 keyframe trong `styles.css` và CSS của các màn chỉ dùng `transform`/`opacity`. Chuyển cảnh dùng Web Animations API, cũng chỉ `transform`/`opacity`.
- **Vòng lặp game:** `dt` giới hạn 0,1 s, bước cố định 1/120 s, tối đa 12 bước mỗi khung. App vào nền thì dừng vòng lặp, thả mọi ngón, hủy rung, `AudioContext.suspend()`; khung hình đầu sau khi quay lại có `dt = 0`.
- **Cảm ứng:**
  - `touch-action: none` trên stage, `overscroll-behavior: none`, viewport chặn zoom;
  - chặn `gesturestart`, `dblclick`, `contextmenu`, `selectstart`;
  - `pointercancel`/mất focus/chuyển nền đều thả mọi ngón (kể cả ở màn đa chạm).
- **Listener:** listener toàn cục chỉ gắn một lần; listener gắn mỗi lần hiện thẻ đều có lệnh gỡ.
- **Safe area:** `#app` dùng `position: fixed` với 4 cạnh là `env(safe-area-inset-*)`, stage tính lại khi `visualViewport` đổi kích thước. Tương đương `100dvh` trừ tai thỏ/thanh điều hướng, và chạy được cả trên iOS cũ.
- **PWA:** `display: standalone`, `orientation: portrait`, 8 icon (gồm maskable 192/512) đều có trong `dist`, apple-touch-icon + meta iOS, service worker cache font Google.

### Đo trên Chrome thật
- **Quét 40 màn × 4 cỡ** (360×640, 375×667, 390×844, 430×932): mỗi màn vào → thua → thử lại → thắng. Kết quả:
  - 0 tràn ngang, 0 nút nằm ngoài màn hình;
  - nút chính của thẻ thua/thắng luôn ở nửa dưới, cao ≥ 48 px, cách nút phụ ≥ 16 px;
  - thử lại < 0,23 s (gồm độ trễ đo), không kẹt trạng thái giữ, chỉ 1 màn được dựng;
  - 0 lỗi console.
- **Khung hình** với CPU chậm ×4: p50 16,7 ms, p95 16,8 ms.
- **Mọi khóa lưu bị hỏng:** khởi động như người mới, thua và thử lại chạy bình thường, dữ liệu hỏng được cất sang `.corrupt`.
- **Bộ nhớ bị chặn hoàn toàn:** chạy trong bộ nhớ tạm (màn chào sân → thua → thử lại → thắng), menu báo "không lưu được tiến độ".
- **Hồi quy:** các script p37–p42 (màn chọn màn, Daily, chuyển cảnh, Thẻ Tổng Kết, Welcome Back, thách đấu) ở 360×640 và 430×932 đều đạt 100 %.

### Chất lượng
`npm run typecheck` 0 lỗi · `npm test` **1218/1218** (thêm 3 lần chạy thứ tự ngẫu nhiên `--sequence.shuffle`, không có test phụ thuộc thứ tự) · `npm run build` 0 cảnh báo, precache 29 file (550 KiB).

### Tự kiểm trên điện thoại trước khi gửi link
1. **Mở link lần đầu** trong Zalo hoặc Messenger (chưa cài): hiện game ngay, không có màn trắng; chạm là vào màn Chào Sân.
2. **Màn Chào Sân → Màn 1:** chạm nhầm → thẻ bào chữa → "Thử lại ngay" vào lại gần như tức thì.
3. **Thử lại liên tục 10 lần** bằng ngón cái: không bấm nhầm 📤/⚔️, không kẹt, không giật.
4. **Thua sát nút:** có viền đỏ chớp, quay chậm, rồi mới hiện câu bào chữa.
5. **Vuốt, giữ, kéo** ở các màn kéo/giữ: trang không cuộn, không zoom, không hiện menu chọn chữ hay phóng to ảnh.
6. **Đang giữ thì vuốt về Home hoặc kéo thanh thông báo**, rồi quay lại: game tạm dừng, không còn "đang giữ", âm thanh tiếp tục bình thường.
7. **Xoay ngang:** hiện "Xoay dọc điện thoại nhé!", game tạm dừng; xoay dọc lại thì chơi tiếp.
8. **iPhone có tai thỏ / Android cử chỉ:** nút ✕, 🔊 không bị tai thỏ che; nút dưới cùng không sát thanh Home.
9. **Thêm vào màn hình chính** (Android: menu → Cài đặt ứng dụng; iPhone Safari: Chia sẻ → Thêm vào MH chính): mở ra toàn màn hình dọc, đúng icon.
10. **Bật chế độ máy bay** rồi mở app đã cài: vẫn chơi được.
11. **Safari Riêng tư:** chơi được, menu có dòng "không lưu được tiến độ".
12. **Tính năng:**
    - 📅 Thử thách hôm nay, thử thêm `?date=` sang ngày mai để thấy chuỗi tăng;
    - "⚔️ Thách" trên thẻ thua → gửi cho máy thứ hai → máy đó mở được thẻ "NHẬN KÈO NGAY";
    - `?away=72` để xem thẻ Chào mừng quay lại.
13. **Bật âm và rung** (Android): mỗi kiểu thua có rung riêng. Trên iPhone không có rung (Safari không hỗ trợ), chỉ có âm.

## Câu thoại thách đấu: 4 nhóm ngữ cảnh

- **Kho câu:** [data/challengeLines.ts](src/data/challengeLines.ts), VI + EN.
- **Hiển thị + chọn câu:** [systems/ChallengeLines.ts](src/systems/ChallengeLines.ts).
- **Chọn ngữ cảnh:** [systems/FriendChallengeController.ts](src/systems/FriendChallengeController.ts).

| Nhóm | Khi nào | Biến thể |
|---|---|---|
| `send_challenge` | A gửi lời thách (⚔️ trên Thẻ Báo Thủ, "Gửi lại", "Khoe + thách lại") | `main`: A có thua · `zero`: A qua ngay lần đầu |
| `receive_challenge_hook` | B mở link → câu trêu trên Thẻ Lời Khiêu Chiến (nút **🔄** đổi câu) | `main` · `zero` |
| `beat_challenger` | B qua màn với **ít lần thua hơn** A | `main`: {diff} = A − B · `zero`: cả hai đều 0 |
| `both_failed_tie` | B thua bằng / nhiều hơn A, hoặc hết lượt | `main`: B thua nhiều hơn ({diff} = B − A) · `zero`: hòa đúng số · `out`: hết lượt dù vẫn thua ít hơn A |

Cách controller chọn: `settle()` gọi `challengeOutcome()` (so theo **số lần thua**):
- `outplayed` → `beat_challenger`;
- `same_club` → `both_failed_tie`;
- `pending` → chưa có câu (B còn đang chơi).

**Biến trong câu:**
- `{fails}` số lần A thua, `{target}` số lượt tối đa, `{diff}` chênh lệch;
- `{mine}` số lần B thua, `{lvl}` tên màn, `{n}` số màn, `{game}` tên game, `{who}` danh hiệu của A.

**An toàn:**
- Biến số luôn hiện là số nguyên ≥ 0: `Math.max(0, Math.floor(…))`, NaN hay Infinity coi như thiếu.
- Chỉ chọn câu mà mọi biến đều có giá trị. Nếu không câu nào đủ, câu đầu được hiển thị với phần thiếu bị **xóa gọn**, kể cả cặp ngoặc hay ngoặc kép rỗng còn sót. **Không bao giờ** hiện `{…}`.

**Không lặp liền:** `LineRotator` nhớ câu vừa dùng của từng nhóm (`binh-tinh-nao/lines/v1`, nên mở app lần sau cũng không lặp). Bấm 🔄 hay gửi lại thì luôn ra câu khác nếu nhóm có ≥ 2 câu. Truyền `rng` hoặc `index` để test cho kết quả cố định.

Trên điện thoại thấp (≤ 640 px), câu trêu và 🔄 vẫn hiện; dòng luật chơi được ẩn và câu bào chữa rút còn 1 dòng để thẻ không tràn.

**Test:** [tests/challenge-lines.test.ts](tests/challenge-lines.test.ts) (17 test). **Toàn dự án lúc đó:** 1235 test.

## Thông báo mở khóa danh hiệu "Báo Thủ"

- **Logic:** [systems/TitleAnnouncer.ts](src/systems/TitleAnnouncer.ts), thuần, có test.
- **Banner:** [ui/TitleBanner.ts](src/ui/TitleBanner.ts).
- **Nối vào game:** `Game.checkTitles` / `flushRewards`.

### 8 câu, ghép theo ý nghĩa (tên và ngưỡng danh hiệu của game giữ nguyên)
| Hạng | Danh hiệu trong game (ngưỡng) | Câu thông báo (`{t}` = tên danh hiệu) |
|---|---|---|
| 1 | 🐣 Tập Sự Cà Nhắc (thua lần đầu) | Chúc mừng! Bạn vừa mở khóa '{t}'—cú lừa đầu tiên chỉ là lời chào làm quen thôi. |
| 2 | 😱 Chuyên Gia Suýt Thắng (3 lần sát nút) | Chúc mừng '{t}'! 99% về đích rồi tự dưng... diễn thêm mấy pha kịch tính. |
| 3 | 🔴 Nạn Nhân Của Nút Bấm (3 lần dính nút bẫy) | Mở khóa '{t}'! Bị lừa bao nhiêu lần vẫn bấm 'Thử lại ngay' không chùn bước. |
| 4 | 🔮 Báo Thủ Hệ Tâm Linh (5 lần thua liên tiếp một màn) | Danh hiệu mới: '{t}'! Thua không phải do tay, mà do vũ trụ chưa đồng ý. |
| 5 | 🗣️ Vua Bào Chữa Không Nghỉ (15 câu bào chữa) | Mở khóa '{t}'! Lý do lúc nào cũng mượt hơn cả đường đi của nhân vật. |
| 6 | ⚔️ Chiến Thần Gỡ Gạc (3 lần thắng ngay sau Thử lại) | Chúc mừng '{t}'! Nổi quạu trong lòng nhưng ngón tay vẫn đều đặn bấm tiếp. |
| 7 | 🙃 Kẻ Phản Kháng Quy Luật (qua 3 màn đảo ngược / boss) | Danh hiệu mới: '{t}'! Nhiều cú ngã ngửa tới mức chính màn chơi cũng bất ngờ. |
| 8 | 👑 Huyền Thoại Bình Tĩnh Giả Tạo (qua Đêm Chung Kết / chuỗi 7 ngày) | Đỉnh cao '{t}'! Bạn đã biến mọi pha 'báo' thành nghệ thuật giải trí bất bại. |

Vì sao ghép theo ý nghĩa mà không theo số thứ tự: nếu ghép theo số thứ tự, câu "vũ trụ chưa đồng ý" (bậc 2 trong brief) sẽ rơi vào "Chuyên Gia Suýt Thắng", trong khi danh hiệu "Báo Thủ Hệ Tâm Linh" của game ở hạng 4. Tám câu khớp đúng 1–1 với tám danh hiệu.

### Khi nào thông báo
- `checkTitles` chụp danh sách danh hiệu **trước** và **sau** khi đánh giá lại. `announceTitles(before, after)` chỉ báo những danh hiệu có trong `after` mà chưa có trong `before`.
- Danh hiệu không bao giờ bị lấy lại và `TitleStore` lưu `unlocked`, nên **mỗi danh hiệu chỉ được báo một lần trong đời**: chơi lại ở cùng hạng, tải lại trang hay dữ liệu hỏng đều không báo lại.
- `tierBefore`/`tierAfter` là hạng cao nhất đang có. `tierUp` (`tierAfter > tierBefore`) → nhãn "⬆️ LÊN HẠNG n/8"; còn lại nhãn "🏅 DANH HIỆU MỚI" (trường hợp vừa có thêm một danh hiệu hạng thấp hơn danh hiệu đã có).
- **Nhảy nhiều hạng một lúc** (vd. 1 → 4): **một** banner cho danh hiệu hạng cao nhất, kèm dòng "+2 danh hiệu khác: 😱 🔴". Hai lần đánh giá trước khi thẻ kịp hiện (lúc thua + khi nghe thêm câu bào chữa) được `mergeAnnouncements` gộp làm một. Banner hiện xong thì xóa hàng chờ, nên lượt sau bắt đầu sạch.

### Hiển thị (màn dọc, một tay)
- Banner ở **mép trên** stage (trong safe area), tối đa 3 dòng, **`pointer-events: none`** (kể cả phần tử con).
  - Đo trên Chrome ở 4 cỡ: chạm vào nút "Thử lại ngay" vẫn tới đúng nút, chạm lên chính banner cũng xuyên qua.
  - Đáy banner ~106–126 px, nút Thử lại bắt đầu từ ~459–705 px.
- Hiện cùng lúc với thẻ thua / thắng / menu (thay cho toast "🏅 Danh hiệu mới" cũ). Tiếng `sparkle` vang **sau** tiếng thua/thắng (650 ms), không rung chồng lên rung thua.
- **"Thử lại ngay" ngay lúc banner còn hiện:** banner thu còn một dòng rồi biến mất sau 1,2 s, không che màn chơi.
- **Toast khác** (🎁 mở khóa đồ, 🏛️ kỷ lục…) tự xếp **dưới** banner.
- **Chia sẻ:** nút 📤 / ⚔️ có sẵn của thẻ tổng kết đã ghi "🏅 Danh hiệu: … (vừa mở khoá!)", nên banner không cần nút riêng (một nút bấm được ở mép trên sẽ ngoài vùng ngón cái, và có thể bị chạm nhầm).
- Animation chỉ dùng `transform`/`opacity`. Bật giảm chuyển động thì chỉ mờ dần.

### Test
- **[tests/title-announcer.test.ts](tests/title-announcer.test.ts)** (15 test):
  - đủ 8 câu VI/EN theo hạng;
  - A → B: không đổi, lên 1 hạng, nhảy nhiều hạng, thêm danh hiệu hạng thấp, gộp hai lần đánh giá;
  - mỗi danh hiệu chỉ báo một lần (cả sau khi tải lại trang);
  - banner: thay thế, tự tắt, thu gọn, toast xếp dưới, CSS không nhận chạm.
- **Toàn dự án lúc đó:** 1268 test.

## Gói "Đời Thường" (màn 41–45, sau Đêm Chung Kết)

Năm màn thêm **sau** màn 40, vì màn 24–28 đã có. Không đánh số lại màn nào, nên mã/link thách đấu, tiến độ và các mốc boss vẫn giữ nguyên. **Màn 40 vẫn là chung kết của hành trình chính**:
- phần thưởng 👑 / 🏆 và danh hiệu "Huyền Thoại…" xét theo ID `40-grand-finale`, không theo "màn cuối";
- câu chúc khi qua màn 40 ghi "Hết 40 màn!" kèm "còn 5 màn Đời Thường nữa".

Mỗi chủ đề lấy từ brief, nhưng cú lừa **khác hẳn** màn cũ cùng chủ đề:

| Màn | Tên | Cú lừa cốt lõi | Thua sát nút (near) khi… | Tag thua |
|---|---|---|---|---|
| 41 · 15 s · timing | Báo Thức Đổi Giờ | Hai nút "Tắt" / "Báo lại" **đổi chỗ theo nhịp** (có ⇄ + "tách" báo trước 0,35 s) và **chỉ tính lúc nhả tay** (khác màn 37 trượt núm, màn 11 nút Tắt làm chuông to hơn) | đang giữ "Tắt" thì chúng đổi chỗ, nhả tay trúng "Báo lại" | `wake.snooze` (bẫy), `wake.late` |
| 42 · 20 s · patience | Xếp Hàng Nhường Chỗ | Chạm để nhích theo người phía trước. Ông chú **quay đầu "Ơ, quên ví!" rồi lùi lại**: nhích lúc đó là đụng lưng. Hở ≥ 2 chỗ quá 1,6 s là bị chen ngang. Đứng sát khi ông lùi thì chỉ bị đẩy lùi một bước, không thua (khác màn 32 từ chối người xin chen) | đụng lưng ở lần quay đầu thứ 2, khi ông ấy còn 1 bước tới quầy | `line.bump`, `line.cut`, `line.slow` |
| 43 · 18 s · timing | Thang Máy Kiên Nhẫn | Đèn tầng **báo "G" giả** + "ting" 2 lần, cửa vẫn đóng. Thang tới thật thì cửa trượt mở + ▲ xanh. Nút gọi nhấp nháy chỉ làm thang đi lố 1 tầng (khác màn 22 tìm nút 18) | bước vào lúc cửa còn đang hé, hoặc để cửa đóng mất | `lift.bonk` (bẫy), `lift.late`, `lift.slow` |
| 44 · 15 s · troll-ui | Ký Tên Nhanh Tay | Giữ ● kéo theo nét chấm tới ô ✗. Tới 80 % thì **ô ✗ trượt đi**, phải đuổi theo. Nhấc tay là ký lại; lệch > 60 px là lem giấy | trượt tay khỏi nét khi đã ≥ 85 % | `sign.smudge`, `sign.slow` |
| 45 · 14 s · misdirection | Chốt Đơn Phút Cuối | 3 s "Sắp mở bán" (chạm vô hại), rồi nút đổi theo nhịp: **xanh "CHỐT ĐƠN" (thật)** → đỏ "⚠️ HẾT HÀNG?" / vàng "GIÁ +50%" (giả, không bao giờ 2 cái giả liền nhau). Nhịp nhanh dần về cuối (khác màn 35 giữ nút qua lúc "dò sóng") | "bấm vội": chạm trong 0,25 s ngay sau khi xanh vừa đổi sang giả | `order.panic` / `order.overpay` (bẫy), `order.slow` |

- **Gợi ý:** 3 câu mỗi màn (VI + EN), mở ở lần thua thứ 3 / 6 / 10 (`hintFor`), từ mơ hồ tới rõ, chỉ vào manh mối chứ không giải hộ. Cộng thêm 3 câu "thương hại" trong `balance.ts` (chuỗi thua 3 / 5 / 8) và mức nới tay (vd. màn 41 đổi chỗ chậm hơn, màn 44 dung sai nét rộng hơn).
- **Câu bào chữa:** mỗi màn ≥ 4 câu riêng (tier 1/2/3 + 1 câu sát nút), và một dòng mô tả trong Sổ bào chữa.
  - Tag bẫy (`wake.snooze`, `lift.bonk`, `order.*`) được thêm vào `FOOLED_TAG`, nên câu nhóm `bait_trap` được ưu tiên và máy rung kiểu "dính bẫy".
  - Màn 41 và 43 có mechanic `timing`, nên dùng nhóm câu `timing_rhythm`.
- **Dọn dẹp:** màn chỉ dùng `ctx.on` / `ctx.onTouch` (tự gỡ khi chơi lại) và trạng thái nội bộ, không timer riêng. Test "chơi lại không rò rỉ listener / trạng thái" chạy cho cả 5 màn.
- **Màn hình dọc, một tay:** nút chính ở nửa dưới. Đã quét trên Chrome ở 360×640 / 375×667 / 390×844 / 430×932: không tràn, không nút ngoài màn hình, thử lại < 0,5 s, 0 lỗi console.
- **Lưu ý:** thử thách ngày giờ chọn trong 45 màn, nên thử thách của ngày cập nhật có thể khác với trước khi cập nhật (chuỗi ngày không bị ảnh hưởng).

### Test
- **[tests/levels-extra.test.ts](tests/levels-extra.test.ts)** (143 test, mỗi kịch bản chạy với 5 seed):
  - thắng / thua thường / thua sát nút (có nút "Gỡ gạc ngay") / hết giờ cho từng màn, và các tình huống riêng của từng cú lừa;
  - gợi ý mở theo số lần thua;
  - tag thua dẫn tới đúng ngữ cảnh câu bào chữa.
- **[tests/registry.test.ts](tests/registry.test.ts)** chạy mọi kiểm tra theo màn cho cả gói mới:
  - đúng vị trí, thời gian lấy từ bảng cân bằng, thông số không gõ sai tên;
  - ≥ 3 câu bào chữa có câu sát nút, gợi ý + 3 câu thương hại;
  - chơi lại không rò rỉ.
- **Toàn dự án lúc đó:** 1436 test.

## Gói 2 (màn 46–50, mỗi màn ghép 2 cơ chế) + Mini-Boss (màn 51)

Tiếp nối sau màn 45, cùng quy ước như gói "Đời Thường": không đánh số lại màn nào, màn 40 vẫn là chung kết của hành trình chính.

| Màn | Tên | Cơ chế 1 + cơ chế 2 | Thua sát nút khi… | Tag |
|---|---|---|---|---|
| 46 · 20 s | Nháy Mắt Đổi Chỗ | **Theo dấu** con mèo nháy mắt dưới 1 trong 4 ly qua 6 lần đổi chỗ đều nhịp (lần cuối luôn có ly của mèo) + **ly mồi** lắc "Meo~" lúc chọn. Không chạm được khi đang xem / đang đổi. | chọn đúng ly mèo vừa rời ở lần đổi **cuối cùng** | `wink.wrong`, `wink.bait` (bẫy), `wink.slow` |
| 47 · 18 s | Giữ Tay Đừng Rung | **Giữ yên** ly nước 4,5 s (xê dịch > 22 px là đổ) + **3 thông báo giả** ("Pin 1%", "Có quà", "Mẹ đang gọi"). Nhả tay = bưng lại từ đầu, **không thua** (cuộc gọi thật / chuyển app cũng nhả mọi ngón). | đổ nước hoặc chạm thông báo khi đã ≥ 85 % (cuộc gọi giả rơi đúng 85 %) | `steady.spill`, `steady.bait` (bẫy), `steady.slow` |
| 48 · 15 s | Đếm Ngược Lệch Pha | **Chạm đúng nhịp 0** (±0,2 s) + **sau số 3 nhịp đổi** (⚡ nhanh lên / 🐢 chậm lại, có báo bằng màu vòng tròn), 2 vòng, vòng 2 đổi ngược chiều. | lệch < 0,45 s, hoặc bất kỳ lần trượt nào ở vòng 2 | `count.early`, `count.late` |
| 49 · 14 s | Hàng Chờ Đổi Làn | **Chọn làn** (3 quầy, đổi làn là xuống cuối hàng + 0,5 s đi bộ) + **làn đang đứng bị kẹt** "🎟️ Ơ khoan, mã giảm giá!" (đèn vàng báo trước 0,6 s, kẹt 9 s). | hết giờ khi chỉ còn 0–1 người phía trước | `lane.slow` |
| 50 · 20 s | Nút Thật Biết Nghĩ | **2 nút mồi "TÔI MỚI THẬT ✅"** + **nút thật chỉ bấm được lúc 🤔 đứng nghĩ**, chạm lúc nó chạy thì nó né; mỗi lần trúng nó nghĩ nhanh hơn (×0,8). Cần 3 lần. | chạm nút mồi khi chỉ còn 1 lần nữa | `think.bait` (bẫy), `think.slow` |

### Mini-Boss "Bác Bảo Vệ Gác Cổng" (màn 51 · 30 s · mixed · 3 pha)
Mỗi pha có quỹ thời gian riêng. Chuyển pha có banner "PHA n/3" + viền nhấp nháy; trong lúc banner hiện, chạm bị bỏ qua và không bị trừ thời gian.

| Pha | Thử thách | Thua |
|---|---|---|
| 1 · Mật Khẩu Màu (9 s) | Chữ ĐỎ / XANH / VÀNG in bằng màu mực **khác** nghĩa của chữ, đổi theo nhịp 1,8 s. Bấm ô màu theo **chữ**, 3 lần | bấm theo màu mực (`guard.p1.wrong`), hết quỹ thời gian |
| 2 · Ký Sổ Ra Vào (9 s) | Giữ "KÝ SỔ" 2,4 s (nhả tay = ký lại). Ở 75 % bác hét "Ê! Đứng lại!" + nút mồi "XIN LỖI BÁC 🙇" | chạm nút mồi (`guard.p2.bait`, **sát nút**), hết quỹ thời gian |
| 3 · Chạy Qua Cổng (12 s) | Chạy khi barie dựng **hẳn** lên (đèn xanh), 2 lần. Sau lần 1, nhịp đổi: barie lên lưng chừng rồi sập trước khi mở thật | đâm vào barie (`guard.p3.bonk`), hết quỹ thời gian; **mọi lần thua ở pha 3 là sát nút** |

- Câu bào chữa: `51-gate-guard` nằm trong `MULTI_PHASE_BOSS_LEVELS` và tag `guard.*` khớp nhóm boss, nên thua ở Mini-Boss ưu tiên câu `multi_phase_boss`. Thua sát nút thì ưu tiên `near_miss` trước (thứ tự ưu tiên chung).
- Màn 51 cũng nằm trong `TWIST_LEVELS`, nên qua màn được tính cho danh hiệu "Kẻ Phản Kháng Quy Luật".

### Tinh chỉnh Mini-Boss (sau playtest nội bộ)
| Khía cạnh | Trước | Sau |
|---|---|---|
| Banner chuyển pha | 0,9 s, chỉ tên pha | **1,1 s**, tên pha **+ luật của pha** ("Bấm theo CHỮ…", "Giữ để ký, đừng xin lỗi", "Chỉ chạy khi đèn XANH"). Quỹ thời gian pha chỉ chạy sau banner; chạm lúc banner hiện bị bỏ qua |
| Đổi trạng thái dưới ngón tay | chữ ở pha 1 / barie ở pha 3 đổi đúng lúc chạm thì bị tính theo trạng thái mới | **GRACE 0,15 s**: chạm ngay khi chữ vừa đổi vẫn tính theo chữ vừa thấy; chạm khi barie vừa bắt đầu hạ vẫn tính là "đang lên" |
| Chạm đúp | chạm thứ 2 rơi vào chữ mới / barie đang hạ → thua | **LOCK 0,2 s** sau mỗi câu đúng / mỗi lần chạy: các chạm thừa bị bỏ qua (LOCK > GRACE nên không thể "chạy 2 lần" bằng chạm đúp) |
| Ô màu pha 1 | 88 px, khe 16 px, slop 8 px (vùng chạm chồng nhau); **dùng tâm làm mép trái nên ô thứ 3 tràn 12 px ra ngoài màn hình** | **92 px, khe 22 px, slop 6 px** (vùng chết 10 px giữa hai đáp án), canh giữa (x 20 → 340), nằm ở nửa dưới |
| Nút mồi pha 2 | cách nút giữ ~98 px (ở 640 px) | cách **≥ 124 px** (đo được ở H=640); mọi nút chính ở nửa dưới màn hình |
| Trạng thái khi chuyển pha | một phần reset | `next()` reset sạch: ngón đang giữ, khóa, độ trễ chữ, barie (xuống), thời gian barie |
| Thua sát nút | chỉ có phản hồi chung của engine | thêm một dòng ngắn "😱 Sát nút! Còn n lần chạy là về nhà" / "Ký sắp xong rồi". Camera zoom vào **đầu barie** (thứ đã hạ bạn). Câu bào chữa: câu "sát nút" riêng của màn, hoặc nhóm `near_miss` → `multi_phase_boss` |

Trên Chrome (360×640), một lần thua ở pha 3 cho thấy:
- "SUÝT!!!", "😱 Suýt thành huyền thoại", câu bào chữa "Con đã tới tận cổng rồi mà!";
- dòng gỡ gạc 93 %, nút "⚡ Gỡ gạc ngay" ở nửa dưới (cao 64 px);
- thử lại mất 89 ms.

Test: **[tests/level-51-tuning.test.ts](tests/level-51-tuning.test.ts)** (71 test, 5 seed) kiểm:
- nhịp chuyển pha và quỹ thời gian chờ banner;
- trạng thái sạch khi sang pha;
- GRACE / LOCK ở cả hai chiều (vẫn thua khi quá hạn);
- hình học hit-box, vùng chết giữa hai ô;
- không kẹt giữ khi nhả ngoài nút hoặc khi hệ thống nhả;
- thua sát nút + câu bào chữa đúng ngữ cảnh;
- thử lại về pha 1 sạch.

### Sửa thêm trong đợt này
- **Chạm bị hủy không bao giờ là một cú bấm** (`Input.cancelled`):
  - `pointercancel` (vuốt mép, cuộc gọi đến), chuyển app và mất focus đều phát sự kiện "nhả tay"; màn 41 (bấm khi nhả tay) từng có thể coi đó là bấm "Báo lại";
  - giờ màn 41 bỏ qua các lần nhả này;
  - màn 47 không coi nhả tay là thua vì cùng lý do.
- **Build:**
  - chunk `levels` vượt ngân sách 300 kB, nên được chia làm 2 (01–25 / 26–51);
  - bản chia đầu tiên **làm hỏng game trên trình duyệt** (`ReferenceError … before initialization`), vì Rollup dời `core/draw` vào chunk màn, tạo vòng nạp giữa hai chunk; Vitest không chia chunk nên không bắt được lỗi này;
  - sửa bằng chunk `kit` (vẽ, nhân vật, `types`, `Input`, `ui/dom`) không phụ thuộc chunk màn nào. Đã quét lại cả 51 màn × 4 cỡ màn trên bản build.

### Test
- **[tests/levels-extra2.test.ts](tests/levels-extra2.test.ts)** (184 test, mỗi kịch bản chạy với 5 seed):
  - mỗi màn: thắng / thua thường / thua sát nút (có "Gỡ gạc ngay") / hết giờ / cú lừa riêng;
  - Mini-Boss: đủ chuyển pha (banner, bỏ qua chạm, quỹ thời gian riêng) và thua ở từng pha;
  - gợi ý 3 / 6 / 10, nối tag câu bào chữa, bản vá chạm bị hủy của màn 41.
- `registry.test.ts` chạy mọi kiểm tra theo màn (vị trí, cân bằng, câu bào chữa, gợi ý + thương hại, **chơi lại không rò rỉ listener / trạng thái**) cho cả 41–51.
- **Toàn dự án:** **1721 test** lúc tinh chỉnh Mini-Boss (nay là 1845, xem màn 52 bên dưới).

## Boss tổng kết "Ảo Thuật Gia Lắm Chiêu" (màn 52 · 28 s · misdirection · 3 pha)

Màn chốt cụm 46–51 (spec gọi là "màn 35"; game đánh số nối tiếp nên là **màn 52**, đứng ngay sau Mini-Boss 51). Mọi cú lừa của cụm quay lại dưới dạng **đánh lạc hướng**: ảo thuật gia la hét, chỉ trỏ, bung thông báo thắng giả. Nhưng mỗi pha có **một tín hiệu thật** in ngay trên banner, và tín hiệu đó không bao giờ nói dối.

| Pha (quỹ thời gian) | Mồi đánh lạc hướng | Tín hiệu thật | Thua |
|---|---|---|---|
| **1 · Lá Bài Thật** (7 s) | Nhãn "CHỌN TÔI! ✨" nhảy giữa 2 lá giả theo nhịp 0,8 s, lá giả còn lại nhấp nháy viền; ở lượt chọn cuối, nhãn đổi thành "⭐ LÁ THẬT" (một ngôi sao bay **trên** lá giả) | ⭐ nhỏ nằm **trong góc** lá thật, luôn ở đó; chia bài lại sau mỗi lần chọn đúng | Chọn lá giả → `magic.p1.label` |
| **2 · Mũ Phép** (8 s) | Giữ "GIỮ MŨ PHÉP" 2,4 s; ở 45 % và 80 % bung banner "🎉 TA-DA! XONG RỒI!" kèm tiếng *ding* | Thỏ 🐰 ló ra, thanh và nút chuyển **xanh** "THẢ TAY! 🐰". Thả lúc khác chỉ làm mũ rỗng lại; giữ quá 1,4 s thì thỏ trốn, thanh về 60 % (mất thời gian, không thua) | Thả tay khi TA-DA giả → `magic.p2.fake` |
| **3 · Hộp Bí Mật** (9 s) | Sau lần trúng đầu, một tiếng trống **lệch nửa nhịp** chen vào; trước lần trúng cuối, bảng "🏆 CHÚC MỪNG! BẠN ĐÃ THẮNG" bung ra với nút "NHẬN CÚP" | **Vòng tròn** khép vào nút "MỞ HỘP 🎁" mỗi 1,1 s (nút chuyển xanh trong cửa sổ ±0,2 s); 3 lần trúng | Chạm hộp lệch vòng → `magic.p3.offbeat`; nhận cúp giả → `magic.p3.fakewin` |

### Luật công bằng
- **Banner 1,1 s** mỗi pha (tên pha + luật). Quỹ thời gian chờ banner, chạm trong lúc đó bị bỏ qua. Tổng 24 s + 3,3 s banner ≤ 28 s.
- **REACT 0,18 s**: mồi vừa xuất hiện dưới một ngón tay đã đang thả/chạm thì không bắt lỗi (TA-DA giả, cúp giả); chỉ phạt khi bạn *phản ứng* theo mồi.
- **LOCK 0,25 s** sau mỗi lần chọn đúng / trúng nhịp. Mỗi lần vòng khép chỉ được tính một lần, nên chạm đúp không bao giờ gây thua.
- Chạm bị hệ thống hủy (chuyển app, vuốt mép) không bao giờ được tính là "thả tay": không thua vì mồi, cũng không qua pha miễn phí.
- Lá bài 92 px, khe 22 px, slop 6 px (có vùng chết giữa hai lá), canh giữa x 20 → 340. Mọi nút chính ở nửa dưới. Cúp giả cách nút "MỞ HỘP" ≥ 90 px (đo được 165 px ở H = 640). Vòng nhịp lúc to nhất vẫn nằm gọn trong 360 px.
- Không dùng timer / interval / rAF riêng: mọi trạng thái nằm trong `update(dt)` của lần chơi, listener do `ctx.onTouch` tự gỡ khi thua / thắng / chơi lại / thoát.

### Sát nút, câu bào chữa, gợi ý
- **`nearMiss`**: mọi lần thua ở pha 3 (closeness 0,93), và thả tay theo TA-DA giả khi thanh ≥ 75 % (≥ 0,88). Màn hiện thêm dòng "😱 Sát nút! Còn n nhịp là mở hộp" / "Thỏ sắp ló ra rồi", camera zoom vào chính cú lừa. Thua ở pha 1 không bao giờ là sát nút.
- **Câu bào chữa**: `52-magic-show` nằm trong `MULTI_PHASE_BOSS_LEVELS`, tag `magic.*` thuộc nhóm boss. 3 mồi (`p1.label`, `p2.fake`, `p3.fakewin`) là tag "bị lừa" (`FOOLED_TAG`, rung `trap_punish`) nên được thêm `bait_trap`; `p3.offbeat` được thêm `timing_rhythm`. Thứ tự ưu tiên: `near_miss` → `multi_phase_boss` → `bait_trap` / `timing_rhythm`. Màn có 7 câu riêng (có câu `close`), cùng 8 mục "nghe khi…" cho Sổ Bào Chữa (VI/EN).
- **Gợi ý theo số lần thua** (3 / 6 / 10), mơ hồ dần đến rõ, không giải hộ cùng lúc: (1) "mỗi pha có một dấu hiệu nhỏ không nói dối" → (2) ngôi sao nằm trong góc + thỏ → (3) nhìn vòng, cúp sớm là giả. Có thêm 3 câu thương hại, và mercy nới `WINDOW`, `LABEL_T`, `RABBIT_T`, `FILL`.
- Màn được tính vào danh hiệu "Kẻ Phản Kháng Quy Luật" (`TWIST_LEVELS`).

### Đo trên Chrome (360×640, bản build, chạm thật)
Script chạy qua cả 3 pha bằng `PointerEvent` thật. Để đọc trạng thái màn, `__dev` có thêm `dbg()`, chỉ bật với `?perf`.
- Thanh đạt 55 % thì TA-DA giả hiện; thỏ ló ra thì nút chuyển xanh.
- Pha 3: 2 lần trúng nhịp, cúp giả bung ra, chạm "NHẬN CÚP" → thẻ "SUÝT!!!", "😱 Suýt thành huyền thoại", dòng gỡ gạc 93 %, câu bào chữa nhóm `near_miss`.
- Nút "⚡ Gỡ gạc ngay" ở y 515–579 (trong 640), không tràn ngang (scrollWidth 360).
- Thử lại mất 10 ms, về pha 1 sạch. 0 lỗi console.

### Test
- **[tests/level-52-magic-show.test.ts](tests/level-52-magic-show.test.ts)** (119 test, kịch bản chạy với 5 seed):
  - registry: vị trí 52 ngay sau 51, 51 màn trước giữ nguyên, validator sạch, metadata, nối câu bào chữa, gợi ý 3/6/10;
  - thắng trọn 3 pha (bỏ qua cúp giả);
  - chuyển pha: banner, quỹ thời gian chờ, trạng thái sạch;
  - mỗi mồi: thua thường hoặc sát nút đúng pha, kèm câu bào chữa đúng nhóm;
  - REACT, LOCK, mỗi lần vòng khép chỉ tính một lần;
  - nhả tay ngoài nút / chạm bị hủy không kẹt và không gây thua;
  - hết giờ từng pha;
  - chơi lại: listener về 0 sau `stop()`, trạng thái giống hệt lần đầu.
- `registry.test.ts` tự chạy các kiểm tra chung cho màn 52; các test đếm số màn đổi 51 → 52.
- **Toàn dự án:** **1845 test**.

## Quét P0 trước phát hành v1

Bắt đầu đợt quét: typecheck sạch, **1845/1845** test đạt (thêm 2 lần chạy xáo thứ tự, không test nào flaky), build không cảnh báo. Sau đó quét bản build trên Chrome thật.

| Nhóm | Đã kiểm (bản build, Chrome) | Kết quả |
|---|---|---|
| Luồng game & thử lại | 52 màn × 4 cỡ (320×568, 360×640, 390×844, 430×932): thua → thẻ bào chữa → thử lại; thắng → thẻ thắng | Thử lại ≤ 168 ms, trạng thái sạch (không ngón kẹt, không slow-mo, đúng 1 màn được mount), 0 lỗi console |
| Xuống nền | Đang giữ ở pha 2 boss 52, đúng lúc TA-DA giả hiện, app xuống nền 0,8 s | Tạm dừng, ngón được thả, **không tính thua**, đồng hồ đứng, âm thanh tạm dừng; quay lại chơi tiếp được sang pha 3 |
| Lưu trữ | 10 kiểu dữ liệu hỏng × cả 14 key; `localStorage` ném lỗi (ẩn danh / chặn dữ liệu) | Vẫn vào game, chơi, thua, thử lại được; 0 lỗi console |
| Link thách đấu | 12 link (rỗng, rác, sai checksum, 5000 ký tự, mã hóa URL hỏng, màn 99, chèn HTML/script, qua `#c=`) × có / không WelcomeBack | Link hỏng về menu kèm toast; script chèn không chạy; link đúng mở thẻ nhận kèo và vào màn được |
| Thẻ không cuộn | Menu, Thử Thách Mỗi Ngày, WelcomeBack, nhận kèo, chọn màn ở 320×568 và 360×640 | Mọi nút trong màn hình, không tràn ngang |
| Dọn dẹp | Rà mọi `setTimeout` / `setInterval` / rAF / listener ngoài các màn | Đều được hủy khi đóng thẻ hoặc chuyển cảnh |

### Đã sửa
- **Thẻ thắng ở 320×568** (màn 25, 28, 33, 35, 52 có tên dài 2 dòng): hàng "📸 Ảnh / 📋 Chép / ⚔️ Thách" bị đẩy xuống phần phải cuộn trong thẻ. Đã thêm bậc gọn cho màn cao ≤ 600 px: ẩn "Khoảnh khắc cười" (vẫn có trong ảnh chia sẻ) và thu khoảng cách, nên hàng chia sẻ hiện mà không cần cuộn. Quét lại 52 màn ở 320×568: 0 vấn đề.
- **Gợi ý cài app bị ẩn mãi** khi mốc "đã đóng" nằm ở tương lai (đồng hồ máy chỉnh lùi, hoặc dữ liệu bị sửa): giờ chỉ ẩn khi mốc nằm trong 7 ngày *đã qua*.
- **Test:** thêm 22 test hồi quy cho 3 key nhỏ (câu thách đấu, gợi ý cài app, debug) với dữ liệu hỏng, và cho mốc thời gian tương lai. Toàn dự án **1867 test**.

### Xác minh v1 (bản build, Chrome 390×844, autoplay chỉ sau cử chỉ)
Đợt này không phát hiện lỗi mới, không cần sửa code.
- **Âm thanh:** khóa trước lần chạm đầu, chạy ngay sau đó. 12 vòng thắng / thua / sát nút liên tục: tối đa 8 voice (giới hạn 32), tắt hết sau đó. Xuống nền → suspended, quay lại → running. Tắt tiếng ở HUD: lần thua sát nút không phát âm nào, lựa chọn được lưu.
- **Nút "Thử lại":**
  - nằm ở y 652–721 / 844, cao 70 px, cách nút chia sẻ 20 px;
  - chạm trong 220 ms đầu bị bỏ qua;
  - 15 chạm trong 1 khung hình → đúng 1 lần chơi lại;
  - 20 vòng thua → thử lại liên tục: sạch (không slow-mo, không timer sót).
- **Chia sẻ:**
  - có Web Share → gửi chữ + link;
  - không có Web Share → copy vào clipboard + toast;
  - clipboard bị chặn → bảng copy tay.

  Nút chia sẻ chỉ nhận chạm sau 600 ms (chống bấm nhầm).
- **Thách đấu trọn vòng:** từ thẻ thắng màn 5 (6 lần thua) tạo link `BT-5-6-3-…` kèm câu trêu → người mới mở link thấy "Màn 5 · thua 6 lần" → thắng ở lượt 1 → "Vượt Mặt Báo Thủ".
- **Đa chạm:** ngón thứ 2 chạm chỗ khác không làm mất trạng thái giữ; trang không cuộn, không zoom.
- **PWA:** manifest dọc / standalone; 8 icon (kể cả maskable) đều trả 200; service worker đã kích hoạt; có thẻ iOS và `viewport-fit=cover`.
- **Tai thỏ giả lập** (inset 47 px trên / 34 px dưới): menu, WelcomeBack, màn 52, thẻ thua, thẻ thắng, thẻ nhận kèo đều không có nút nằm dưới tai thỏ hay thanh home.

### Chưa làm được trong code (cần quyết định / thiết bị)
- Thư mục dự án chưa là git repository (không gắn tag / quay lại bản cũ được).
- ~~Phiên bản vẫn là 0.2.0.~~ Đã đổi sang **1.0.0** (`package.json`; màn hình tiêu đề hiện `v1.0.0 · ngày giờ build`).
- Chưa kiểm trên iPhone / Android thật và webview Zalo (checklist ở mục "Tự kiểm trên điện thoại").

## Hướng dẫn đầu màn: đủ thời gian để đọc (sau v1.0.0)

Trước đây câu hướng dẫn chỉ hiện cố định 1,1 s, câu dài đọc không kịp. Giờ ([core/introTiming.ts](src/core/introTiming.ts)):
- **Thời gian theo độ dài câu:** 1,2 s + 0,025 s × số ký tự, trong khoảng **2–3,2 s** (màn 1: 2,3 s, màn 52: 2,7 s). Trong lúc đó màn đứng yên, đồng hồ chưa chạy.
- **"👆 Chạm để bắt đầu"** hiện mờ dưới câu hướng dẫn sau 0,8 s. Chạm vào vùng chơi (tính khi **nhấc ngón**) là vào màn ngay, nên cú chạm này không lọt vào màn thành một lần nhấn hay thả. Chạm trước 0,8 s bị bỏ qua để tránh lỡ tay.
- **"Thử lại ngay"** vẫn 0,3 s, không có dòng "Chạm để bắt đầu" (đo trên Chrome: chơi lại được sau 209 ms).
- Test: [tests/intro-timing.test.ts](tests/intro-timing.test.ts) (52 màn × 2 ngôn ngữ đều nằm trong 2–3,2 s, ngưỡng chạm, banner).

## Bản vá sau v1.0.0 (chưa có phản hồi người chơi thật)

Mẫu phản hồi playtest vẫn để trống, nên bản vá **không chỉnh độ khó hay gợi ý mò**: chưa có số liệu, đổi tùy tiện dễ làm hỏng chính các màn đang vui. Bản vá chỉ gồm các lỗi kiểm chứng được trên code và Chrome:

| Nhóm | Lỗi | Sửa | File |
|---|---|---|---|
| Thách đấu | Câu thách đấu đọc "…trong Bình Tĩnh Nào, Cậu Bé!." (tên game đã có "!") | `renderLine` bỏ dấu chấm thừa sau "!" / "?" (dấu "..." giữ nguyên) | `src/systems/ChallengeLines.ts` |
| Thách đấu | Chưa có gì khóa độ dài tin nhắn | Test trường hợp xấu nhất (tên màn dài nhất, 99 lần thua, danh hiệu, câu bào chữa dài nhất, URL dài): 406 ký tự ≤ 600, nên dán cả tin vào ô "Nhập mã" vẫn đọc được; dòng đầu ≤ 160 và mở đầu bằng "⚔️"; link nằm riêng một dòng | `tests/friend-challenge.test.ts`, `tests/challenge-lines.test.ts` |
| Nút mobile | 320×568: "⚔️ NHẬN KÈO NGAY" chỉ cao 43 px, "Đóng" cách 7 px, 🔄 36 px | Sàn chiều cao cho các thẻ nổi (đã bù tỉ lệ co của stage): nút chính ≥ 50 px thật, "Đóng" / 🔄 ≥ 44 px, khoảng cách "Nhận kèo" → "Đóng" 12 px | `src/styles.css` |
| Nút mobile | Nút chính cao hơn → ở 360×640 hàng chia sẻ của thẻ thắng (màn 29, 33) bị đẩy vào vùng cuộn | Bậc thu gọn thẻ thắng nới từ ≤ 600 lên ≤ 680 px | `src/styles.css` |
| Boss | Lúc thẻ hướng dẫn hiện, banner pha 1 của boss 38 / 51 / 52 nằm ngay bên dưới, chồng chữ | Banner pha chỉ vẽ khi màn đã chạy (`ctx.time > 0`), sau đó hiện trọn 1,1 s | `src/levels/38-boss-gauntlet`, `51-gate-guard`, `52-magic-show` |
| Mọi màn | Thẻ hướng dẫn mờ dần 0,5 s (`ease-in`), còn che vùng chơi khi màn đã bắt đầu | 0,22 s `ease-out` | `src/styles.css` |

Quét lại 52 màn × (thua, thử lại, thắng) ở 320×568, 360×640, 390×844: 0 vấn đề, 0 lỗi console, thử lại ≤ 252 ms. Các thẻ menu, Thử Thách Mỗi Ngày, WelcomeBack, nhận kèo, chọn màn ở 320×568: mọi nút trong màn hình.

## Cập nhật nội dung v1.2: màn 53–56

Bốn màn mới nối sau boss 52. Mỗi màn có đúng một cú lừa, tín hiệu thật luôn hiển thị; 15–18 s; nút chính ở nửa dưới màn hình.

| Màn | Cơ chế | Cú lừa | Tín hiệu thật | Thua sát nút (`nearMiss`) |
|---|---|---|---|---|
| **53 · Ví Rỗng Nút Thanh Toán** (16 s, troll-ui) | Ví 50k, trà sữa 42k, 4 khoản phí tick sẵn (tổng 71k). Bỏ tick cho vừa ví rồi "THANH TOÁN" | Lần đầu giỏ vừa ví, 0,8 s sau shop **tự tick lại "Bảo hiểm trà sữa"** (+9k, chỉ một lần) và báo "✨ Đã thêm lại Bảo hiểm cho bạn!". Nút mồi "HỦY ĐỂ TIẾT KIỆM 💸" | Dòng TỔNG đỏ ❌ / xanh ✅ so với ví | Trả tiền ngay sau lần tự tick lại ("😱 Vừa nãy còn đủ tiền mà!"), hoặc hết giờ khi giỏ đã vừa |
| **54 · Đèn Giao Thông Đổi Ý** (18 s, timing) | Qua 2 ngã tư, bấm "ĐI! 🚶" khi đèn xanh | Từ lần đỏ thứ 2, đèn **nháy xanh 0,35 s** khi số đếm ngược còn > 0 | Số đếm ngược về 0 + hình người đi bộ 🚶; nút chỉ xanh khi đèn xanh thật | Bấm đỏ sớm < 0,45 s, hoặc dính đèn giả ở ngã tư cuối |
| **55 · Gõ Mã Xác Thực** (15 s, misdirection) | Gõ OTP 4 số trên bàn phím cố định | Sau số thứ 2 (hoặc 3 s), tin **"🎁 KHUYẾN MÃI" đè lên trên** với mã trùng 3 số đầu, khác số cuối, kèm chip "📋 Dán mã" | Tên người gửi "🏦 NGÂN HÀNG"; tin thật vẫn ngay bên dưới | Sai đúng số cuối (gõ mã khuyến mãi hoặc lỡ tay) |
| **56 · Phút Bù Giờ Căng Não** (16 s, timing, đồng hồ 90:00 → 93:00) | Giữ để nạp lực, thả trong vùng xanh (62–78 %) để gỡ hòa; mỗi cú hỏng tốn ~0,9 s | Khán đài hô **"SÚT ĐI!! 📣"** lúc lực còn yếu; thanh lực rực **"MAX 🔥"** khi quá tay | Vùng xanh trên thanh lực, cố định | Hết giờ ngay sau cú sút lệch vùng xanh ≤ 5 % ("Dội cột dọc!" / "Chạm tay thủ môn!") |

**Công bằng:**
- 54: chạm ngay lúc xanh vừa tắt (≤ 0,12 s) vẫn được qua; khóa 0,3 s sau khi qua nên chạm đúp không thành vượt đèn đỏ.
- 55: bàn phím không bao giờ dịch chuyển; chip "Dán mã" cách bàn phím ≥ 90 px.
- 56: chạm bị hệ thống hủy không tính là sút; nhả tay ngoài nút vẫn sút.
- 53: nút mồi cách nút thanh toán ≥ 90 px.

**Câu bào chữa:**
- 4 họ tag mới `cart`, `light`, `otp`, `kick`, mỗi họ 5 câu riêng (có câu `close`), kèm mục "nghe khi…" (VI/EN).
- Tag "bị lừa" (`bait_trap`, rung `trap_punish`): `cart.cancel`, `light.fake`, `otp.spam`, `otp.paste`.
- 54 và 56 (cơ chế `timing`) thuộc nhóm `timing_rhythm`.

**Gợi ý:** 3 câu cho mỗi màn, mở ở lần thua 3 / 6 / 10, từ mơ hồ đến rõ; thêm 3 câu thương hại và mức nới dễ (`balance.ts`).

**Test:** [tests/levels-v12.test.ts](tests/levels-v12.test.ts) (163 test, mỗi kịch bản chạy với 5 seed). `registry.test.ts` tự chạy các kiểm tra chung (thứ tự, cân bằng, câu bào chữa, gợi ý, chơi lại không rò rỉ) cho cả 53–56. Quét trên Chrome ở 320×568, 360×640, 390×844: 0 vấn đề, 0 lỗi console. Toàn dự án **2058 test**.

## Test tự động (Vitest)

```bash
npm test            # chạy 1 lần (≈ 2 s), dùng cho CI
npm run test:watch  # chạy lại khi sửa code
```

- [tests/registry.test.ts](tests/registry.test.ts) (đủ 20 màn của gói):
  - Gói 20 màn nằm đúng vị trí 18–37 trong `LevelRegistry`, không trùng id hay slug, qua bộ validator của registry.
  - Thời gian chơi hợp lý; mọi núm chỉnh trong `balance.ts` đều tồn tại trong màn.
  - ≥ 3 lời bào chữa tiếng Việt riêng cho mỗi màn, không câu nào trùng trong toàn bộ kho; có gợi ý và câu thương hại.
  - **Reset sạch**: lượt mới y hệt lượt đầu, không rò rỉ listener.
- [tests/levels-gameplay.test.ts](tests/levels-gameplay.test.ts) (230 test, mỗi màn chạy với 5 seed ngẫu nhiên):
  - Thắng bằng đúng luật thật của màn.
  - Mỗi cú lừa → `fail_excuse` với đúng nhãn và một câu bào chữa hợp lệ.
  - `nearMiss` + "Gỡ gạc ngay" khi thua lúc gần đích hoặc sát giờ; thua vì hết giờ thì không tính là suýt.
  - Luật near-miss (`judgeLoss`) và các bước chuyển của `GameStateMachine`.
  - Bộ đếm về giá trị ban đầu sau "Thử lại ngay".
- [tests/harness.ts](tests/harness.ts): chạy **engine thật** (LevelManager, Input, GameStateMachine, ExcuseSystem, judgeLoss). Chỉ thay những phần không phải logic:
  - thời gian bước cố định 1/120 s;
  - `Math.random` có seed;
  - canvas giả (vẫn gọi `render()`);
  - ngón tay giả đưa thẳng vào `Input`.
  → Kết quả ổn định, không phụ thuộc đồng hồ thật.
- Đã thử cài 3 lỗi giả (đổi ngưỡng "Gỡ gạc ngay", cho bấm khi đèn tắt, đổi số lần né của dấu ×): bộ test bắt được cả 3.

---

## 5 màn mẫu (prototype gốc)

| # | Màn | Cơ chế | Mẹo / manh mối |
|---|---|---|---|
| 1 | Nút Nhút Nhát | Nút đánh lừa: nút chạy trốn ngón tay | Giữ yên ngón tay ở chỗ trống, nút sẽ tự rón rén lại gần (poster "BÌNH TĨNH", vòng tròn quanh ngón tay đầy dần) |
| 2 | Ngủ Gật Trong Lớp | Canh thời gian: giữ để ngủ | Lần quay lại thật luôn có "E hèm!". Hắt xì là quay giả. **Đạt 80% thì phấn gãy: nhịp nhanh gấp đôi, cảnh báo ngắn hơn, thầy nhìn lâu hơn, có khi quay lại 2 lần** |
| 3 | Bưng Phở Cho Ông | Vật lý: tháp 3 tô là con lắc lò xo | Kéo chậm và đều (dưới ~80 đơn vị/giây). Chờ mèo đi rồi hãy qua. Vũng nước làm trượt |
| 4 | Tắt Báo Thức | Tương tác môi trường | Nút TẮT là đồ giả (bấm vào còn kêu to hơn). Rút phích cắm, hoặc đè gối lên đồng hồ 3 giây |
| 5 | Đừng Chạm Gì Cả | Kiên nhẫn: UI troll | Mọi thứ hiện ra đều giả, kể cả thẻ thua (nút có lỗi chính tả, thanh thời gian vẫn chạy) |
