import { z } from 'zod';

/** Thông báo lỗi validate tiếng Việt cho mọi schema (kể cả schema dùng chung từ @glowshelf/shared). */
export function setupZodVi() {
  z.config({
    customError: (iss) => {
      switch (iss.code) {
        case 'invalid_type':
          return 'Vui lòng nhập thông tin này';
        case 'invalid_format':
          return iss.format === 'email' ? 'Email không hợp lệ' : 'Giá trị không hợp lệ';
        case 'too_small':
          return iss.origin === 'string' && Number(iss.minimum) <= 1
            ? 'Vui lòng nhập thông tin này'
            : `Tối thiểu ${String(iss.minimum)} ký tự`;
        case 'too_big':
          return `Tối đa ${String(iss.maximum)} ký tự`;
        default:
          return undefined;
      }
    },
  });
}
