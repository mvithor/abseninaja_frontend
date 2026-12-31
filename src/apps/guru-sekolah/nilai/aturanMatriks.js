// Aturan murni menu Nilai. Data satu kelas = satu `GET /nilai/roster` per kategori (jumlah permintaan tetap, tidak
// mengikuti jumlah murid atau penilaian). Satu kolom = satu sesi atau satu tugas, disimpan sendiri lewat `POST /nilai/submit`.
import { tanggalDiZona } from '../../presensi-pegawai/aturanPresensi.js';
import { rataKategori } from '../desain/rataRata.js';
import { statusNilai } from '../desain/aturanKotakNilai.js';
import { asalBatas, batasBerlaku } from '../desain/batasKktp.js';

/** Enam kategori yang dikenal semua server: kunci, judul kartu, sebutan kolom. */
export const KATEGORI_NILAI = Object.freeze([
  ['TUGAS_HARIAN', 'Tugas harian', 'Tugas'], ['PRAKTIK', 'Praktik', 'Praktik'], ['TES_LISAN', 'Tes lisan', 'Tes lisan'],
  ['TES_TERTULIS', 'Tes tertulis', 'Tes tertulis'], ['PTS', 'Mid Semester', 'Mid Semester'], ['PAS', 'Ujian Semester', 'Ujian Semester'],
]);
/** Kategori tambahan: server lama menjawab 400, sehingga hanya kartunya yang tidak tampil. */
export const KATEGORI_TAMBAHAN = Object.freeze([
  ['TUGAS_PROYEK', 'Tugas proyek', 'Proyek'], ['TUGAS_SUSULAN', 'Susulan', 'Susulan'],
]);
export const SEMUA_KATEGORI = Object.freeze([...KATEGORI_NILAI, ...KATEGORI_TAMBAHAN]);
/** Urutan kartu dan kotak rata-rata di layar. */
export const URUTAN_KARTU = Object.freeze(['TUGAS_HARIAN', 'TUGAS_PROYEK', 'PRAKTIK', 'TES_LISAN', 'TES_TERTULIS', 'PTS', 'PAS', 'TUGAS_SUSULAN']);
export const BIDANG_MATRIKS = Object.freeze({ angka: 'nilai', catatan: null });
export const KETERANGAN_TANPA_TAMBAHAN = 'Tugas proyek dan tugas susulan PTS atau PAS tidak tampil di halaman ini. Nilainya diisi di menu Tugas atau Penilaian.';

export const SARINGAN = Object.freeze([['semua', 'Semua'], ['kosong', 'Kosong'], ['bawah', 'Di bawah KKTP']]);

const infoKategori = (kategori) => SEMUA_KATEGORI.find(([k]) => k === kategori);
export const labelKategori = (kategori) => infoKategori(kategori)?.[1] ?? '';

const SUSULAN = Object.freeze({ PTS: 'Susulan Mid Semester', PAS: 'Susulan Ujian Semester' });

/** Kolom satu kategori. Nomor mengikuti urutan server; Mid dan Ujian Semester yang tunggal tanpa nomor. */
export function kolomDari(meta, kategori) {
  const pendek = infoKategori(kategori)?.[2] ?? 'Nilai';
  const sesi = meta?.sesi_list ?? [];
  const sebutan = (s) => (kategori === 'TUGAS_SUSULAN' ? SUSULAN[s.kategori_tugas] ?? pendek : pendek);
  const jumlah = sesi.reduce((peta, s) => peta.set(sebutan(s), (peta.get(sebutan(s)) ?? 0) + 1), new Map());
  const urut = new Map();
  return sesi.map((s, i) => {
    const nama = sebutan(s);
    const ke = (urut.get(nama) ?? 0) + 1;
    urut.set(nama, ke);
    const tunggal = jumlah.get(nama) === 1 && ['PTS', 'PAS', 'TUGAS_SUSULAN'].includes(kategori);
    const nomor = kategori === 'TUGAS_SUSULAN' ? ke : s.urutan ?? i + 1;
    return {
      id: s.id, kategori, nama: tunggal ? nama : `${nama} ${nomor}`, judul: s.judul ?? '', tanggal: s.tanggal ?? null,
      maks: s.maks ?? 100, kkm: batasBerlaku(s), kategoriTugas: s.kategori_tugas ?? null,
      ...(asalBatas(s) && { asalBatas: asalBatas(s) }),
    };
  });
}

