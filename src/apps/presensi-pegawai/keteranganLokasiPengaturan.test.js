// Pengaturan Presensi Pegawai: keterangan "titik belum tersimpan" dari "Gunakan lokasi saya sekarang" tidak boleh tetap
// tampil sesudah Simpan pengaturan berhasil; pembacaan lokasi berikutnya memunculkannya lagi.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const DATA = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };
const TERISI = /Lokasi terisi\. Akurasi sekitar 25 meter\. Periksa lalu tekan Simpan; titik belum tersimpan\./;
const BURUK = 'Akurasi lokasi sekitar 900 meter, kurang baik. Pindah ke tempat terbuka lalu coba lagi.';

let m;
before(async () => {
  m = await muatModulUji(
    { admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

function pasangForm() {
  const qc = new QueryClient();
  klien.push(qc);
  let opsiMutasi;
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, fiturAktif: ['presensi_pegawai'] } },
    useQuery: () => ({ isPending: false, isError: false, data: DATA, refetch: () => {}, isFetching: false }),
    useMutation: (opsi) => { opsiMutasi = opsi; return { mutate: () => {}, isPending: false }; },
  };
  const halaman = renderDangkal(m.admin.default, {});
  const elemen = cariNama(halaman.render(), 'FormPengaturan');
  halaman.bongkar();
  let nilai;
  const layar = renderDangkal((p) => { nilai = elemen.type(p); return nilai; }, elemen.props);
  const pohon = () => { layar.render(); return nilai; };
  pohon();
  return {
    pohon,
    teks: () => teksPohon(pohon()),
    ambilLokasi: async () => {
      const tombol = cariSemua(pohon(), (el, n) => n === 'Button' && teksPohon(el).includes('Gunakan lokasi saya sekarang'))[0];
      await tombol.props.onClick();
    },
    simpanBerhasil: async () => {
      const konteks = await opsiMutasi.onMutate?.({});
      opsiMutasi.onSuccess(DATA, {}, konteks);
    },
    bongkar: () => layar.bongkar(),
  };
}

const tiruLokasi = (accuracy) => {
  const geo = { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy } }) };
  Object.defineProperty(globalThis.navigator, 'geolocation', { value: geo, configurable: true });
};

describe('keterangan lokasi sesudah Simpan pengaturan', () => {
  before(() => { globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} }; });
  after(() => { delete globalThis.window; delete globalThis.navigator.geolocation; });

  it('lokasi terbaca: keterangan titik belum tersimpan tampil; sesudah simpan berhasil hilang, sukses tampil', async () => {
    tiruLokasi(25);
    const s = pasangForm();
    await s.ambilLokasi();
    assert.match(s.teks(), TERISI);
    await s.simpanBerhasil();
    const teks = s.teks();
    assert.doesNotMatch(teks, /Lokasi terisi|belum tersimpan/);
    assert.equal(cariSemua(s.pohon(), (el, n) => n === 'Alert' && teksPohon(el) === 'Pengaturan presensi tersimpan.').length, 1);
    s.bongkar();
  });

  it('peringatan akurasi dari pembacaan itu ikut hilang', async () => {
    tiruLokasi(900);
    const s = pasangForm();
    await s.ambilLokasi();
    assert.ok(cariSemua(s.pohon(), (el, n) => n === 'Alert' && teksPohon(el) === BURUK).length === 1);
    await s.simpanBerhasil();
    assert.equal(cariSemua(s.pohon(), (el, n) => n === 'Alert' && teksPohon(el) === BURUK).length, 0);
    s.bongkar();
  });

  it('mengambil lokasi lagi sesudah simpan memunculkan keterangan baru', async () => {
    tiruLokasi(25);
    const s = pasangForm();
    await s.ambilLokasi();
    await s.simpanBerhasil();
    assert.doesNotMatch(s.teks(), /belum tersimpan/);
    await s.ambilLokasi();
    assert.match(s.teks(), TERISI);
    s.bongkar();
  });
});
