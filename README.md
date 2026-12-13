# Xưởng Video

Trình dựng video cho đội làm nội dung: cắt ghép trên timeline, chèn chữ, phụ đề tự động, chỉnh màu, xuất MP4.

- **Bản web:** https://khhuyenmarcom.github.io/xuong-video/
- **Bản cài trên máy (Windows, Mac):** vào mục **Releases** bên phải trang này và tải bản mới nhất.

## Cài trên Windows

1. Tải file `XuongVideo-Setup-….exe` rồi mở.
2. Nếu hiện **"Windows protected your PC"**: bấm **More info** rồi bấm **Run anyway**.
3. Cài xong, mở **Xưởng Video** từ Desktop hoặc Start menu.

## Cài trên Mac

1. Xem máy dùng chip gì: bấm  › **Giới thiệu về máy Mac này**.
   - Chip **Apple M1, M2, M3, M4…** thì tải file `…mac-arm64.dmg`.
   - Chip **Intel** thì tải file `…mac-x64.dmg`.
2. Mở file `.dmg`, kéo **Xưởng Video** vào thư mục **Applications**.
3. Mở app lần đầu. Nếu Mac báo không mở được vì không xác minh được nhà phát triển:
   vào **Cài đặt hệ thống › Quyền riêng tư & Bảo mật**, kéo xuống và bấm **Vẫn mở** (Open Anyway), rồi xác nhận.
4. Nếu Mac báo app **"bị hỏng"** (damaged): mở **Terminal**, dán lệnh dưới đây rồi bấm Enter, sau đó mở lại app.
   ```
   xattr -cr "/Applications/Xưởng Video.app"
   ```

Cảnh báo này xuất hiện vì app chưa mua chứng chỉ ký số của Apple và Microsoft. App chỉ dùng nội bộ, không ảnh hưởng an toàn.

## Tính năng chính

- Timeline 4 lớp: **Chữ, Lớp phủ, Video chính, Âm thanh**. Mỗi lớp có nút ẩn/hiện (hoặc tắt tiếng) và khóa.
- **Lớp phủ:** chèn logo, ảnh hoặc video đè lên video chính. Kéo để di chuyển, kéo ô vuông góc để đổi cỡ, chỉnh độ hiện rõ, có nút đặt nhanh vào 4 góc.
- **Cắt (S), Xóa trước (Q), Xóa sau (W):** xóa trước/sau tự kéo các đoạn phía sau lại cho liền.
- **Đóng băng khung hình (F):** chèn ảnh tĩnh 2 giây từ khung hình đang xem.
- Chữ 4 kiểu, phụ đề tự động, bộ lọc màu, khung 9:16 / 16:9 / 1:1 / 4:5.

## Bản cài có gì hơn bản web

- **Xuất video nhanh bằng FFmpeg**, luôn ra MP4 (H.264), không phải chờ bằng độ dài video.
- **Tự lưu dự án** vào thư mục **Tài liệu › Xưởng Video** (file `.xvp`). Mở lại app là tiếp tục làm.
- Menu **Tệp**: Dự án mới, Mở dự án, Mở gần đây, Lưu thành.
- Nhấp đúp file `.xvp` để mở dự án.

Dự án chỉ lưu **đường dẫn** tới video gốc, không chép video vào. Nếu đổi tên hoặc chuyển chỗ file gốc, app sẽ báo thiếu file.

## Dành cho người phát triển

```
npm install
npm start          # chạy app
npm run dist       # đóng gói cho máy đang dùng
```

Tăng `version` trong `package.json`, rồi đẩy lên nhánh `release` (`git push origin main:release`). GitHub Actions sẽ tự đóng gói bản Windows và Mac, rồi đăng vào Releases với tag `v<version>`.
