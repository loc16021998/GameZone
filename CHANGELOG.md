# Nhật ký cập nhật: Bình Tĩnh Nào, Cậu Bé!

Ghi chú cho người chơi ở trên; phần "Kỹ thuật" dành cho người phát triển. Phiên bản theo dạng `MAJOR.MINOR.PATCH`. Số phiên bản lấy từ `package.json` và hiện ở cuối màn hình menu (`v1.2.0 · ngày giờ build`). Người chơi cũ thấy ghi chú ngắn một lần, ở đầu menu ("Có gì mới", lấy từ [src/data/releaseNotes.ts](src/data/releaseNotes.ts)).

## [1.6.1] - 2026-12-08 · "Gọn gàng hơn"

### 🧹 Gọn gàng hơn
- **Nút "Đóng"** trên thẻ Thử thách hôm nay và Nhập mã thách đấu giờ có khung viền rõ ràng, nền phía sau tối hơn. Trên máy màn hình thấp, chữ "Đóng" không còn nằm lẫn lên nút CHƠI mờ phía sau nữa.
- **Sổ bào chữa:** bỏ con số phần trăm bị lặp hai lần ("0%" và "0/469 câu · 0%"), giờ ghi "Đã sưu tầm 0/469 câu".

## [1.6.0] - 2026-12-08 · "Đi đâu cũng bị lừa"

### 🆕 4 màn mới (65–68), giờ có tổng cộng 68 màn
- **🚌 Vẫy Xe Buýt Số 08.** Vẫy khi xe 08 vào vùng xanh ở trạm. Xe 80 cùng màu cam tới trước và bóp còi inh ỏi.
- **🔌 Ổ Cắm Nào Có Điện?** Pin còn 1%. Ổ dán nhãn "⚡ SẠC NHANH" lại đang tắt công tắc: nhìn đèn nhỏ phía trên.
- **📶 Bắt Wi-Fi Quán Cà Phê.** Danh sách Wi-Fi tự nhảy chỗ đúng lúc bạn chạm tay, còn "CafeMeo_FREE" thì nháy chữ "MIỄN PHÍ!".
- **📤 Nộp Bài Lúc 23:59.** Thanh tải vọt lên 99% rồi đứng im. Nộp lúc đó là thầy nhận file lỗi.

### ✍️ Chữ đẹp và đúng hơn
- **Thống nhất cách bỏ dấu:** cả game dùng một kiểu dấu thanh (khóa, hòa, hủy, khỏe, xóa…) thay vì lẫn hai kiểu cũ và mới.
- **Viền chữ sạch:** tiêu đề, banner "Suýt nữa!" và nút "Chơi lại" hết những vệt đường viền chạy xuyên qua giữa chữ.
- **Dễ đọc hơn:** chữ hai dòng không còn chạm dấu vào nhau (Ở, Ữ, ạ, ụ…), tên màn trong danh sách thoáng hơn, chữ trên iPhone mịn hơn.
- **Thông báo không che tiêu đề nữa:** lúc thua, "🎁 Mở khóa", "🏛️ Kỷ lục nhỏ mới" và băng "LÊN HẠNG" nằm gọn trong thẻ bào chữa, ngay dưới chữ "SUÝT!!!", thay vì đè lên nó.

### Kỹ thuật
- Màn mới: `src/levels/65-bus-wave`, `66-dead-socket`, `67-cafe-wifi`, `68-upload-deadline`. Họ tag bào chữa mới: `bus`, `plug`, `wifi`, `upload`. Tag "bị lừa" (`bait_trap`): `bus.eighty`, `plug.dead`, `wifi.free`, `upload.fake`. Test: `tests/levels-65-68.test.ts`.
- `tests/vi-spelling.test.ts`: kiểm mọi chuỗi tiếng Việt trong `src` (âm tiết hợp lệ, một kiểu bỏ dấu, Unicode NFC, khoảng trắng / dấu câu).
- `ui/ReportCard.ts` `cardRewards()` + `ui/TitleBanner.ts`: khi thẻ bào chữa đang mở, phần thưởng và danh hiệu mới hiện trong thẻ (test: `tests/card-rewards.test.ts`).
- `styles.css`: `paint-order: stroke fill` cho chữ có viền (font biến thiên Baloo 2), tăng `line-height` cho chữ tiếng Việt nhiều dòng, `-webkit-font-smoothing`.

## [1.5.0] - 2026-12-07 · "Ở nhà cũng không yên"

### 🆕 4 màn mới (61–64), giờ có tổng cộng 64 màn
- **🎒 Kéo Khóa Cặp.** Vuốt ngang ở đâu cũng được: khóa kéo trơn tru, trừ một chỗ có sợi chỉ thò ra. Qua đó phải nhích như rùa.
- **🗺️ Nhớ Đường Về Nhà.** Mẹ nhắn đường đúng một lần. Biển "Đường tắt" ở ngã ba thì nhiệt tình chỉ đường… ra chợ.
- **🍜 Mì Ăn Liền Ba Phút.** Ấm nước kêu TUÝT, em trai hô "Chín rồi!" lúc mới 2:00. Đồng hồ trên nắp mới là thật.
- **🍭 Mẹ Duyệt Đồ Ăn Vặt.** Vuốt trái bỏ, vuốt phải giữ. "Bánh Rau Xanh" nghe bổ lắm, nhưng nhãn đỏ là kẹo.

