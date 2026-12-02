# BWAN BIT LAB — toàn bộ mã nguồn v10

Bản mã nguồn đã xuất bản, commit `6b1b7834528ed3e37419a6c8e68076340e3c0774`.

Website: https://bitlab-pixel-bwan.daringtern512.chatgpt.site/

## Chạy trên máy

1. Giải nén ZIP và mở thư mục `BWAN-BIT-LAB`.
2. Cài Node.js nếu máy chưa có.
3. Mở Terminal trong thư mục đó và chạy:

```sh
node preview.cjs
```

4. Mở http://127.0.0.1:4173/ bằng trình duyệt.

Nếu cổng đang được dùng, chạy `node preview.cjs 4174`, rồi mở
http://127.0.0.1:4174/. Nhấn Ctrl+C trong Terminal để dừng.

Bản web dùng HTML, CSS và JavaScript thuần; không cần bước build hoặc cài gói
để chạy website và bộ kiểm tra logic chính.

## Các tệp chính

- `dist/index.html`: trang web.
- `dist/app.js`, `dist/workbench.js`: thao tác bàn thí nghiệm.
- `dist/engine.js`, `dist/chemistry.js`: dữ liệu và mô hình hóa học.
- `dist/lab-ops.js`, `dist/lab-state.js`: lượng chất, thao tác vật lý và lưu trạng thái.
- `dist/phase-ui.js`: bộ thử kết tinh, bay hơi, nhiệt phân.
- `dist/room-scenes.js`, `dist/room-ui.js`, `dist/scene.js`, `dist/equipment-art.js`:
  đồ họa pixel, dụng cụ và nền.
- `dist/science-data.js`, `dist/science.js`: số liệu có nguồn và mô hình định lượng (pH chính xác,
  Beer–Lambert, Ksp(T), nhiệt động, khí, động học, sai số dụng cụ, GHS). Xem `SCIENCE.md`.
- `dist/quant-lab.js`, `dist/quant-lab.css`: "Phòng định lượng" với 9 thí nghiệm (chuẩn độ, H₂, kết tủa,
  nhiệt lượng kế, ngọn lửa, điện hóa, cân bằng NO₂/N₂O₄, chuyển pha, xúc tác & enzyme).
- `dist/data/*.json`: số liệu và danh mục chất/phản ứng dạng JSON; tạo lại bằng `node export-data.cjs`.
- `dist/geochem.js`, `dist/crystallizer.js`, `dist/thermo-llnl.js`, `dist/solubility-calibration.js`: bộ giải
  cân bằng tổng quát từ cơ sở dữ liệu llnl.dat (USGS) và mô phỏng cô cạn/kết tinh (tab "Cô cạn & kết tinh").
  Tạo lại dữ liệu: `node build-thermo.cjs thermo-db/raw/llnl.dat` rồi `node calibrate-solubility.cjs`.
- `dist/trash.js`: thùng rác — kéo vật thả vào (hoặc bấm × / phím Delete) để xóa cả cụm lắp ghép; hóa chất bên
  trong ghi vào sổ chất thải, Ctrl+Z để lấy lại.
- `dist/fire.js`: bật lửa và que thử màu lửa (kéo đến mẫu); cồn cháy theo điểm chớp cháy, H₂ nổ bốp, màu lửa phát xạ.
- `dist/i18n.js`: tiếng Việt / tiếng Anh.
- `dist/*.css`, `dist/bwan-mark.svg`: giao diện và logo.
- `PHASES.md`, `CHEMISTRY-SOURCES.md`, `WORKBENCH.md`, `BUGFIXES.md`:
  tính năng, nguồn khoa học, giới hạn và các sửa lỗi.

## Chạy kiểm tra

```sh
node tests.cjs
```

Các tệp `*-render-check.cjs` là kiểm tra đồ họa tùy chọn, cần thư viện
`@napi-rs/canvas`. Cú pháp truyền đường dẫn thư viện được ghi ở đầu từng tệp.

## Đưa lên máy chủ khác

Thư mục `dist/` chứa đủ website tĩnh. Đặt nội dung thư mục này tại thư mục gốc
của dịch vụ lưu trữ web tĩnh mà bạn chọn. Không cần máy chủ cơ sở dữ liệu.

Bàn thí nghiệm và mẫu người dùng được lưu riêng trong trình duyệt; ZIP này chứa
mã nguồn và tài nguyên, không chứa dữ liệu thí nghiệm của trình duyệt.
