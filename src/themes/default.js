import gsap from 'gsap';

/** Câu mở theo khoảng cách lần gặp cuối */
const openings = {
  'Mới đây thôi': 'Mới gặp đó thôi, mà mình vẫn muốn chúc bạn một câu cho tử tế.',
  'Vài tháng trước': 'Mấy tháng rồi nhỉ. Mong dạo này bạn ăn ngon, ngủ đủ.',
  'Hơn một năm': 'Hơn một năm rồi. Chắc cả hai đều có nhiều chuyện chưa kịp kể.',
  'Lâu đến mức khó nhớ': 'Lâu thật rồi. Nhưng bạn vẫn ghé vào đây, và mình quý điều đó lắm.',
};
/** Ghép lá thư từ câu trả lời và hiện từng dòng */
export function mount(person, answers) {
  const letter = document.querySelector('#letter');
  const lines = [
    openings[answers.gap],
    'Năm mới mong bạn mạnh khoẻ, bình an và có nhiều ngày thật vui.',
    answers.memory && `Bạn bảo vẫn nhớ: “${answers.memory}”. Hôm nào gặp, kể lại cho mình nghe nhé.`,
    person.message,
  ].filter(Boolean);
  const title = Object.assign(document.createElement('h1'), { textContent: `Gửi ${person.display},` });
  const back = Object.assign(document.createElement('button'), { textContent: 'Viết lại từ đầu' });
  back.onclick = () => location.reload();
  letter.replaceChildren(title, ...lines.map((text) => Object.assign(document.createElement('p'), { textContent: text })), back);
  letter.hidden = false;
  gsap.from(letter, { opacity: 0, filter: 'blur(14px)', duration: 1.6 });
  gsap.from(letter.querySelectorAll('p, button'), { opacity: 0, y: 12, duration: 0.9, delay: 0.8, stagger: 1.4 });
}