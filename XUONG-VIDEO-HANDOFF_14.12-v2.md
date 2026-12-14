# Xưởng Video: tài liệu bàn giao để làm tiếp ở phiên mới (bản 2)

> Dán file này vào đầu phiên mới và nói: "Đọc file này rồi làm tiếp dự án Xưởng Video."
> Ngày bàn giao: 14/12/2026, cuối ngày. Bản này **thay cho** file bàn giao 14.12 trước đó.

## 1. Người dùng và cách làm việc
- Người dùng làm marketing và nội dung. **Luôn trả lời bằng tiếng Việt**, dễ hiểu, ít thuật ngữ. Họ thường nói qua giọng nói, nên câu chữ có thể bị chép sai: câu nào không rõ thì hỏi lại.
- Họ dựng video ngắn cho **ngành thẩm mỹ: spa, phòng khám (clinic), bác sĩ da liễu**. Đội content cần một app dựng video **nội bộ**, giống CapCut về tính năng nhưng **là sản phẩm riêng**: không dùng tên, logo hay giao diện y hệt CapCut.
- Quy tắc làm việc người dùng đã đặt:
  - **Làm từng giai đoạn một. Xong mỗi đợt thì báo để người dùng kiểm duyệt.** Có gì chưa rõ thì cứ hỏi lại.
  - **CHƯA làm giai đoạn 4 (làm hàng loạt, xuất nhiều video)** cho đến khi người dùng cho phép.
  - **Làm và sửa trên bản web trước.** Chỉ đóng gói lại bản cài (Mac và Windows) khi bản web đã ổn.
  - Ưu tiên **chạy chắc chắn, giao diện dễ nhìn**. Đồ họa phải **đa dạng**, dùng được cho cả ngành, không bám 100% theo một video mẫu.
  - **Không thích màu cam.** Màu chữ, màu đồ họa phải **theo từng thương hiệu**.
  - Khi xem file của người dùng, **tiết kiệm token**: chỉ đọc thông số, chụp vài khung hình nhỏ, không xem cả video.

## 2. Quy trình làm video của người dùng (app đã sắp theo đúng thứ tự này)
1. Nhập file
2. **Dựng thô**: cắt khoảng trống và khoảng lặng trước, ráp các cảnh cho ổn định
3. Chữ, đồ họa (thẻ chữ hình khối, cảnh chèn)
4. Logo, nền (bộ thương hiệu)
5. Hiệu ứng
6. Âm thanh: nhạc nền, **sound effect**
7. Xuất video

## 3. Đường dẫn và nhánh
- Kho mã: `https://github.com/khhuyenmarcom/xuong-video`
- Bản web (GitHub Pages, tự cập nhật khi đẩy lên `main`): https://khhuyenmarcom.github.io/xuong-video/
- **Mọi việc trong phiên 14/12 (chiều tối) nằm ở nhánh `claude/beautiful-tesla-4pg6gl`, CHƯA lên `main`**, nên trang web vẫn là bản cũ (commit `191946a`).
  - Đã hỏi người dùng nhiều lần là có đưa lên `main` không, nhưng **chưa có câu trả lời**. Việc đầu tiên ở phiên mới: hỏi lại câu này.
  - Nếu người dùng đồng ý thì gộp nhánh vào `main` rồi đẩy lên, và báo người dùng mở lại trang (⌘ + Shift + R).
- Bản cài: trang Releases, bản mới nhất `v1.1.2`. Bản cài **chưa có** tính năng nào của Giai đoạn 3 và của phiên này.
- Máy người dùng: MacBook Pro 15 inch 2017, chip Intel, macOS Ventura, màn hình khoảng 1440×900, dùng Chrome.

## 4. Đã làm trong phiên này (nhánh `claude/beautiful-tesla-4pg6gl`, theo thứ tự commit)
| Commit | Nội dung |
|---|---|
| `3bfa6dc` | **Cắt khoảng lặng tự động** (nút trên thanh timeline, phím **L**) |
| `05bdbf8` | **Sắp app theo 7 bước** có đánh số, nút "Bước tiếp" |
| `c0f4115` | **Thư viện 15 mẫu đồ họa** chữ hình khối; các đoạn đè nhau trên timeline tách thành nhiều hàng; sửa lỗi chữ chèn bị lệch sau đầu phát |
| `4c35158` | **Màu đồ họa theo thương hiệu**, bỏ màu cam |
| `449f0c4` | **Bộ 13 tiếng động** do máy tự tạo |

### Chi tiết
- **Cắt khoảng lặng:**
  - Giải mã âm thanh ở 16 kHz (dùng chung `pcm16k`), tính độ to (dB) theo từng khung 20 ms. Ngưỡng tính theo mức nền và mức lời nói của từng file (`levels`, `silCuts`, `silPlan`).
  - Bảng chỉnh có: biểu đồ âm thanh (xanh là giữ, đỏ là cắt), "chỉ cắt khoảng lặng dài từ…", mức nhạy, thời gian chừa trước và sau lời nói.
  - Các đoạn ở lớp Video tự dồn sát nhau. Chữ, đồ họa, lớp phủ dời theo bằng hàm `remap`. Lớp Âm thanh giữ nguyên.
  - Nút "Dồn sát các đoạn" (`closeGaps`) dùng lại cùng logic này.
