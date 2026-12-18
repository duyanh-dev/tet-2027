import people from '../data/people.json';

/** Chuẩn hoá tên: bỏ dấu, viết thường, bỏ khoảng trắng và ký tự đặc biệt */
export function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
}

/** Tìm người đặc biệt theo mọi cách gọi; không thấy thì trả về khách mặc định */
export function findPerson(input) {
  const key = normalize(input);
  return people.find((p) => p.aliases.some((a) => normalize(a) === key))
    ?? { display: input.trim(), theme: 'default', message: 'Chúc bạn năm mới an khang, vạn sự như ý!' };
}