/**
 * Jawaban per kategori menjadi satu tabel kelas.
 * @param {Array<{kategori: string, jawaban: object, versi: number}>} muatan hanya kategori yang datanya ada
 * @returns {{ kolom: object[], baris: object[], terkunci: boolean }}
 */
export function gabungRoster(muatan) {
  const kolom = [];
  const murid = new Map();
  let terkunci = false;
  let terpanjang = [];
  muatan.forEach(({ kategori, jawaban, versi }) => {
    const meta = jawaban?.meta;
    if (meta?.semester_terkunci === true) terkunci = true;
    const tugas = meta?.write_target === 'tugas_mapel';
    const data = jawaban?.data ?? [];
    // Daftar murid kategori itu, urutan server: hanya kategori tugas yang membawa murid yang sudah pindah kelas.
    const daftarMurid = data.map((m) => m.siswa_id);
    kolomDari(meta, kategori).forEach((k) => kolom.push({ ...k, writeTarget: meta.write_target, tugas, versi, daftarMurid }));
    if (data.length > terpanjang.length) terpanjang = data;
    data.forEach((m) => {
      const ada = murid.get(m.siswa_id) ?? { siswa_id: m.siswa_id, nama: m.nama, nilai_per_sesi: {}, bisa_diisi: {} };
      Object.assign(ada.nilai_per_sesi, m.nilai_per_sesi);
      Object.assign(ada.bisa_diisi, m.bisa_diisi);
      murid.set(m.siswa_id, ada);
    });
  });
  // Urutan server dipertahankan. Murid yang hanya ada di kategori lain (sasaran tugas yang sudah pindah kelas)
  // disisipkan menurut nama.
  const baris = terpanjang.map((m) => murid.get(m.siswa_id));
  const tercatat = new Set(terpanjang.map((m) => m.siswa_id));
  [...murid.values()].filter((m) => !tercatat.has(m.siswa_id)).forEach((m) => {
    const di = baris.findIndex((b) => b.nama.localeCompare(m.nama, 'id') > 0);
    baris.splice(di < 0 ? baris.length : di, 0, m);
  });
  return { kolom, baris, terkunci };
}

/**
 * Murid menurut daftar kategori kolom itu (dipakai saat menempel): murid yang tidak ada di daftarnya tidak boleh
 * memakan baris tempelan.
 */
export const muridDaftar = (baris, kolom) => {
  if (!kolom?.daftarMurid) return baris;
  const peta = new Map(baris.map((m) => [m.siswa_id, m]));
  return kolom.daftarMurid.map((id) => peta.get(id)).filter(Boolean);
};

export const tanggalKolom = (kolom, zona) => {
  const teks = String(kolom.tanggal ?? '');
  if (teks === '') return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(teks) ? teks : tanggalDiZona(teks, zona) ?? teks.slice(0, 10);
};

/** Tanggalnya sudah lewat: kosong di sini berarti belum diisi. Tugas sesudah hari batasnya, sesi sejak harinya. */
export const sudahLewat = (kolom, hariIni, zona) => {
  const tanggal = tanggalKolom(kolom, zona);
  if (kolom.tugas) return tanggal !== '' && tanggal < hariIni;
  return tanggal === '' || tanggal <= hariIni;
};

/**
 * Sel yang tampil untuk seorang murid. `bisa_diisi` false berarti bukan sasaran (atau semester terkunci): susulan
 * tidak ditampilkan sama sekali, kecuali sudah bernilai; tugas lain ditandai "bukan sasaran".
 * @param {{teks: string, terkunci: boolean}} sel
 * @returns {'isian'|'baca'|'bukan'|null}
 */
export function jenisSel(kolom, sel, semesterTerkunci) {
  if (!sel.terkunci) return 'isian';
  if (semesterTerkunci) return kolom.kategori === 'TUGAS_SUSULAN' && sel.teks === '' ? null : 'baca';
  return kolom.kategori === 'TUGAS_SUSULAN' ? null : 'bukan';
}

