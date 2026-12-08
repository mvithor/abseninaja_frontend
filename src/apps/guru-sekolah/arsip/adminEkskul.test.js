// Halaman admin sekolah "Rekap Ekskul" (kontrak backend 32.5): bagian arsip yang sama, alamat dan menu admin.
import { readFileSync } from 'node:fs';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adalahJalurUnduhAman } from '../../../utils/berkas.js';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { KOSAKATA_API } from '../../../utils/telemetri/kosakataApi.js';
import {
  daftarEkskul, EKSKUL_PRAMUKA, galatHttp, muatArsipEkskul, pasang, pasangDokumenTiruan, pdf, TA_LALU, tertunda,
  tunggu,
} from './ujiArsip.js';

const URL_ADMIN = '/api/v1/admin-sekolah/ekskul/arsip-rekap';
const JALUR_HALAMAN = '/dashboard/admin-sekolah/ekskul/rekap';

let m;
let terunduh;
before(async () => { m = await muatArsipEkskul(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const buka = (jawab) => pasang(m, jawab, { props: { sumber: m.sumber.SUMBER_EKSKUL_ADMIN } });
const denganDaftar = (jawabUnduh) => (url, cfg, ke) => (url === URL_ADMIN ? { data: daftarEkskul() } : jawabUnduh(url, cfg, ke));

describe('halaman admin Rekap Ekskul', () => {
  it('satu GET per tahun ke alamat admin dengan bentuk yang sama seperti Arsip guru', async () => {
    const h = buka(() => ({ data: daftarEkskul() }));
    await tunggu();
    assert.deepEqual(h.permintaan.map((p) => [p.url, p.cfg.params]), [[URL_ADMIN, undefined]]);
    assert.equal(h.tombolUnduh().length, 4);
    assert.equal(h.tombolUnduh()[0].props['aria-label'], 'Unduh Jurnal ekskul Pramuka semester Ganjil');
    assert.match(h.teks(), /pembina yang tidak dapat masuk web/);

    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    assert.deepEqual(h.permintaan[1].cfg.params, { tahun_ajaran_id: TA_LALU });
  });

  it('unduhan memakai alamat admin dan satu giliran yang sama', async () => {
    const jawaban = tertunda();
    const h = buka(denganDaftar(() => jawaban.janji));
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    h.tombolUnduh()[2].props.onClick();
    await tunggu();

    const jalur = `${URL_ADMIN}/${EKSKUL_PRAMUKA.ekskul_id}/sem-ganjil/jurnal`;
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.permintaan[1].url, jalur);
    assert.equal(adalahJalurUnduhAman(jalur), true);
    assert.equal(m.pembatas.pembatasUnduhArsip.mulai('rekap:x:jurnal'), null);
    jawaban.selesai(pdf());
    await tunggu();
    assert.deepEqual(terunduh, ['Jurnal_Ekskul_Pramuka_Ganjil.pdf']);
  });

  it('403 tanpa konteks sekolah: pesan server tampil pada daftar dan pada unduhan', async () => {
    const badan = { message: 'Konteks sekolah diperlukan.', msg: 'Konteks sekolah diperlukan.' };
    const h = buka(() => galatHttp(403, badan));
    await tunggu();
    assert.match(h.teks(), /Konteks sekolah diperlukan\./);
    assert.equal(h.tombol('Coba lagi'), null);

    const u = buka(denganDaftar(() => galatHttp(403, new Blob([JSON.stringify(badan)]))));
    await tunggu();
    u.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.deepEqual(u.semua('AlertOtomatis').map((a) => a.props.children),
      ['Jurnal ekskul Pramuka (Ganjil): Konteks sekolah diperlukan.']);
  });

  it('server lama (rute detail ekskul menjawab 400, atau 404 tanpa kode): disebut belum tersedia', async () => {
    for (const galat of [galatHttp(400, { msg: 'Nama ekskul tidak ditemukan' }), galatHttp(404, { error: 'Endpoint not found' })]) {
      const h = buka(() => galat);
      await tunggu();
      assert.match(h.teks(), /belum tersedia di server/);
      assert.doesNotMatch(h.teks(), /Nama ekskul tidak ditemukan|Endpoint/);
    }
  });

  it('400 berkode dari server baru (mis. PARAMETER_ID_TIDAK_VALID): pesan server tampil, bukan belum tersedia', async () => {
    const h = buka(() => galatHttp(400, {
      message: 'tahun_ajaran_id tidak valid', msg: 'tahun_ajaran_id tidak valid', kode: 'PARAMETER_ID_TIDAK_VALID',
    }));
    await tunggu();
    assert.doesNotMatch(h.teks(), /belum tersedia/);
    assert.match(h.teks(), /tahun_ajaran_id tidak valid/);
  });

  it('sekolah tanpa riwayat ekskul: kalimat kosong', async () => {
    const h = buka(() => ({ data: { tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] } }));
    await tunggu();
    assert.match(h.teks(), /Belum ada ekskul yang punya pembina, kegiatan, atau anggota/);
    assert.equal(h.pilihanTahun(), null);
  });

  it('halaman merender bagian arsip dengan sumber admin', async () => {
    const v = await muatModulUji({
      halaman: 'src/views/apps/admin-sekolah/ekskul/RekapEkskul.jsx',
      sumber: 'src/apps/guru-sekolah/arsip/arsipEkskul.js',
    }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } });
    globalThis.__uji = { state: { user: {} } };
    const bagian = cariSemua(renderDangkal(v.halaman.default).render(), (_e, n) => n === 'RekapArsip');
    assert.deepEqual(bagian.map((el) => el.props.sumber), [v.sumber.SUMBER_EKSKUL_ADMIN]);
  });

  it('rute hanya di bawah pagar admin sekolah dan menu ada pada Manajemen Ekskul', () => {
    const baca = (jalur) => readFileSync(new URL(jalur, import.meta.url), 'utf8');
    const router = baca('../../../routes/Router.jsx');
    const awal = router.indexOf("path: 'dashboard/admin-sekolah'");
    const akhir = router.indexOf("path: 'dashboard/", awal + 10);
    const blok = router.slice(awal, akhir);
    assert.match(blok, /allowedRoles=\{\['admin sekolah'\]\}/);
    assert.match(blok, /\{ path: 'ekskul\/rekap', element: <RekapEkskul ?\/> \}/);
    assert.equal(router.split('<RekapEkskul').length, 2, 'satu rute saja');

    const menu = baca('../../../layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx');
    const ekskul = menu.slice(menu.indexOf("title: 'Manajemen Ekskul'"), menu.indexOf("title: 'Manajemen Kelas'"));
    assert.match(ekskul, /title: 'Rekap Ekskul'/);
    assert.ok(ekskul.includes(`href: '${JALUR_HALAMAN}'`));
  });

  it('segmen alamat baru dikenal telemetri', () => {
    assert.ok(URL_ADMIN.split('/').filter(Boolean).every((s) => KOSAKATA_API.has(s)));
  });
});
