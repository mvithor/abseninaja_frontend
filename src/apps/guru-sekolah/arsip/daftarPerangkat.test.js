// Perangkat ajar pada halaman Arsip (portal Guru dan Guru Arsip), kontrak backend 28.11: paket per semester, mapel, dan
// kelas; status dari kamus, versi, ukuran, lihat PDF, pemilih tahun, dan jumlah permintaan. Halaman dan hook sungguhan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, teksPohon } from '../../../utils/ujiKomponen.js';
import { galatHttp, tunggu } from './ujiArsip.js';
import {
  daftar, dokumen, DOK_KKTP, DOK_MODUL, muatPerangkat, pasangPerangkat, PROTA, TA_AKTIF, TA_LALU, URL_DAFTAR, URL_EKSKUL,
  URL_REKAP,
} from './ujiArsipPerangkat.js';

const ok = (data) => ({ data });

let m;
before(async () => { m = await muatPerangkat(); });

const kalimat = (pohon) => {
  const hasil = [];
  cariSemua(pohon, (el) => {
    const anak = [el.props.children, el.props.title, el.props.teks, el.props['aria-label']].flat(3)
      .filter((a) => typeof a === 'string' || typeof a === 'number');
    if (anak.length) hasil.push(anak.join(''));
    return false;
  });
  return hasil.join(' | ');
};
const rincian = (h) => h.dokumenTampil().map((d) => {
  const [kecil] = cariSemua(d, (e) => e.type === 'small');
  return teksPohon(kecil);
});
const tag = (h) => h.dokumenTampil().flatMap((d) => cariSemua(d, (_e, n) => n === 'TagGuru').map((t) => t.props.teks));

describe('daftar perangkat ajar di Arsip', () => {
  it('satu paket per semester, mapel, dan kelas; ringkasan tanpa angka jenis yang tidak dikirim server', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();

    const paket = h.paket();
    assert.equal(paket.length, 2);
    const ringkas = paket.map((p) => teksPohon(cariSemua(p, (e) => e.type === 'small')[0]));
    assert.deepEqual(ringkas, ['1 dokumen · 1 dengan Word', 'Akidah Akhlak VII A · 2 dokumen · 1 dengan Word']);
    assert.deepEqual(h.permintaan.map((p) => [p.url, p.cfg.params]), [[URL_DAFTAR, undefined]]);
  });

  it('per dokumen: jenis, status dari kamus bersama, versi, dan ukuran', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();

    assert.deepEqual(tag(h), ['Perlu Revisi', 'Disetujui', 'Menunggu Validasi']);
    assert.deepEqual(rincian(h), [
      'Versi 3 · PDF 3.0 MB · Word 900 B', 'Versi 2 · PDF 209 KB · Word 48 KB', 'Versi 1 · PDF 209 KB',
    ]);
    const teks = h.dokumenTampil().map(kalimat).join(' | ');
    assert.doesNotMatch(teks, /undefined|null|NaN|\bAnda\b|siswa/i);
  });

  it('tombol PDF dan Word sesuai ketersediaan, ukuran di petunjuk, nama aksesibel unik', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();

    const tombol = h.tombolUnduh();
    assert.deepEqual(tombol.map((t) => [t.props['data-unduh'], t.props.title]), [
      ['pdf', 'PDF, 3.0 MB'], ['word', 'Word, 900 B'], ['pdf', 'PDF, 209 KB'], ['word', 'Word, 48 KB'], ['pdf', 'PDF, 209 KB'],
    ]);
    const label = tombol.map((t) => t.props['aria-label']);
    assert.equal(label[2], 'Unduh PDF KKTP Akidah Akhlak kelas VII A semester Ganjil 2026/2027');
    assert.equal(new Set(label).size, label.length);
    assert.ok(tombol.every((t) => t.props.disabled === false));
  });

  it('pdf atau word null, atau tanpa versi terkirim: tombolnya tidak ada', async () => {
    const h = pasangPerangkat(m, () => ok(daftar({
      dokumen: [
        dokumen(DOK_KKTP, { pdf: null, word: null }),
        dokumen('d-2', { versi_terakhir: null, diunggah_pada: null, status: 'belum_unggah' }),
      ],
    })));
    await tunggu();

    assert.deepEqual(h.tombolUnduh(), []);
    assert.deepEqual(h.tombolLihat(), []);
    assert.deepEqual(rincian(h), ['Versi 2', 'Belum ada versi terkirim']);
    assert.match(h.dokumenTampil().map(kalimat).join(' | '), /Belum ada berkas/);
    assert.deepEqual(tag(h), ['Disetujui', 'Belum Unggah']);
  });

  it('ukuran tidak terbaca: tanpa label format yang menggantung', async () => {
    const h = pasangPerangkat(m, () => ok(daftar({
      dokumen: [dokumen(DOK_KKTP, { pdf: { nama: 'a.pdf', ukuran: null }, word: { nama: 'b.docx', ukuran: 900 } })],
    })));
    await tunggu();

    assert.deepEqual(rincian(h), ['Versi 2 · Word 900 B']);
    assert.deepEqual(h.tombolUnduh().map((t) => t.props.title), ['PDF', 'Word, 900 B']);
  });

  it('status asing tanpa tag; draf diabaikan', async () => {
    const draf = { versi: 4, diunggah_pada: '2026-12-28T09:05:00+07:00', pdf: { nama: 'd.pdf', ukuran: 1 }, word: null };
    const h = pasangPerangkat(m, () => ok(daftar({ dokumen: [dokumen(DOK_KKTP, { status: 'diarsipkan', draf })] })));
    await tunggu();

    assert.deepEqual(tag(h), []);
    assert.doesNotMatch(h.dokumenTampil().map(kalimat).join(' | '), /[Dd]raf|Versi 4/);
    assert.equal(h.tombolUnduh().length, 2);
  });
});

