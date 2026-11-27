/**
 * Keputusan murni tampilan satu baris daftar semester (`GET /admin-sekolah/semester-ajaran`).
 * Bidang dari backend: `is_aktif` dan `is_locked` milik semester; `TahunAjaran.{is_aktif,is_locked}` milik tahun ajarannya.
 */
export function statusBarisSemester(item) {
  const aktif = item?.is_aktif === true;
  const terkunci = item?.is_locked === true;
  const tahunTerkunci = item?.TahunAjaran?.is_locked === true;
  return {
    aktif,
    labelStatus: aktif ? 'Aktif' : 'Nonaktif',
    terkunci,
    labelKunci: terkunci ? 'Terkunci' : 'Terbuka',
    tahunTerkunci,
  };
}
