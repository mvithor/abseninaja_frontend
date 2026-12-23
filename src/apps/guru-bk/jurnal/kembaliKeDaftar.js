export const URL_JURNAL = '/dashboard/guru-bk/jurnal';

/**
 * Batal atau tutup formulir jurnal lewat alamat. Dibuka langsung dari tautan (entri pertama aplikasi, `idx` 0 pada
 * history.state React Router): tidak ada halaman sebelumnya, jadi ke daftar Jurnal; selain itu kembali satu langkah.
 */
export const kembaliDariFormulir = (navigate) => {
  if (globalThis.window?.history?.state?.idx === 0) navigate(URL_JURNAL, { replace: true });
  else navigate(-1);
};
