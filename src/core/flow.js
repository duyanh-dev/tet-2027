/** Ba câu hỏi dẫn tới lá thư: tên (gõ), lần cuối gặp (chọn trên màn hình), kỷ niệm (gõ) */
export async function runFlow(computer, ask, zoomer) {
  const name = await ask('Bạn là ai?', 'Tên hoặc biệt danh');
  document.querySelector('#name')?.blur();
  zoomer.zoomIn(); // trên điện thoại: phóng to vào màn hình cho dễ chạm chọn
  const gap = await computer.choose('Lần cuối mình gặp nhau?', ['Mới đây thôi', 'Vài tháng trước', 'Hơn một năm', 'Lâu đến mức khó nhớ']);
  const memory = await ask('Bạn còn nhớ gì về mình?', 'Gõ, hoặc Enter để bỏ qua', true); // ask() tự thu camera ra
  document.querySelector('#name')?.blur();
  return { name, gap, memory };
}