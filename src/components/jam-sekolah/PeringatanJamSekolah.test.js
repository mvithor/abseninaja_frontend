// Peringatan "jam sekolah belum diatur": dari respons pengaturan jam, diam untuk galat, satu permintaan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { buatKlienKueri } from '../../utils/klienKueri.js';
import { KUNCI_JAM_BELUM_DIATUR, opsiJamSekolah } from '../../utils/jamSekolah.js';

const URL = '/api/v1/admin-sekolah/pengaturan-jam';
const BIDANG_JAM = ['jam_masuk', 'jam_pulang', 'jam_terlambat', 'jam_alpa'];
// Bentuk respons GET /pengaturan-jam (pengaturan-jam-controller.js di backend).
const jawaban = (ubah) => ({
  data: {
    data: { id: 3, jam_masuk: '07:00:00', jam_pulang: '14:00:00', jam_terlambat: '07:15:00', jam_alpa: '08:00:00', ...ubah },
  },
});
const STUB_WIDGET = 'export default function Widget() { return null; }';
let m;

before(async () => {
  m = await muatModulUji(
    {
      peringatan: 'src/components/jam-sekolah/PeringatanJamSekolah.jsx',
      pindai: 'src/views/apps/admin-sekolah/absensi/QrCodeScanView.jsx',
      dasbor: 'src/views/dashboard/AdminSekolah.jsx',
      isiDasbor: 'src/apps/admin-sekolah/dasbor/IsiDasbor.jsx',
      ubahJam: 'src/views/apps/admin-sekolah/pengaturan-jam/PengaturanJamEdit.jsx',
    },
    {
      tiruan: {
        '^src/utils/axiosInstance$': 'export default { get: async () => ({ data: {} }), post: async () => ({}) };',
        '^src/components/container/PageContainer$': STUB_WIDGET,
        '^src/apps/admin-sekolah/pengaturan-jam/': STUB_WIDGET,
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
  it('keempat jam terisi: tidak perlu peringatan, satu permintaan ke pengaturan jam', async () => {
    const klien = klienTiruan(() => jawaban());
    const hasil = await jalankan(klien);
    assert.equal(hasil.data, false);
    assert.deepEqual(klien.panggilan, [URL]);
  });

  for (const bidang of BIDANG_JAM) {
    for (const [nama, nilai] of [['null', null], ['kosong', '']]) {
      it(`${bidang} ${nama}: belum diatur`, async () => {
        const hasil = await jalankan(klienTiruan(() => jawaban({ [bidang]: nilai })));
        assert.equal(hasil.data, true);
      });
    }
  }

  for (const [nama, isi] of [
    ['data tidak ada', {}],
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
  const panggilan = [];
  const pasang = (modul, hasil = { data: undefined, isPending: true }) => {
    panggilan.length = 0;
    const jawab = typeof hasil === 'function' ? hasil : () => hasil;
    globalThis.__uji = { useQuery: (opsi) => { panggilan.push(opsi.queryKey); return jawab(opsi); } };
    let pohon;
    renderDangkal(() => { pohon = modul.default({}); return pohon; });
    return pohon;
  };

  for (const [nama, hasil] of [
    ['masih tertunda', { data: undefined, isPending: true, isLoading: true }],
    ['gagal', { data: undefined, isPending: false, isError: true }],
    ['belum diatur', { data: true, isPending: false }],
  ]) {
    it(`layar pindai, permintaan ${nama}: pemindai tetap terpasang dan aktif`, () => {
      const pohon = pasang(m.pindai, hasil);
      assert.deepEqual(panggilan, [], 'layar pindai tidak boleh menjalankan kueri sendiri');
      assert.equal(cariSemua(pohon, (_el, n) => n === 'PeringatanJamSekolah').length, 1);
      assert.equal(cariNama(pohon, 'QRCodeScanner')?.props.disabled, false);
    });
  }

  it('peringatan menjalankan kuerinya sendiri, tepat satu', () => {
    assert.equal(pasang(m.peringatan), null);
    assert.deepEqual(panggilan, [[...KUNCI_JAM_BELUM_DIATUR]]);
  });

  // Dasbor memakai spanduk dari ringkasan; peringatan dari pengaturan jam tidak dipasang lagi agar tidak tampil dua.
  it('dasbor admin: satu peringatan, dari ringkasan', (t) => {
    // renderDangkal tidak membersihkan efek: jam bersama dasbor ditiru supaya intervalnya tidak menahan proses uji.
    t.mock.timers.enable({ apis: ['setInterval'] });
    const halaman = pasang(m.dasbor);
    assert.equal(cariSemua(halaman, (_el, n) => n === 'PeringatanJamSekolah').length, 0);
    assert.equal(cariSemua(halaman, (_el, n) => n === 'IsiDasbor').length, 1);

    for (const [ringkasan, jumlah] of [[{ jamSekolahBelumDiatur: true }, 1], [{}, 0]]) {
      const isi = pasang(m.isiDasbor, (opsi) => (opsi.queryKey[1] === 'ringkasan' ? { data: ringkasan } : { data: undefined }));
      assert.equal(cariSemua(isi, (_el, n) => n === 'SpandukJamSekolah').length, jumlah);
      assert.equal(cariSemua(isi, (_el, n) => n === 'PeringatanJamSekolah').length, 0);
    }
  });
});

describe('menyimpan Pengaturan Jam', () => {
  it('membuang jawaban lama "belum diatur"', () => {
    const qc = buatKlienKueri();
    qc.setQueryData(KUNCI_JAM_BELUM_DIATUR, true);
    const kunciRingkasanDasbor = ['dasbor', 'ringkasan', '2026-12-14'];
    qc.setQueryData(kunciRingkasanDasbor, { jamSekolahBelumDiatur: true });
    let opsi;
    globalThis.__uji = {
      params: { id: '3' },
      queryClient: qc,
      useQuery: () => ({ data: undefined }),
      useMutation: (o) => { opsi = o; return { mutate: () => {}, isPending: false }; },
    };
    renderDangkal(() => m.ubahJam.default({}));
    const asli = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try {
      opsi.onSuccess({ data: { msg: 'Pengaturan jam berhasil diperbarui' } });
    } finally {
      globalThis.setTimeout = asli;
    }
    assert.equal(qc.getQueryData(KUNCI_JAM_BELUM_DIATUR), undefined);
    assert.equal(qc.getQueryData(kunciRingkasanDasbor), undefined);
    qc.clear();
  });
});
