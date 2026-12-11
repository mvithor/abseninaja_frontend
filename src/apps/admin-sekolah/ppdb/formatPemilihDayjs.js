// Format pemilih tanggal dan jam untuk berkas PPDB yang memakai adapter Dayjs. Tampilannya sama dengan
// pemilih bersama (src/components/forms/pemilih): tanggal dd/MM/yyyy, jam 24 jam HH:mm. Token Dayjs
// berbeda dari date-fns ('DD' hari bulan, 'YYYY' tahun), sehingga PemilihTanggal bersama tidak dapat
// dipakai di bawah adapter ini tanpa mengubah tipe nilai (Dayjs) menjadi Date.

export const FORMAT_TANGGAL_DAYJS = 'DD/MM/YYYY';
export const FORMAT_JAM_DAYJS = 'HH:mm';
export const LOCALE_DAYJS = 'id';
