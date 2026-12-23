// Profil murid: akses ditolak menghapus isi, aksi, dialog, dan cache; galat jaringan dibedakan; murid lewat state router.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji } from '../../../../utils/ujiKomponen.js';
import { ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({ profil: 'src/views/apps/guru-bk/murid/HalamanMurid.jsx' }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const sehat = (url) => {
  if (url.includes('/pemetaan/siswa/')) return { data: { ...MURID, perhatian: [] } };
  if (url.includes('/riwayat/')) return { data: { siswa: MURID, ringkasan: { total: 1 }, penanganan: [catatan()] } };
  return { data: null };
};
const teks = (pohon) => JSON.stringify(pohon);
const pasang = (search) => env.pasang(m.profil.default, {}, { params: { siswaId: ID_MURID }, search });
const tombol = (pohon) => cariSemua(pohon, (_el, n) => n === 'TombolGaris' || n === 'TombolUtama');
const DIALOG = ['ExportProfilBkDialog', 'PenangananDetailDialog', 'HapusPenangananDialog'];
const jumlah = (potongan) => env.panggilan.filter((p) => p.url.includes(potongan)).length;

describe('HalamanMurid: akses ditolak', () => {
  for (const [status, sumber] of [[404, '/riwayat/'], [403, '/pemetaan/siswa/']]) {
    it(`${status} pada ${sumber} saat diambil ulang: identitas, aksi, dialog, dan cache hilang`, async () => {
      const layar = pasang('');
      layar.render();
      const awal = await layar.tunggu();
      assert.match(teks(awal), /Murid Uji Akses/);
      tombol(awal)[0].props.onClick(); // buka dialog unduh

      env.jawab = (url) => { if (url.includes(sumber)) throw galat(status); return sehat(url); };
      await env.qc.refetchQueries({ type: 'active' });
      const pohon = await layar.tunggu();
      assert.doesNotMatch(teks(pohon), /Murid Uji Akses|X-1/);
      assert.equal(tombol(pohon).length, 0);
      DIALOG.forEach((nama) => assert.equal(cariNama(pohon, nama), null, nama));
      assert.match(teks(pohon), /Data murid tidak dapat dibuka/);

      const sebelum = env.panggilan.length;
      await jeda(60);
      layar.render();
      assert.equal(env.panggilan.length, sebelum, 'tidak ada permintaan berulang');
      for (const kunci of ['bk-pemetaan-siswa-detail', 'bk-riwayat-detail']) {
        assert.equal(env.qc.getQueryData([kunci, ID_MURID]), undefined, kunci);
      }
      layar.bongkar();
    });
  }

  it('dibuka dari cache: isi lama tidak tampil sebelum server memeriksa akses', async () => {
    env.qc.setQueryData(['bk-pemetaan-siswa-detail', ID_MURID], MURID);
    env.qc.setQueryData(['bk-riwayat-detail', ID_MURID], { siswa: MURID, penanganan: [] });
    env.jawab = () => { throw galat(404); };
    const layar = pasang('');
    assert.doesNotMatch(teks(layar.render()), /Murid Uji Akses/);
    assert.doesNotMatch(teks(await layar.tunggu()), /Murid Uji Akses/);
    assert.equal(jumlah('/riwayat/'), 1, '404 tidak dicoba ulang');
  });

  it('galat jaringan biasa: isi yang sudah diperiksa tetap ada', async () => {
    const layar = pasang('');
    layar.render();
    await layar.tunggu();
    env.jawab = () => { throw galat(); };
    await env.qc.refetchQueries({ type: 'active' });
    const pohon = await layar.tunggu();
    assert.match(teks(pohon), /Murid Uji Akses/);
    assert.match(teks(pohon), /Network Error/);
  });
});

describe('HalamanMurid: galat bukan data kosong', () => {
  it('profil gagal: pesan gagal dengan coba lagi, bukan kartu "Belum ada data"', async () => {
    env.jawab = (url) => { if (url.includes('/pemetaan/siswa/')) throw galat(500); return sehat(url); };
    const layar = pasang('');
    layar.render();
    await jeda(60);
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'KartuDimensi'), null);
    assert.match(teks(pohon), /Profil gagal dimuat/);
    assert.match(teks(pohon), /Coba lagi/);
  });

  it('riwayat gagal: linimasa dalam keadaan galat, bukan "belum ada catatan"', async () => {
    env.jawab = (url) => { if (url.includes('/riwayat/')) throw galat(500); return sehat(url); };
    const layar = pasang('tab=riwayat');
    layar.render();
    await jeda(60);
    const linimasa = cariNama(layar.render(), 'LinimasaJurnal');
    assert.equal(linimasa.props.isError, true);
    assert.equal(typeof linimasa.props.onCobaLagi, 'function');
  });

  it('cache riwayat tidak menyimpan isi catatan rahasia', async () => {
    const layar = pasang('tab=riwayat');
    layar.render();
    await layar.tunggu();
    assert.doesNotMatch(teks(env.qc.getQueryData(['bk-riwayat-detail', ID_MURID])), /ISI-/);
    assert.equal(cariNama(layar.render(), 'LinimasaJurnal').props.entriList.length, 1);
  });
});

describe('HalamanMurid: murid tidak masuk URL', () => {
  it('jurnal, jadwal, dan tambah dari linimasa membawa murid lewat state router', async () => {
    const layar = pasang('tab=riwayat');
    layar.render();
    const pohon = await layar.tunggu();
    const [, jadwal, jurnal] = tombol(pohon);
    jadwal.props.onClick();
    jurnal.props.onClick();
    cariNama(pohon, 'LinimasaJurnal').props.onTambah();
    const state = { muridTerpilih: { id: ID_MURID, nama: MURID.nama, kelas: MURID.kelas } };
    assert.deepEqual(env.pindah, [
      ['/dashboard/guru-bk/jadwal?buat=1', { state }],
      ['/dashboard/guru-bk/jurnal/tambah', { state }],
      ['/dashboard/guru-bk/jurnal/tambah', { state }],
    ]);
  });
});
