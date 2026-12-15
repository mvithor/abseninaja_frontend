// Aturan tampilan PMB rinci (K3-B), murni: tanpa jam mesin dan tanpa jaringan. "Hari ini" diambil dari titik terakhir
// `pendaftar_per_hari` (tanggal server menurut zona sekolah). Butir yang tidak ada di jawaban menjadi null, dan komponen
// menampilkannya sebagai "-" atau membuang barisnya; kuota kosong tidak pernah dianggap nol.
import { NAMA_BULAN, adalahYMD, formatTanggal, selisihHari } from '../agenda-akademik/aturanAgenda.js';
import { namaGelombang, tanggalDariWaktu } from './aturanKepalaSekolah.js';
import { barisCsv } from './ringkasan/aturanRingkasan.js';

const angka = (nilai) => (Number.isFinite(nilai) ? nilai : null);
const bulat1 = (nilai) => Math.round(nilai * 10) / 10;
const koma = (nilai) => bulat1(nilai).toFixed(1).replace('.', ',');
const ymd = (nilai) => (typeof nilai === 'string' && adalahYMD(nilai.slice(0, 10)) ? nilai.slice(0, 10) : null);

export const LABEL_STATUS_GELOMBANG = Object.freeze({ selesai: 'Ditutup', berjalan: 'Dibuka', akan_datang: 'Akan dibuka' });

const pendek = (tanggal) => formatTanggal(tanggal, { denganHari: false }).split(' ').slice(0, 2).join(' ');
const tahunDari = (tanggal) => tanggal.slice(0, 4);
const panjang = (tanggal) => {
  const [tahun, bulan, hari] = tanggal.split('-').map(Number);
  return `${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}`;
};

/** "4 Jan sampai 28 Feb 2027"; tahun hanya di ujung bila sama, di kedua ujung bila beda. */
function rentangGelombang(mulai, selesai) {
  if (mulai && selesai) {
    const awal = tahunDari(mulai) === tahunDari(selesai) ? pendek(mulai) : formatTanggal(mulai, { denganHari: false });
    return `${awal} sampai ${formatTanggal(selesai, { denganHari: false })}`;
  }
  if (mulai) return `Mulai ${formatTanggal(mulai, { denganHari: false })}`;
  if (selesai) return `Sampai ${formatTanggal(selesai, { denganHari: false })}`;
  return null;
}

function kakiGelombang(status, mulai, selesai, hariIni) {
  if (status === 'selesai') return selesai ? `Ditutup ${panjang(selesai)}` : null;
  if (!hariIni) return null;
  if (status === 'berjalan' && selesai) {
    const sisa = selisihHari(hariIni, selesai);
    if (sisa < 0) return null;
    return sisa === 0 ? 'Ditutup hari ini' : `Ditutup ${sisa} hari lagi`;
  }
  if (status === 'akan_datang' && mulai) {
    const sisa = selisihHari(hariIni, mulai);
    if (sisa < 0) return null;
    return sisa === 0 ? 'Dibuka hari ini' : `Dibuka ${sisa} hari lagi`;
  }
  return null;
}

function susunGelombang(daftar, hariIni) {
  return (Array.isArray(daftar) ? daftar : []).map((butir, urut) => {
    const total = angka(butir?.total_pendaftar);
    const kuota = angka(butir?.kuota);
    const mulai = ymd(butir?.tanggal_mulai);
    const selesai = ymd(butir?.tanggal_selesai);
    const persen = kuota > 0 && total !== null ? Math.round((total / kuota) * 100) : null;
    return {
      id: butir?.id ?? urut,
      nama: namaGelombang(butir, urut),
      status: butir?.status ?? null,
      tag: LABEL_STATUS_GELOMBANG[butir?.status] ?? null,
      mulai,
      selesai,
      rentang: rentangGelombang(mulai, selesai),
      total,
      kuota,
      persen,
      lebar: persen === null ? 0 : Math.min(100, bulat1((total / kuota) * 100)),
      kaki: kakiGelombang(butir?.status, mulai, selesai, hariIni),
    };
  });
}

function susunDokumen(daftar) {
  return (Array.isArray(daftar) ? daftar : []).map((butir, urut) => {
    const n = (nilai) => angka(nilai) ?? 0;
    const bagian = [
      { kunci: 'disetujui', label: 'Disetujui', n: n(butir?.disetujui) },
      { kunci: 'menunggu', label: 'Menunggu', n: n(butir?.menunggu) },
      { kunci: 'perbaikan', label: 'Perlu perbaikan', n: n(butir?.perlu_perbaikan) },
      { kunci: 'belum', label: 'Belum diunggah', n: n(butir?.belum_diunggah) },
    ];
    const total = bagian.reduce((s, b) => s + b.n, 0);
    const teks = { menunggu: 'menunggu', perbaikan: 'perbaikan', belum: 'belum diunggah' };
    return {
      jenis: butir?.jenis ?? urut,
      label: typeof butir?.label === 'string' && butir.label.trim() ? butir.label : String(butir?.jenis ?? `Dokumen ${urut + 1}`),
      total,
      persen: total > 0 ? Math.round((bagian[0].n / total) * 100) : null,
      ringkas: `${bagian[0].n} dari ${total} disetujui`,
      bagian,
      tambahan: bagian.slice(1).filter((b) => b.n > 0).map((b) => ({ kunci: b.kunci, n: b.n, teks: teks[b.kunci] })),
    };
  });
}

