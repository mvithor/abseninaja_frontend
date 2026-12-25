// Setiap layar pengunggah dijalankan sungguhan sampai `kirimUnggah`: sesi sama tetap mengulang 503 sibuk,
// sedangkan sesi yang berganti selama jeda tidak mengirim lagi dan tidak menampilkan galat apa pun.
import { before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { MutationObserver, QueryClient, onlineManager } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from './ujiKomponen.js';

const AKAR = fileURLToPath(new URL('..', import.meta.url));
const xlsx = new File(['x'], 'data.xlsx', {
  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
});
const png = new File(['x'], 'logo.png', { type: 'image/png' });

const bacaPohon = (pohon, nama) => cariSemua(pohon, (_e, n) => n === nama).map((e) => e.props);

/** Pilih berkas lalu tekan tombol impor, seperti pengguna. */
const lewatTombolImpor = async (layar) => {
  const masukan = cariSemua(layar.render(), (e) => e.type === 'input' && e.props.type === 'file')[0];
  masukan.props.onChange({ target: { files: [xlsx], value: '' } });
  const status = cariSemua(layar.render(), (e) => e.type?.name === 'AlertStatusUnggah')[0];
  return { kirim: () => status.props.onCobaLagi(), galat: () => {} };
};

/** Layar `useMutation`: jalankan `mutationFn` lalu teruskan galatnya ke `onError` seperti TanStack. */
const lewatMutasi = (isi, urutan = 0) => async (layar) => {
  layar.render();
  return {
    kirim: async () => {
      const opsi = layar.mutasi()[urutan];
      try {
        await opsi.mutationFn(isi);
      } catch (err) {
        opsi.onError(err, isi, { sesiKunci: layar.sesiAwal });
        throw err;
      }
    },
  };
};

/** Dialog lampiran hanya mengirim berkas Word sah, jadi berkas dipilih dulu seperti pengguna. */
const pilihBerkasWord = (render) => {
  cariSemua(render(), (_e, n) => n === 'PilihBerkas')[0].props.onPilih(new File(['PK'], 'kktp.docx'));
};

const pdf = new File(['%PDF'], 'soal.pdf', { type: 'application/pdf' });

/** Formulir tugas mengirim sendiri (tanpa useMutation): pilih berkas lalu tekan "Simpan draf". */
const lewatFormulirTugas = async (layar) => {
  cariSemua(layar.render(), (e) => e.type === 'input' && e.props.type === 'file')[0].props.onChange({ target: { files: [pdf], value: '' } });
  const simpan = cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Simpan draf')[0];
  return { kirim: () => simpan.props.onClick() };
};

/** Tab Rapor (RDM) mengirim sendiri: pilih berkas lewat `PemilihBerkas`, lalu tekan tombolnya. */
const lewatPemilihBerkas = (teks) => async (layar) => {
  cariSemua(layar.render(), (_e, n) => n === 'PemilihBerkas')[0].props.onTambah([xlsx]);
  const tombol = cariSemua(layar.render(), (e) => e.props.onClick && e.props.children === teks)[0];
  return { kirim: () => tombol.props.onClick() };
};

const imporLayar = (berkas) => ({ berkas, props: {}, jalankan: lewatTombolImpor });

const LAYAR = {
  imporMurid: imporLayar('src/apps/admin-sekolah/data-siswa/Add/SiswaImportForm.jsx'),
  imporWali: imporLayar('src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaImportForm.jsx'),
  imporGuru: imporLayar('src/apps/admin-sekolah/data-guru/Add/PegawaiGuruImportForm.jsx'),
  imporStaf: imporLayar('src/apps/admin-sekolah/data-staf/Add/PegawaiStafImportForm.jsx'),
  imporAlumni: imporLayar('src/apps/admin-sekolah/alumni/Import/AlumniImportForm.jsx'),
  tambahPrestasiMurid: {
    berkas: 'src/apps/admin-sekolah/prestasi-siswa/Add/PrestasiSiswaForm.jsx', jalankan: lewatMutasi(new FormData()),
  },
  tambahPrestasiMadrasah: {
    berkas: 'src/apps/admin-sekolah/prestasi-madrasah/Add/PrestasiMadrasahForm.jsx', jalankan: lewatMutasi(new FormData()),
  },
  ubahPrestasiMurid: {
    berkas: 'src/views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaEdit.jsx',
    isiEdit: 'IsiPrestasiSiswaEdit', jalankan: lewatMutasi(new FormData()),
  },
  ubahPrestasiMadrasah: {
    berkas: 'src/views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahEdit.jsx',
    isiEdit: 'IsiPrestasiMadrasahEdit', jalankan: lewatMutasi(new FormData()),
  },
  tambahEkskul: { berkas: 'src/apps/admin-sekolah/ekskul/Add/EkskulForm.jsx', jalankan: lewatMutasi(new FormData()) },
  ubahEkskul: {
    berkas: 'src/views/apps/admin-sekolah/ekskul/EkskulEdit.jsx', isiEdit: 'IsiEkskulEdit',
    jalankan: lewatMutasi({ nama_ekskul: 'Pramuka', deskripsi: '', pembina_ids: [] }),
  },
  perangkatAjar: {
    berkas: 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog.jsx',
    props: { target: { penugasan: { id: 1 }, dokumen: { jenis: { kode: 'RPP' } } }, onClose: () => {}, onSuccess: () => {} },
    jalankan: lewatMutasi(undefined),
  },
  lampiranWord: {
    berkas: 'src/apps/guru-sekolah/perangkat-ajar/LampiranWordDialog.jsx',
    props: {
      target: { penugasan: { id: 1 }, dokumen: { id: 'd-1', versi_terakhir: 1, jenis: { kode: 'kktp' } } },
      lampiranWord: true, onClose: () => {}, onSuccess: () => {},
    },
    siapkan: pilihBerkasWord,
    jalankan: lewatMutasi(undefined),
  },
  periksaBlankoLad: {
    berkas: 'src/apps/guru-lad/impor/ImporBlankoDialog.jsx', props: { buka: true },
    jalankan: lewatMutasi({ daftar: [{ file: xlsx }], meta: [] }, 0),
  },
  simpanBlankoLad: {
    berkas: 'src/apps/guru-lad/impor/ImporBlankoDialog.jsx', props: { buka: true },
    jalankan: lewatMutasi({ daftar: [{ file: xlsx }], meta: [] }, 1),
  },
  formulirTugas: {
    berkas: 'src/apps/guru-sekolah/tugas/FormulirTugas.jsx', jalankan: lewatFormulirTugas,
    props: {
      api: { buatTugas: async () => ({ data: { id: 't-1', status: 'DRAFT' } }) }, userId: 7, hariIni: '2026-12-24', mode: 'baru',
      awal: {
        offeringIds: ['o-1'], judul: 'Latihan', instruksi: '', kategori: 'HARIAN', sifat: '', kkm: '', jenisSoal: '', mode: 'FILE',
        maksLampiran: '3', tenggat: '2026-12-30', terlambat: false, batasTerlambat: '', nilaiMaks: '', sasaran: 'FULL_CLASS', murid: [],
      },
      kelasList: [], onSelesai: () => {},
    },
  },
  pratinjauRdm: {
    berkas: 'src/apps/guru-lad/rdm/AlurBerkas.jsx',
    props: {
      kelasId: '12', rdm: { kelas: {}, lembar: [] }, dasar: [], petaMurid: new Map(), adaDraf: false, onUsang: () => {},
    },
    jalankan: lewatPemilihBerkas('Periksa templat'),
  },
  bandingkanRdm: {
    berkas: 'src/apps/guru-lad/rdm/Bandingkan.jsx',
    props: { kelasId: '12', konfirmasi: [], petaMurid: new Map() },
    jalankan: lewatPemilihBerkas('Bandingkan'),
  },
  logoSekolah: {
    berkas: 'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx', komponen: 'IsiIdentitas',
    props: {
      userId: 7,
      awal: { nama: 'A', wilayah: {}, kop: { versi: 1, pratinjau: [] }, logo: null },
    },
    jalankan: lewatMutasi({ berkas: png, versi: 1 }, 1),
  },
  simpanMenuKantin: {
    berkas: 'src/views/apps/admin-kantin/MenuKantinPage.jsx',
    jalankan: lewatMutasi({ mode: 'buat', payload: new FormData() }, 0),
  },
};

let m;

before(async () => {
  // Formulir tugas memasang penahan pergi, jadi jendela tiruan perlu pendengar dan riwayat.
  const diam = () => {};
  globalThis.window = {
    location: { pathname: '/dashboard', search: '' }, addEventListener: diam, removeEventListener: diam,
    history: { state: null, pushState: diam, back: diam },
  };
  globalThis.document = { getElementById: () => null, addEventListener: diam, removeEventListener: diam };
  const modul = { kunci: 'src/utils/hasilTidakPasti.js' };
  for (const [nama, layar] of Object.entries(LAYAR)) modul[nama] = layar.berkas;
  m = await muatModulUji(modul, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { request: (c) => globalThis.__uji.server(c) };',
      'usePotretFormEdit$': 'export default () => globalThis.__uji.potret;',
    },
  });
});

