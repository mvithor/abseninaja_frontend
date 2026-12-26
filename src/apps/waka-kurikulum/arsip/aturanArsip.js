// Aturan murni halaman Arsip Perangkat Ajar Waka: pilihan semester, parameter server, isi ZIP, folder, dan garis
// waktu riwayat. Semua dihitung dari satu daftar arsip, jadi jumlah permintaan tidak naik mengikuti jumlah dokumen.
import {
  MAX_ZIP_SIZE, STATUS_PERANGKAT, formatTanggalWaktu, formatUkuranFile,
} from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const SARINGAN_BAWAAN = Object.freeze({ jenis: '', status: '' });

/** Semua semester, lalu "Semua semester <tahun>" untuk tahun ajaran yang punya lebih dari satu. */
export const opsiLingkup = (semester, labelSemester = (s) => s.label) => {
  const tahun = new Map();
  for (const s of semester) {
    const t = s.tahun_ajaran;
    if (!t?.id) continue;
    const ada = tahun.get(t.id) ?? { nama: t.nama, jumlah: 0 };
    ada.jumlah += 1;
    tahun.set(t.id, ada);
  }
  return [
    ...semester.map((s) => ({ nilai: `s:${s.id}`, teks: `${labelSemester(s)}${s.is_aktif ? ' (Aktif)' : ''}` })),
    ...[...tahun].filter(([, t]) => t.jumlah > 1).map(([id, t]) => ({ nilai: `t:${id}`, teks: `Semua semester ${t.nama}` })),
  ];
};

/** "s:<id>" satu semester, "t:<id>" seluruh tahun ajaran; kosong = belum diketahui. */
export const paramLingkup = (lingkup) => {
  if (!lingkup) return null;
  const id = lingkup.slice(2);
  return lingkup.startsWith('t:') ? { tahun_ajaran_id: id } : { semester_ajaran_id: id };
};

/** Ukuran berkas berkoma, seperti pada rancangan. */
export const formatUkuran = (byte) => formatUkuranFile(byte).replace('.', ',');

/** PDF ditambah lampiran Word bila ada. */
export const ukuranDokumen = (d) => (d.file?.ukuran || 0) + (d.word?.ukuran || 0);
export const ukuranTotal = (dokumen) => dokumen.reduce((n, d) => n + ukuranDokumen(d), 0);
export const jumlahWord = (dokumen) => dokumen.filter((d) => d.word).length;
export const hitungan = (dokumen) => {
  const word = jumlahWord(dokumen);
  return [`${dokumen.length} dokumen`, word && `${word} Word`, formatUkuran(ukuranTotal(dokumen))].filter(Boolean).join(' · ');
};
/** Server yang mendukung Word mengirim kunci `word` di tiap baris, walau null. */
export const dukungWord = (dokumen) => dokumen.some((d) => 'word' in d);

/** Server menolak ZIP di atas batas (409); tombolnya dimatikan lebih dulu. */
export const zipTerlaluBesar = (dokumen) => ukuranTotal(dokumen) > MAX_ZIP_SIZE;

/** Unduhan dari kepala halaman: hanya yang disetujui, kecuali saringan status dipilih sendiri. */
export const statusZip = (status) => status || STATUS_PERANGKAT.DISETUJUI;
export const isiZip = (dokumen, status) => dokumen.filter((d) => d.status === statusZip(status));

/** Tanggal yang berlaku untuk satu baris, beserta artinya. */
export const tanggalDokumen = (d, zona) => {
  const disetujui = d.status === STATUS_PERANGKAT.DISETUJUI && d.divalidasi_pada;
  return {
    arti: disetujui ? 'Disetujui' : 'Diunggah',
    teks: formatTanggalWaktu(disetujui ? d.divalidasi_pada : d.diunggah_pada, zona),
  };
};

/**
 * Folder per jenis: mengikuti daftar jenis aktif (folder kosong tetap tampil), ditambah jenis yang sudah nonaktif
 * tetapi masih punya dokumen. `hanyaBerisi` dipakai saat daftar sedang disaring.
 */
export const folderJenis = (dokumen, jenisList, hanyaBerisi = false) => {
  const folder = new Map(jenisList.map((j) => [j.kode, { kunci: `j:${j.kode}`, kode: j.kode, judul: j.label, dokumen: [] }]));
  for (const d of dokumen) {
    const { kode, label } = d.jenis ?? {};
    if (!folder.has(kode)) folder.set(kode, { kunci: `j:${kode}`, kode, judul: label || kode || 'Dokumen', dokumen: [] });
    folder.get(kode).dokumen.push(d);
  }
  const semua = [...folder.values()];
  return hanyaBerisi ? semua.filter((f) => f.dokumen.length > 0) : semua;
};

/** Folder per guru: hanya guru yang punya berkas, urut nama. */
export const folderGuru = (dokumen) => {
  const folder = new Map();
  for (const d of dokumen) {
    const id = d.guru?.id;
    if (!folder.has(id)) folder.set(id, { kunci: `g:${id}`, judul: d.guru?.nama || '-', guru: true, dokumen: [] });
    folder.get(id).dokumen.push(d);
  }
  return [...folder.values()].sort((a, b) => a.judul.localeCompare(b.judul, 'id'));
};

/** Garis waktu riwayat (terbaru dulu): keputusan atau penantian, lalu unggahannya, per versi. */
export const peristiwaRiwayat = (riwayat, namaGuru, zona) => {
  const urut = [...riwayat].sort((a, b) => b.versi - a.versi);
  return urut.flatMap((v, i) => {
    const k = v.keputusan;
    const hasil = [];
    if (k) {
      const setuju = k.status === STATUS_PERANGKAT.DISETUJUI;
      hasil.push({
        kunci: `k${v.versi}`,
        rupa: setuju ? 'D' : 'R',
        judul: setuju ? 'Disetujui' : 'Diminta revisi',
        versi: v.versi,
        keterangan: `${k.oleh || '-'} · ${formatTanggalWaktu(k.pada, zona)}`,
        catatan: k.catatan || '',
      });
    } else if (i === 0) {
      hasil.push({
        kunci: `m${v.versi}`,
        rupa: 'M',
        judul: 'Menunggu validasi',
        versi: v.versi,
        keterangan: 'Belum diperiksa oleh Waka Kurikulum',
      });
    }
    hasil.push({
      kunci: `u${v.versi}`,
      rupa: 'U',
      judul: 'Diunggah',
      versi: v.versi,
      keterangan: `${namaGuru || '-'} · ${formatTanggalWaktu(v.diunggah_pada, zona)}`,
      terlambat: Boolean(v.terlambat),
      berkas: { nama: v.nama_file || '-', ukuran: formatUkuran(v.ukuran) },
      ...(v.word ? { word: { nama: v.word.nama || '-', ukuran: formatUkuran(v.word.ukuran) } } : {}),
    });
    return hasil;
  });
};
