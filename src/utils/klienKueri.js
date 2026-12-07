import { QueryClient } from '@tanstack/react-query';
import { ulangKueri } from './semesterKosong.js';

/** QueryClient aplikasi. Kueri yang menetapkan `retry` sendiri tetap memakai miliknya. */
export function buatKlienKueri() {
  return new QueryClient({ defaultOptions: { queries: { retry: ulangKueri } } });
}