## [1.4.0] - 2026-12-07 · "Bốn cách mới để mất bình tĩnh"

### 🆕 4 màn mới (57–60), giờ có tổng cộng 60 màn
- **💌 Đang Soạn Tin….** Crush đang soạn, ba chấm tắt như đã xong… rồi lại hiện tiếp. Chỉ gửi khi tin nhắn đã tới.
- **💵 Cô Ơi Thối Thiếu.** Cô bán hàng cười tươi "Đủ rồi nha!" lúc còn thiếu đúng 5k. Nhìn máy tính tiền, đừng nhìn nụ cười.
- **🌧️ Né Vũng Nước Mưa.** Lá khô thì cứ chạy qua, nhưng đống lá có vòng gợn nước là vũng nước bị che.
- **🎫 Bốc Số Chờ Gọi.** Quầy B gọi đúng số của bạn trước, cũng ting-tong y hệt. Vé của bạn là quầy A.

### 🛠️ Nhẹ hơn một chút
- **Cài game nhẹ hơn ~115 KB:** game không còn tải sẵn ảnh xem trước link (ảnh chỉ dành cho Facebook / Zalo), nên bộ nhớ chơi offline giảm từ 789 xuống 675 KB.
- **Ảnh xem trước khi chia sẻ link** giờ ghi đúng "60 màn".

### Kỹ thuật
- Màn mới: `src/levels/57-typing-dots`, `58-short-change`, `59-puddle-dodge`, `60-queue-number`. Họ tag bào chữa mới: `typing`, `change`, `puddle`, `ticket`. Tag "bị lừa": `typing.fake`, `change.fake`, `puddle.hidden`, `ticket.wrongdesk`.
- `vite.config.ts`: `og-image.png` nằm trong `globIgnores` của service worker. `tests/share-meta.test.ts` kiểm số màn trên ảnh xem trước khớp với game.

## [1.3.0] - 2026-12-07 · "Thử thách ngày biết nói chuyện"

### 📅 Thử Thách Hôm Nay biết nói chuyện
- **Mở thử thách:** một câu chào theo ngày của chuỗi (ngày 1 / 2–3 / 4–7 / 8+), ví dụ "Ngày thứ 4 của chuỗi 'báo' đều đặn—hôm nay nhớ nhìn kỹ trước khi bấm nhé!".
- **Thua trong ngày:** một câu trêu kèm số lần đã "báo" hôm nay.
- **Qua thử thách:** một câu chúc mừng kèm chuỗi ngày.
- Không lặp lại câu vừa nói; không bao giờ ra "Chuỗi 0 ngày" hay "sau 0 lần".

## [1.2.1] - 2026-12-07 · "Cuối cùng thì gợi ý cũng chịu lên tiếng"

### 💡 Gợi ý khi thua nhiều (trước đây chưa từng hiện!)
- **Mỗi màn có 3 câu gợi ý, nhưng trước đây game chưa bao giờ đưa chúng lên màn hình.** Giờ chúng hiện trên thẻ thua, ngay dưới câu bào chữa: từ lần thua thứ 3 / 6 / 10, mơ hồ dần tới rõ.
- **Boss** (38, 39, 40, 51, 52) mở gợi ý sớm hơn, ở lần thua 2 / 4 / 7, vì mỗi lượt boss dài gấp đôi.
- Rút gọn các câu gợi ý dài nhất để đọc lướt kịp trên điện thoại.

### 🔊 Âm thanh
- **Hết cảnh hai đoạn nhạc thắng vang chồng lên nhau** ở 12 màn (26, 27, 35, 38–42, 44, 45, 47, 56). Màn nào có nhạc qua màn riêng thì game chỉ rung, không phát thêm; màn 56 giờ là tiếng khán đài vỗ tay.

### 🔗 Chia sẻ link đẹp hơn
- **Dán link game vào Facebook / Zalo / Messenger giờ có thẻ xem trước:** ảnh 1200×630, tên game, mô tả "56 màn chơi 15 giây…". Trước đây không có ảnh, mô tả còn ghi "40 màn".
- **Tin nhắn chia sẻ nào cũng có link:** "Độ nhọ hôm nay" có link mở thẳng thử thách hôm nay; phiếu kết quả và bản tóm tắt không kèm lời thách cũng có link vào game.