/** Merender komponen layar dengan server tiruan; `opsi()` merender ulang lalu mengembalikan opsi `useMutation`. */
function siapkanLayar(nama, server) {
  const layar = LAYAR[nama];
  const pesan = [];
  let mutasi = [];
  const queryClient = new QueryClient();
  globalThis.__uji = {
    queryClient,
    potret: { potret: { id: '1', versi: 1, data: { anggota: [], pembina: [] } }, status: 'siap' },
    useQuery: () => ({ data: [], isLoading: false }),
    useMutation: (opsi) => {
      mutasi.push(opsi);
      return { mutate: () => {}, reset: () => {}, isPending: false };
    },
    server,
  };

  const ruang = m[nama];
  let komponen = layar.komponen ? ruang[layar.komponen] : ruang.default;
  let props = {
    setError: (p) => pesan.push(p), setSuccess: (p) => pesan.push(p), ...layar.props,
  };
  if (layar.isiEdit) {
    globalThis.__ujiKait = null;
    let induk;
    renderDangkal(() => { induk = komponen({}); return null; });
    const isi = cariSemua(induk, (e) => e.type?.name === layar.isiEdit)[0];
    komponen = isi.type;
    props = isi.props;
  }
  const dangkal = renderDangkal(komponen, props);
  const render = () => { mutasi = []; return dangkal.render(); };
  const opsi = () => { render(); return mutasi; };
  return { layar, render, opsi, pesan, queryClient, mutasi: () => mutasi };
}