function susunPerhatian(blok, gelombang, zona) {
  const hasil = [];
  const lama = angka(blok?.berkas_menunggu_lama);
  if (lama > 0) {
    const ambang = angka(blok?.ambang_hari);
    const tertua = tanggalDariWaktu(blok?.tertua_menunggu_pada, zona);
    hasil.push({
      kunci: 'menunggu-lama',
      judul: `${lama} berkas menunggu verifikasi ${ambang === null ? 'lebih lama dari batas' : `lebih dari ${ambang} hari`}`,
      rincian: tertua ? `Antrean tertua sejak ${formatTanggal(tertua, { denganHari: false })}.` : null,
    });
  }
  const perbaikan = angka(blok?.perlu_perbaikan_belum_diunggah_ulang);
  if (perbaikan > 0) {
    hasil.push({
      kunci: 'perbaikan',
      judul: `${perbaikan} berkas perlu diperbaiki`,
      rincian: 'Panitia sudah meminta perbaikan. Menunggu orang tua mengunggah ulang.',
    });
  }
  const berjalan = gelombang.find((g) => g.status === 'berjalan' && g.persen !== null);
  if (berjalan) {
    hasil.push({ kunci: 'kuota', judul: `Kuota ${berjalan.nama} terisi ${berjalan.persen}%`, rincian: `${berjalan.total} dari ${berjalan.kuota} pendaftar.` });
  }
  return hasil;
}

function susunHarian(daftar) {
  // Tanggal dinormalisasi ke YYYY-MM-DD (server boleh mengirim timestamp ISO); selanjutnya hanya nilai ini yang dipakai.
  const titik = (Array.isArray(daftar) ? daftar : [])
    .filter((t) => ymd(t?.tanggal) && angka(t?.jumlah) !== null)
    .map((t) => ({ tanggal: ymd(t.tanggal), jumlah: t.jumlah }));
  if (titik.length === 0) return null;
  const maks = Math.max(...titik.map((t) => t.jumlah)) || 1;
  const jumlah = titik.reduce((s, t) => s + t.jumlah, 0);
  const akhir = titik[titik.length - 1].tanggal;
  return {
    titik: titik.map((t) => ({
      tanggal: t.tanggal,
      jumlah: t.jumlah,
      hariIni: t.tanggal === akhir,
      tinggi: Math.max(4, Math.round((t.jumlah / maks) * 100)),
      teks: `${formatTanggal(t.tanggal, { denganHari: false })}: ${t.jumlah} pendaftar baru`,
    })),
    jumlah,
    rata: koma(jumlah / titik.length),
    awal: pendek(titik[0].tanggal),
    akhir: `Hari ini, ${pendek(akhir)}`,
    hariIni: akhir,
  };
}

/** Jawaban GET /pmb/ringkasan menjadi isi halaman. Tanpa periode aktif: `{ aktif: false }`. Kunci K3 yang belum ada: bagian kosong. */
export function susunPmbRinci(respons) {
  const data = respons?.data;
  if (!data || typeof data !== 'object' || respons?.meta?.status === 'tidak_aktif' || data.status === 'tidak_aktif') return { aktif: false };
  const zona = respons?.meta?.zona || 'Asia/Jakarta';
  const harian = susunHarian(data.pendaftar_per_hari);
  const gelombang = susunGelombang(data.gelombang, harian?.hariIni ?? null);
  return {
    aktif: true,
    periode: data.periode ?? null,
    gelombang,
    dokumen: susunDokumen(data.dokumen),
    perhatian: susunPerhatian(data.perlu_perhatian, gelombang, zona),
    harian,
  };
}

/** Isi berkas "Unduh": hitungan yang tampil saja, tanpa nama orang. */
export function csvPmbRinci(isi) {
  const strip = (nilai) => (nilai === null || nilai === undefined ? '-' : nilai);
  const baris = [barisCsv('Gelombang', 'Mulai', 'Selesai', 'Status', 'Pendaftar', 'Kuota')];
  isi.gelombang.forEach((g) => baris.push(barisCsv(g.nama, strip(g.mulai), strip(g.selesai), strip(g.tag), strip(g.total), strip(g.kuota))));
  baris.push('', barisCsv('Dokumen', 'Disetujui', 'Menunggu', 'Perlu perbaikan', 'Belum diunggah'));
  isi.dokumen.forEach((d) => baris.push(barisCsv(d.label, ...d.bagian.map((b) => b.n))));
  if (isi.harian) {
    baris.push('', barisCsv('Tanggal', 'Pendaftar baru'));
    isi.harian.titik.forEach((t) => baris.push(barisCsv(t.tanggal, t.jumlah)));
  }
  return `${baris.join('\r\n')}\r\n`;
}