/**
 * Ringkasan satu murid: jumlah kosong (hanya sel yang boleh diisi dan sudah lewat), jumlah penilaian di bawah KKTP
 * (dibandingkan apa adanya per penilaian), dan rata-rata per kategori (hanya ringkasan layar).
 * @param {(kolomId: string) => {teks: string, terkunci: boolean}} selMurid
 */
export function ringkasMurid(kolom, selMurid, { hariIni, zona, semesterTerkunci }) {
  let kosong = 0;
  let bawah = 0;
  const skor = new Map();
  kolom.forEach((k) => {
    const sel = selMurid(k.id);
    const jenis = jenisSel(k, sel, semesterTerkunci);
    if (jenis !== 'isian' && jenis !== 'baca') return;
    if (sel.teks.trim() === '') {
      // Semester terkunci ('baca'): server menutup semua sel, jadi sel tugas yang kosong tidak dapat dibedakan dari
      // murid bukan sasaran dan tidak dihitung.
      const hitung = jenis === 'isian' || !k.tugas;
      if (hitung && sudahLewat(k, hariIni, zona)) kosong += 1;
    } else if (statusNilai(sel.teks, { kktp: k.kkm, maks: k.maks }).bawah) bawah += 1;
    // Susulan Mid dan Ujian Semester dirata-rata sendiri-sendiri, tidak digabung dengan penilaian aslinya.
    const kunci = k.kategori === 'TUGAS_SUSULAN' ? SUSULAN[k.kategoriTugas] ?? 'Susulan' : labelKategori(k.kategori);
    const daftar = skor.get(kunci) ?? { kategori: k.kategori, butir: [] };
    daftar.butir.push({ skor: sel.teks, maks: k.tugas ? k.maks : undefined });
    skor.set(kunci, daftar);
  });
  // Enam kategori selalu tampil; proyek dan susulan hanya bila murid ini punya selnya.
  const tetap = KATEGORI_NILAI.map(([kategori, label]) => ({ kategori, label }));
  const tambahan = [...skor].filter(([, d]) => KATEGORI_TAMBAHAN.some(([k]) => k === d.kategori))
    .map(([label, d]) => ({ kategori: d.kategori, label }));
  const rata = [...tetap, ...tambahan]
    .sort((a, b) => URUTAN_KARTU.indexOf(a.kategori) - URUTAN_KARTU.indexOf(b.kategori))
    .map((r) => ({ ...r, rata: rataKategori(skor.get(r.label)?.butir).rata }));
  return { kosong, bawah, rata };
}

/**
 * Kategori yang dikenal semua server dan belum punya kolom di kelas ini: kartunya membawa pintasan ke pembuatannya.
 * Proyek dan susulan lahir dari menu Tugas, jadi tidak ikut. Semester terkunci: tidak ada yang dapat dibuat.
 */
export const kategoriKosong = (kolom, terkunci) => (terkunci ? [] : KATEGORI_NILAI.map(([kategori]) => kategori)
  .filter((kategori) => !kolom.some((k) => k.kategori === kategori)));

export const badanKolom = (writeTarget, kolomId, { entries, sebelumnya }) => ({
  write_target: writeTarget,
  [writeTarget === 'tugas_mapel' ? 'tugas_id' : 'penilaian_id']: kolomId,
  entries,
  sebelumnya,
});

/** Murid satu kolom dalam bentuk yang dibaca aturan isian bersama. `terkunci`: sel tidak diterima penulis server. */
export const muridKolom = (baris, kolomId) => (baris ?? []).map((m) => ({
  id: m.siswa_id,
  nama: m.nama,
  angka: m.nilai_per_sesi?.[kolomId] ?? null,
  catatan: null,
  terkunci: m.bisa_diisi?.[kolomId] !== true,
}));

export const namaBerkasPdf = (meta) => `Nilai_${meta?.mata_pelajaran ?? 'Mapel'}_${meta?.kelas ?? 'Kelas'}.pdf`.replace(/\s+/g, '_');