async function jalankanLayar(nama, { gantiSesi }) {
  const kunci = m.kunci.penyimpanKunciHasilTidakPasti;
  kunci.bersihkan();
  const kiriman = [];
  const { layar, render, mutasi, pesan } = siapkanLayar(nama, async (config) => {
    kiriman.push(config.url);
    if (kiriman.length > 1) return { data: { msg: 'ok', berhasil: 1, gagal: 0, berkas: [] } };
    throw Object.assign(new Error('503'), {
      response: { status: 503, data: { kode: 'UNGGAHAN_SIBUK', msg: 'Sibuk' }, headers: { 'retry-after': '1' } },
    });
  });
  layar.siapkan?.(render);
  const aksi = await layar.jalankan({ render, mutasi, sesiAwal: kunci.sesi() });
  pesan.length = 0;

  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const janji = Promise.resolve(aksi.kirim()).catch(() => {});
    for (let i = 0; i < 5; i += 1) await giliranBerikut();
    assert.equal(kiriman.length, 1, 'kiriman pertama sudah berangkat');
    if (gantiSesi) kunci.bersihkan();
    mock.timers.tick(1000);
    await janji;
  } finally {
    mock.timers.reset();
  }
  const pohon = render();
  const galat = bacaPohon(pohon, 'AlertStatusUnggah').map((p) => p.galatUnggah).filter(Boolean);
  return { kiriman, galat, pesan: pesan.filter(Boolean), pohon };
}

describe('setiap pemanggil kirimUnggah terpagar sesi', () => {
  for (const nama of Object.keys(LAYAR)) {
    it(`${nama}: sesi sama diulang, sesi berganti berhenti tanpa pesan`, async () => {
      const sama = await jalankanLayar(nama, { gantiSesi: false });
      assert.equal(sama.kiriman.length, 2);
      const berganti = await jalankanLayar(nama, { gantiSesi: true });
      assert.equal(berganti.kiriman.length, 1);
      assert.deepEqual(berganti.galat, []);
      assert.deepEqual(berganti.pesan, []);
      assert.ok(!teksPohon(berganti.pohon).includes('Sibuk'));
    });
  }
});

