// Teks jabatan dashboard kepala sekolah DIPUSATKAN di sini supaya satu perubahan (mis. menurut bentuk pendidikan:
// sekolah atau madrasah) berlaku di semua teks Kinerja Guru dan Bantuan. Jangan menulis "kepala sekolah" langsung
// pada teks baru; pakai konstanta ini.
export const JABATAN_PIMPINAN = 'kepala sekolah';

/** Huruf pertama kapital, untuk awal kalimat. */
export const kapital = (teks) => (teks ? teks[0].toUpperCase() + teks.slice(1) : '');