### 🛠️ Rà soát giao diện
- **Tên màn dài hết bị cắt mất:** thẻ hướng dẫn đầu màn hiện tên màn đầy đủ. Thanh trên cùng dùng chữ nhỏ hơn một chút cho tên dài nên hiện được nhiều chữ hơn.
- **Nút "📅 Hôm nay" ở màn chọn màn đọc được rồi** (trước đây chữ vàng trên nền vàng).
- **Nút phụ to hơn cho ngón cái trên máy màn nhỏ:** "‹ Quay lại", tab Tủ đồ, các nút "Danh hiệu / Sổ bào chữa / Hôm nay", 📸 / 📋 / ⚔️, "Tủ đồ", "Cài vào màn hình chính". Vùng chạm của VI/EN và "Có mã thách đấu?" cũng rộng hơn.

## [1.2.0] - 2026-12-03 · "Thua tiếp, nhưng ở chỗ mới"

### 🆕 4 màn mới (53–56)
- **🧋 Ví Rỗng Nút Thanh Toán.** Shop tick sẵn đủ thứ phí, gỡ xong rồi nó còn "tốt bụng" thêm lại giùm bạn. Nhìn dòng TỔNG, đừng nhìn nút xanh.
- **🚦 Đèn Giao Thông Đổi Ý.** Cột đèn có tâm trạng: nháy xanh trêu bạn khi còn đang đếm ngược. Không có người đi bộ 🚶 thì chưa phải xanh.
- **🔐 Gõ Mã Xác Thực.** Tin khuyến mãi lúc nào cũng tới đúng lúc bạn đang gõ OTP, và còn giống mã thật tới 3 số.
- **⚽ Phút Bù Giờ Căng Não.** Khán đài hô "SÚT ĐI!!" hơi sớm, thanh lực khoe "MAX 🔥" hơi lố. Chỉ vùng xanh là nói thật.

### 🛠️ Sửa lỗi & tinh chỉnh (từ sau v1.0.0)
- **Câu hướng dẫn đầu màn đọc kịp rồi.** Hiện 2–3,2 s tùy độ dài câu, có "👆 Chạm để bắt đầu" cho ai đã thuộc bài. "Thử lại ngay" vẫn nhanh như cũ.
- **Boss 38 / 51 / 52:** banner "PHA 1" hết bị thẻ hướng dẫn đè. Thẻ hướng dẫn cũng biến nhanh hơn khi màn bắt đầu.
- **Nút to hơn cho ngón cái trên máy màn nhỏ.** "⚔️ NHẬN KÈO NGAY" không còn nằm sát nút "Đóng" (trước đây cách nhau 7 px, giờ 12 px). Thẻ thắng hiện đủ hàng chia sẻ mà không phải cuộn.
- **Tin nhắn thách đấu** hết bị "Cậu Bé!." (thừa dấu chấm).
- **Nút "Cài vào màn hình chính"** không còn bị ẩn mãi khi đồng hồ máy chỉnh lùi.

### Kỹ thuật
- Màn mới: `src/levels/53-sneaky-cart`, `54-light-change`, `55-otp-code`, `56-stoppage-shot`.
- Câu bào chữa: họ tag mới `cart`, `light`, `otp`, `kick`. Tag "bị lừa": `cart.cancel`, `light.fake`, `otp.spam`, `otp.paste`.
- `src/core/introTiming.ts`: thời gian hiện hướng dẫn; `src/systems/WhatsNew.ts` + `src/data/releaseNotes.ts`: "Có gì mới".
- Kiểm tra trước khi phát hành: typecheck 0 lỗi, toàn bộ test đạt, build không cảnh báo. 4 màn mới quét trên Chrome ở 320×568, 360×640, 390×844.

## [1.0.0] - 2026-12-03 · "Chính thức được thua"

### 🎉 Ra mắt
- **52 màn** gây ức chế có tâm, trong đó **5 boss nhiều pha**: Bài Kiểm Tra Tổng Hợp, Cốc Nghịch Lý, Đêm Chung Kết, Bác Bảo Vệ Gác Cổng, Ảo Thuật Gia Lắm Chiêu.
- **Hàng trăm câu bào chữa** theo đúng kiểu thua, cùng **8 danh hiệu "Báo Thủ"** từ Tập Sự Cà Nhắc tới Huyền Thoại.
- **Thử Thách Mỗi Ngày** có chuỗi ngày, **Thách Đấu Bạn Bè** bằng link ("Vượt Mặt Báo Thủ" hay "Cùng một hội Báo Thủ"), và **lời chào khi quay lại** sau mấy ngày vắng mặt.
- **Chơi như app:** cài ra màn hình chính, màn dọc, chơi offline, một tay.

### Kỹ thuật
- Quét toàn bộ trước phát hành: 52 màn × 4 cỡ màn trên Chrome. Đã thử dữ liệu lưu trữ hỏng, `localStorage` bị chặn, link thách đấu hỏng / giả mạo, app xuống nền khi đang giữ, âm thanh (mở khóa, tắt tiếng, xuống nền) và PWA (manifest, icon, service worker).