// Mutasi dijalankan oleh TanStack sungguhan: saat luring tidak boleh terjeda lalu terkirim sendiri ketika daring.
const LAYAR_MUTASI = {
  tambahPrestasiMurid: [0, new FormData()],
  tambahPrestasiMadrasah: [0, new FormData()],
  ubahPrestasiMurid: [0, new FormData()],
  ubahPrestasiMadrasah: [0, new FormData()],
  tambahEkskul: [0, new FormData()],
  ubahEkskul: [0, { nama_ekskul: 'Pramuka', deskripsi: '', pembina_ids: [] }],
  perangkatAjar: [0, undefined],
  lampiranWord: [0, undefined],
  periksaBlankoLad: [0, { daftar: [{ file: xlsx }], meta: [] }],
  simpanBlankoLad: [1, { daftar: [{ file: xlsx }], meta: [] }],
  simpanMenuKantin: [0, { mode: 'buat', payload: new FormData() }],
};

describe('sepuluh mutasi unggah saat luring', () => {
  for (const [nama, [urutan, isi]] of Object.entries(LAYAR_MUTASI)) {
    it(`${nama}: gagal seketika tanpa jeda, dan tidak terkirim sendiri ketika daring`, async () => {
      let daring = false;
      const kiriman = [];
      const { layar, render, opsi, queryClient } = siapkanLayar(nama, async (config) => {
        kiriman.push(daring);
        throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', config });
      });
      layar.siapkan?.(render);
      onlineManager.setOnline(false);
      queryClient.mount();
      try {
        const pengamat = new MutationObserver(queryClient, opsi()[urutan]);
        const hasil = pengamat.mutate(isi).then(() => 'sukses', () => 'gagal');
        for (let i = 0; i < 10; i += 1) await giliranBerikut();
        assert.equal(pengamat.getCurrentResult().isPaused, false, 'mutasi terjeda');
        assert.deepEqual(kiriman, [false], 'percobaan dilakukan saat itu juga');
        assert.equal(await hasil, 'gagal');
        daring = true;
        onlineManager.setOnline(true);
        await queryClient.resumePausedMutations();
        for (let i = 0; i < 10; i += 1) await giliranBerikut();
        assert.deepEqual(kiriman, [false], 'tidak ada kiriman sesudah daring');
      } finally {
        onlineManager.setOnline(true);
        queryClient.unmount();
        queryClient.clear();
      }
    });
  }
});

describe('daftar pemanggil', () => {
  // Penjaga: pemanggil baru harus ditambahkan di atas, dan tidak boleh menyuntik klien atau pewaktu sendiri.
  it('semua berkas yang memanggil pembantu unggah tercakup', () => {
    const berkas = readdirSync(AKAR, { recursive: true })
      .map((f) => `src/${String(f).replaceAll('\\', '/')}`)
      .filter((f) => /\.(js|jsx)$/.test(f) && !f.endsWith('.test.js') && f !== 'src/utils/unggah.js')
      .filter((f) => /\bkirimUnggah\(|\bkirim = kirimUnggah\b/.test(readFileSync(AKAR + f.slice(4), 'utf8')));
    const lewatPembantu = {
      'src/components/perangkat-ajar/kirimPerangkatAjar.js':
        'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog.jsx',
      'src/apps/guru-lad/api.js': 'src/apps/guru-lad/impor/ImporBlankoDialog.jsx',
      'src/apps/guru-lad/rdm/api.js': 'src/apps/guru-lad/rdm/AlurBerkas.jsx',
      'src/apps/admin-sekolah/identitas-sekolah/logoSekolah.js':
        'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx',
      'src/apps/admin-kantin/api.js': 'src/views/apps/admin-kantin/MenuKantinPage.jsx',
    };
    const diuji = new Set(Object.values(LAYAR).map((l) => l.berkas));
    assert.equal(berkas.length, 17);
    for (const f of berkas) {
      assert.ok(diuji.has(lewatPembantu[f] ?? f), `${f} belum diuji`);
      assert.ok(!/kirimUnggah\(\{[^}]*\b(klien|tunda)\s*:/s.test(readFileSync(AKAR + f.slice(4), 'utf8')), f);
    }
  });
});