- **7 bước:** mảng `STEPS` (khóa: `lib`, `rough`, `text`, `brand`, `fx`, `audio`, `out`), hàm `paneOn(p)`. Hàm `setTab` hiện các ngăn của bước và nút Bước trước, Bước tiếp. Có 3 ngăn mới: `renderRough`, `renderAudio`, `renderOut`.
- **Đồ họa** (loại đoạn `kind:'gfx'` trên lớp `t`):
  - Mẫu khai báo trong đối tượng `G`, thứ tự trong `GORDER`. Mỗi mẫu gồm: `n` (tên), `grp` (nhóm), `len`, `y`, `f` (nội dung mặc định), `fs` (ô sửa ở cột phải), `paint(g,c,W,H,tl,u,T)`.
  - 15 mẫu:
    - Mở đầu toàn màn hình (`intro`), Tiêu đề đánh số kèm ảnh tròn (`head`), Câu hỏi của khách (`quest`)
    - Các ý hiện lần lượt (`chips`), Quy trình các bước (`steps`), Nên / Không nên (`dodont`), Thẻ trường hợp có ảnh (`cases`), Con số nổi bật (`stat`)
    - Trước / Sau (`ba`), Video thu nhỏ khung bo góc (`pip`)
    - Tên chuyên gia (`name`), Thẻ ưu đãi giá (`price`), Đánh giá của khách (`review`), Lưu ý (`warn`), Kêu gọi đặt lịch (`cta`)
  - Viết `*chữ*` (giữa hai dấu sao) để in đậm và tô màu nhấn (hàm `rich`, `richDraw`).
  - Ảnh minh họa lưu ở `c.img`, `c.img2`, `c.imgs[]` (id ảnh trong thư viện). Nút "Tải ảnh" trong cột phải dùng `#gfxFile`.
  - Chọn nền sáng hoặc tối (`c.th`), màu nhấn `c.acc`, phông `c.font`, cỡ `c.size`, vị trí `c.x`, `c.y`.
  - Khi đang dừng và đang chọn một đồ họa, đồ họa hiện đầy đủ để dễ sửa (`gHold`).
  - Mẫu `pip`: trong thời gian của đoạn này, video chính thu nhỏ vào khung bo góc trên nền sáng (`activePip`, `drawPip` trong `draw()`).
  - Ảnh xem trước các mẫu do `gThumb` tạo, lưu tạm theo mẫu, màu và nền.
- **Màu theo thương hiệu:**
  - Bộ thương hiệu có thêm `acc` (màu đồ họa) và `gth` (`light` hoặc `dark`).
  - Màu mặc định: **Mây** `#9b8fe0` trên thẻ tối, **GLOW** `#c49a6c` trên thẻ sáng. Khi chưa chọn thương hiệu dùng `GDEF_ACC = #3a3d45` (xám trung tính).
  - `applyBrand` đổi màu, nền và phông của mọi đồ họa.
  - **Các màu này là đoán.** Đã hỏi người dùng màu thật của Mây và GLOW, chưa có trả lời.
- **Tiếng động** (đối tượng `SFX`, tạo bằng `OfflineAudioContext`, xuất ra file WAV, cân độ to đỉnh 0,85):
  - 13 tiếng: Vút, Vút nhanh, Tăng dần, Bùm nhẹ, Pop, Bong bóng, Ting, Tin nhắn đến, Lấp lánh, Tách, Gõ phím, Chụp ảnh, Ka-ching.
  - Mỗi tiếng thành một file trong thư viện, có `m.sfx`. File tiếng không hiện ở danh sách nhạc.
  - `SFX_FOR` ghép mỗi mẫu đồ họa với một tiếng hợp. Các hàm: `sfxAllGfx` (thêm tiếng cho mọi đồ họa), `sfxAllCuts` (tiếng vút ở chỗ chuyển cảnh), `sfxForGfx`.
  - Người dùng **chưa nghe thử**. Phải hỏi tiếng nào chưa ưng.
- **Nhạc nền** (bước 6): thêm vào lớp Âm thanh từ giây 0, tự cắt bằng độ dài video, âm lượng 35%, có hiện dần và mờ dần.

## 5. Câu hỏi đang chờ người dùng trả lời
1. **Có đưa toàn bộ lên `main`** (trang web) để thử với video thật không?
2. **Mã màu thật** của Mây và GLOW (hoặc ảnh logo, bộ nhận diện).
3. **Nghe thử bộ tiếng động**: tiếng nào cần sửa.
4. Trong 15 mẫu đồ họa: mẫu nào cần sửa hoặc bỏ, và còn thiếu kiểu nào. Đã gợi ý: bảng giá nhiều dịch vụ, giới thiệu máy hoặc công nghệ, chứng nhận, hỏi đáp.
5. **Cảnh chèn tìm trên mạng**: dùng kho Pexels (người dùng tự lấy mã API miễn phí) hay chỉ tải từ máy lên. Chưa trả lời.
6. **"Add nền"** nghĩa là nền sau video, nền chữ hay nhạc nền? Chưa trả lời.
7. Nhập file xong, app có tự hỏi "Cắt khoảng lặng luôn không?" không? Chưa trả lời.
8. Mẫu Nên / Không nên hiện đang giữ xanh lá và đỏ: có cần theo màu thương hiệu không?

