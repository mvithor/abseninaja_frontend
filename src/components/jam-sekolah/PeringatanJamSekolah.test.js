// Peringatan "jam sekolah belum diatur": tampil hanya untuk true, diam untuk galat atau backend lama, satu permintaan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { buatKlienKueri } from '../../utils/klienKueri.js';
import { opsiJamSekolah } from '../../utils/jamSekolah.js';

const URL = '/api/v1/admin-sekolah/dasbor/ringkasan';
const STUB_WIDGET = 'export default function Widget() { return null; }';
let m;

before(async () => {
  m = await muatModulUji(
    {
      peringatan: 'src/components/jam-sekolah/PeringatanJamSekolah.jsx',
      pindai: 'src/views/apps/admin-sekolah/absensi/QrCodeScanView.jsx',
      dasbor: 'src/views/dashboard/AdminSekolah.jsx',
    },
    {
      tiruan: {
        '^src/utils/axiosInstance$': 'export default { get: async () => ({ data: {} }), post: async () => ({}) };',
        '^src/components/dashboards-admin-sekolah/': STUB_WIDGET,
        '^src/components/container/PageContainer$': STUB_WIDGET,
      },
    },
  );
});

const klienTiruan = (jawab) => {
  const panggilan = [];
  return { panggilan, get: async (url) => { panggilan.push(url); return jawab(); } };
};
const galat = (status) => Object.assign(new Error('galat'), { response: { status, data: {} } });

/** Menjalankan opsi kueri lewat QueryClient aplikasi sampai selesai, seperti komponen yang terpasang. */
const jalankan = (klien) => new Promise((selesai) => {
  const qc = buatKlienKueri();
  const pengamat = new QueryObserver(qc, opsiJamSekolah(klien));
  const lepas = pengamat.subscribe((hasil) => {
    if (hasil.isFetching || hasil.isPending) return;
    lepas();
    qc.clear();
    selesai(hasil);
  });
});

const render = (hasilKueri) => {
  globalThis.__uji = { useQuery: () => hasilKueri };
  let pohon;
  renderDangkal(() => { pohon = m.peringatan.default({}); return pohon; });
  return pohon;
};

describe('opsiJamSekolah', () => {
  it('true dari server: satu permintaan ke dasbor ringkasan', async () => {
    const klien = klienTiruan(() => ({ data: { data: { jam_sekolah_belum_diatur: true } } }));
    const hasil = await jalankan(klien);
    assert.equal(hasil.data, true);
    assert.deepEqual(klien.panggilan, [URL]);
  });

  for (const [nama, isi] of [
    ['false', { data: { jam_sekolah_belum_diatur: false } }],
    ['bidang tidak ada', { data: {} }],
    ['data tidak ada', {}],
    ['bukan boolean', { data: { jam_sekolah_belum_diatur: 'true' } }],
    ['halaman HTML', '<!doctype html>'],
  ]) {
    it(`${nama}: dianggap tidak perlu peringatan`, async () => {
      const hasil = await jalankan(klienTiruan(() => ({ data: isi })));
      assert.equal(hasil.data, false);
      assert.equal(hasil.isError, false);
    });
  }

  for (const status of [404, 500]) {
    it(`${status}: galat tanpa diulang, peringatan tidak tampil`, async () => {
      const klien = klienTiruan(() => { throw galat(status); });
      const hasil = await jalankan(klien);
      assert.equal(hasil.isError, true);
      assert.equal(klien.panggilan.length, 1);
      assert.equal(render(hasil), null);
    });
  }

  it('tidak ditanya ulang saat fokus jendela atau jaringan pulih', () => {
    const opsi = opsiJamSekolah({});
    assert.equal(opsi.retry, false);
    assert.equal(opsi.refetchOnWindowFocus, false);
    assert.equal(opsi.refetchOnReconnect, false);
    assert.equal(opsi.refetchInterval, undefined);
  });
});

describe('PeringatanJamSekolah', () => {
  it('belum diatur: teks dan tautan ke pengaturan jam', () => {
    const pohon = render({ data: true, isError: false });
    assert.match(teksPohon(pohon), /^Jam sekolah belum diatur, semua murid dicatat Hadir\. Atur jam sekolah$/);
    const tautan = cariSemua(pohon, (el) => el.props?.to !== undefined);
    assert.equal(tautan.length, 1);
    assert.equal(tautan[0].props.to, '/dashboard/admin-sekolah/pengaturan-jam');
  });

  for (const [nama, hasil] of [
    ['memuat', { data: undefined, isError: false }],
    ['sudah diatur', { data: false, isError: false }],
    ['galat sesudah data lama true', { data: true, isError: true }],
  ]) {
    it(`${nama}: tidak tampil`, () => assert.equal(render(hasil), null));
  }
});

describe('pemasangan', () => {
  const pasang = (modul) => {
    globalThis.__uji = { useQuery: () => ({ data: undefined }) };
    let pohon;
    renderDangkal(() => { pohon = modul.default({}); return pohon; });
    return pohon;
  };

  it('layar pindai: satu peringatan, pemindai tetap ada tanpa menunggu jawaban', () => {
    const pohon = pasang(m.pindai);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PeringatanJamSekolah').length, 1);
    assert.ok(cariNama(pohon, 'QRCodeScanner'));
  });

  it('dasbor admin: satu peringatan', () => {
    const pohon = pasang(m.dasbor);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PeringatanJamSekolah').length, 1);
  });
});