describe('lihat PDF', () => {
  it('nama dokumen membuka pratinjau pada jalur arsip berversi; tanpa permintaan sebelum dibuka', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();
    assert.equal(h.pratinjau().open, false);

    const lihat = h.tombolLihat();
    assert.equal(lihat.length, 3);
    assert.equal(lihat[1].props['aria-label'], 'Lihat PDF KKTP Akidah Akhlak kelas VII A semester Ganjil 2026/2027');
    lihat[1].props.onClick();

    const dialog = h.pratinjau();
    assert.equal(dialog.open, true);
    assert.equal(dialog.fileUrl, `/api/v1/guru/perangkat-ajar/arsip/${DOK_KKTP}/pdf?versi=2`);
    assert.equal(dialog.judul, 'KKTP · Akidah Akhlak VII A');
    assert.equal(dialog.namaFile, 'v2-kktp-akidah-vii.pdf');
    assert.equal(h.permintaan.length, 1, 'berkas diambil oleh penampil, bukan oleh daftar');

    dialog.onClose();
    assert.equal(h.pratinjau().open, false);
  });

  it('mapel dan kelas terhapus tidak muncul sebagai "-" di judul', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();
    h.tombolLihat()[0].props.onClick();
    assert.equal(h.pratinjau().judul, 'Modul ajar');
    assert.equal(h.pratinjau().fileUrl, `/api/v1/guru/perangkat-ajar/arsip/${DOK_MODUL}/pdf?versi=3`);
  });

  it('ganti akun atau ganti tahun menutup pratinjau', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();
    h.tombolLihat()[0].props.onClick();
    h.gantiAkun('u-2');
    assert.equal(h.pratinjau().open, false);
    await tunggu();

    h.tombolLihat()[0].props.onClick();
    assert.equal(h.pratinjau().open, true);
    h.tahun().onPilih(TA_LALU);
    assert.equal(h.pratinjau().open, false);
  });
});

describe('permintaan dan galat', () => {
  it('banyak dokumen tetap satu permintaan per sumber (jangan N+1)', async () => {
    const banyak = Array.from({ length: 60 }, (_, i) => dokumen(`d-${i}`, { mapel: { id: i, nama: `Mapel ${i}` } }));
    const h = pasangPerangkat(m, () => ok(daftar({ dokumen: banyak })));
    await tunggu();
    assert.equal(h.paket().length, 8, 'delapan baris pertama per semester');
    assert.equal(h.tombolUnduh().length, 16);
    assert.deepEqual([...h.semuaPermintaan].sort(), [URL_EKSKUL, URL_DAFTAR, URL_REKAP].sort());
  });

  it('ganti tahun: satu GET berparameter; kembali ke bawaan memakai tembolok', async () => {
    const h = pasangPerangkat(m, (_u, cfg) => ok(daftar(cfg.params ? { dipilih: TA_LALU, dokumen: [PROTA] } : {})));
    await tunggu();

    h.tahun().onPilih(TA_LALU);
    h.pohon();
    await tunggu();
    assert.equal(h.tombolUnduh().length, 1);

    h.tahun().onPilih(TA_AKTIF);
    h.pohon();
    await tunggu();
    assert.deepEqual(h.permintaan.map((p) => p.cfg.params), [undefined, { tahun_ajaran_id: TA_LALU }]);
    assert.equal(h.tombolUnduh().length, 5);
  });

  it('kunci kueri memuat userId: akun lain tidak melihat tembolok akun sebelumnya', async () => {
    const queryClient = new QueryClient();
    const h = pasangPerangkat(m, (_u, _cfg, ke) => ok(daftar(ke === 1 ? {} : { dokumen: [] })), { queryClient });
    await tunggu();
    assert.equal(h.tombolUnduh().length, 5);
    h.gantiAkun('u-2');
    h.pohon();
    await tunggu();
    assert.deepEqual(h.tombolUnduh(), []);
    assert.ok(queryClient.getQueryCache().findAll({ queryKey: ['guru-arsip-perangkat', 'u-2'] }).length > 0);
  });

  it('galat daftar perangkat: catatan menyebut bagiannya; 403 menyegarkan persona', async () => {
    const h = pasangPerangkat(m, () => galatHttp(500, {}));
    await tunggu();
    assert.match(teksPohon(cariSemua(h.pohon(), (e) => e.props.className === 'gp-note')[0]), /Perangkat ajar belum bisa dimuat/);

    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [] });
    const t = pasangPerangkat(m, () => galatHttp(403, { msg: 'Akses ditolak' }), { queryClient });
    await tunggu();
    t.pohon();
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
  });
});
