/** Hiện các nút lựa chọn và chờ người dùng chọn */
function choose(computer, question, options) {
  const box = document.querySelector('#choices');
  document.querySelector('#name').blur();
  computer.setQuestion(question, 'Chọn bên dưới');
  return new Promise((done) => {
    box.replaceChildren(...options.map((text) => {
      const button = Object.assign(document.createElement('button'), { textContent: text });
      button.onclick = () => { box.replaceChildren(); computer.press('enter'); done(text); };
      return button;
    }));
  });
}

/** Ba câu hỏi dẫn tới lá thư */
export async function runFlow(computer, ask) {
  const name = await ask('Bạn là ai?', 'Tên hoặc biệt danh');
  const gap = await choose(computer, 'Lần cuối mình gặp nhau?', ['Mới đây thôi', 'Vài tháng trước', 'Hơn một năm', 'Lâu đến mức khó nhớ']);
  const memory = await ask('Bạn còn nhớ gì về mình?', 'Gõ, hoặc Enter để bỏ qua', true);
  document.querySelector('#name').blur();
  return { name, gap, memory };
}