## 6. Video mẫu người dùng đã gửi (để tham khảo)
- `AI.mp4`: dài 46 giây, 576×1024, một bác sĩ da liễu nói trước camera, video đã cắt gọn sẵn.
- Kiểu đồ họa trong video:
  - Khung chat câu hỏi của khách
  - Nhãn "2 TRƯỜNG HỢP" kèm 2 thẻ ảnh
  - Nhãn đánh số "01 NẶN SAI KỸ THUẬT", chữ nhỏ ở trên, chữ rất to và đậm, ảnh minh họa da trong khung tròn
  - Hàng nhãn ý chính có biểu tượng, hiện lần lượt
  - Bố cục video thu nhỏ trong khung bo góc trên nền trắng xám có khối cong
  - Chuyển cảnh mờ sang trắng
- Phong cách: nền sáng, kiểu y khoa, ảnh minh họa tông hồng.
- Thư mục `~/Desktop/DEMO` trên máy Mac (từ phiên trước): 8 video dọc 1080×1920, chia 3 nhóm SERVICE, SHARING, TEXT SOUND. Có 2 thương hiệu: **Mây** (tím xanh, tối, chữ kem nghiêng) và **GLOW** (sáng, trắng kem). Video nào cũng có logo nhỏ ở giữa phía trên.

## 7. Việc nên làm tiếp (sau khi người dùng trả lời và duyệt)
- **Chuyển cảnh** ở bước 5: mờ chéo, mờ sang trắng (giống video mẫu), phóng to nhanh, chớp sáng.
- Phóng to một đoạn video (punch-in), chuyển động chậm cho ảnh (Ken Burns).
- Nhạc nền tự nhỏ xuống khi có giọng nói (ducking).
- Tiếng động tự gắn theo hiệu ứng chữ, ví dụ chữ kiểu gõ thì kèm tiếng gõ phím. Hiện mới có tiếng đi kèm đồ họa.
- Nhãn dán: vòng tròn vẽ tay, dấu !!, mũi tên.
- **Xuất/nhập bộ thương hiệu** thành một file để chia sẻ cho cả team.
- **Bản cài (đóng gói lại, version 1.2.0):** `desktop/render.js`, `buildSpec` hiện chỉ xử lý chữ (`kind:'text'`), ra ảnh PNG tĩnh. Cần thêm:
  - đồ họa (`gfx`) có chuyển động: tạo chuỗi PNG theo khung hình, hoặc video có nền trong;
  - bố cục `pip`;
  - tiếng động: file tiếng chỉ là blob trong trình duyệt, không có đường dẫn trên máy, nên phải ghi ra file tạm trước khi đưa cho FFmpeg;
  - hiệu ứng chữ;
  - kiểm tra phông Google Fonts trong Electron.

## 8. Hạn chế đã biết
- Đồ họa, bố cục `pip`, tiếng động **chỉ chạy trên bản web**, chưa có trong bản cài.
- Cùng một file tiếng dùng ở 2 chỗ **chồng thời gian nhau** chỉ phát được 1 chỗ (mỗi file chỉ có một thẻ âm thanh để phát).
- Cắt khoảng lặng chỉ mới thử với video có tiếng bíp do máy tạo. **Chưa thử với giọng nói thật.**
- Phông biểu tượng (emoji ✅ 🦠) không có trên máy kiểm thử trên cloud, nên ảnh chụp kiểm thử thiếu biểu tượng. Trên Chrome máy Mac thì hiện bình thường.
- Bộ thương hiệu và dự án trên web chỉ lưu trong trình duyệt của một máy.

## 9. Môi trường và cách kiểm thử
- Kiểm thử bằng Playwright với Chromium có sẵn. Mở trang qua `python3 -m http.server`.
- Video thử phải là **WebM**, vì Chromium ở đây không đọc được H.264. Tạo bằng `ffmpeg` có sẵn (`/usr/bin/ffmpeg`), ví dụ `testsrc` cộng tiếng `sine`, tắt tiếng ở vài đoạn để thử cắt khoảng lặng.
- Huggingface.co và jsdelivr bị chặn trong phiên cloud, nên không thử được phụ đề tự động ở đây.
- Phiên cloud không đẩy được tag. Để đóng gói bản cài: tăng `version` trong `package.json`, rồi chạy `git push origin main:release`. GitHub Actions sẽ tự đóng gói Windows và Mac (zip, chạy trên ubuntu-latest) và đăng lên Releases.
- Mọi code của bản web nằm trong `index.html`, viết theo kiểu một file, code gọn trên ít dòng. Để thêm code mới, chèn trước dòng chú thích `/* ---------- các bước: dựng thô` (gần cuối phần script).
