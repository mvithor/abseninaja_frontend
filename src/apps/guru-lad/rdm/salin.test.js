// Salin nilai SAS dari kelas guru sebelumnya, kelas lepas baca saja, dan penjagaan draf.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { PESAN_SALIN, ruteBelumAda } from './salin.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  const server = 'export default { get: (u) => globalThis.__server("get", u), put: (u, b) => globalThis.__server("put", u, b), post: (u, b) => globalThis.__server("post", u, b) };';
  m = await muatModulUji(
    {
      kunci: 'src/utils/hasilTidakPasti.js',
      panel: 'src/apps/guru-lad/rdm/RdmPanel.jsx',
      salin: 'src/apps/guru-lad/rdm/SalinSas.jsx',
      sas: 'src/apps/guru-lad/rdm/NilaiSas.jsx',
      baca: 'src/apps/guru-lad/rdm/NilaiSasBacaSaja.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': server,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jakarta";',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;`,
      },
    },
  );
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });
const klienTiruan = (awal = {}) => ({
  catatan: [],
  cache: new Map(Object.entries(awal)),
  cancelQueries: async () => {},
  invalidateQueries(o) { this.catatan.push(o.queryKey.join('/')); },
  setQueryData(k, v) { const kunci = k.join('/'); this.cache.set(kunci, typeof v === 'function' ? v(this.cache.get(kunci)) : v); },
});
const tolakan = (status, kode, msg) => Object.assign(new Error(String(status)), { response: { status, data: kode ? { kode, msg } : {} } });
const putus = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const teks = (pohon) => cariSemua(pohon, (e) => e.props.severity).map((e) => teksPohon(e)).join(' | ');
const tombol = (pohon, label) => cariSemua(pohon, (e) => e.props.onClick && e.props.children === label)[0];

const MURID = [{ siswa_id: 1, nama: 'Dimas', nilai: 80, terkunci: false }, { siswa_id: 2, nama: 'Sari', nilai: null, terkunci: false }];
const SUMBER = [{ kelas_mapel_id: 12, guru_nama: 'Bu Rina', jumlah_nilai: 30 }];
const permintaan = (status, tambahan = {}) => ({
  id: 5, status, guru_nama: 'Bu Rina', jumlah_nilai: 30, diminta_pada: '2026-12-24T14:00:00+07:00', alasan_tolak: null, hasil: null, ...tambahan,
});

describe('RdmPanel: kelas lepas dan salin SAS', () => {
  const pasang = ({ sas, salin, galatRdm = null, galatSas = null, galatSalin = null }) => {
    const opsi = {};
    const ulang = [];
    const klien = klienTiruan();
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klien,
      useQuery: (o) => {
        const nama = String(o.queryKey.at(-1) === '30' ? o.queryKey[0] : o.queryKey.at(-1));
        opsi[nama] = o;
        const dasar = { isFetched: true, isFetchedAfterMount: true, refetch: async () => { ulang.push(nama); } };
        if (nama === 'rdm') return { ...dasar, data: galatRdm ? undefined : { kelas: {}, murid: [], masalah: [], lembar: [] }, error: galatRdm };
        if (nama === 'nilai-sas') return { ...dasar, data: sas, error: galatSas };
        if (nama === 'lad-salin-sas') return { ...dasar, data: salin, error: galatSalin };
        return { ...dasar, data: { status: 'tersinkron', catatan: null } };
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: {}, kemampuan: [], onAksesBerubah: () => {},
    });
    const ada = (n) => Boolean(cariNama(r.render(), n));
    return {
      r, opsi, ulang, klien, ada,
    };
  };
  const BAGIAN = ['KesiapanRdm', 'PengaturanRdm', 'NilaiSas', 'SalinSas', 'AlurBerkas'];

  it('kelas lepas: hanya nilai baca saja, tanpa galat dan tanpa GET salin', () => {
    const p = pasang({ sas: { hanya_baca: true, nilai_sas: MURID }, galatRdm: tolakan(409, 'KELAS_LEPAS') });
    assert.ok(p.ada('NilaiSasBacaSaja'));
    assert.deepEqual(BAGIAN.filter(p.ada), []);
    assert.equal(p.opsi['lad-salin-sas'].enabled, false);
    assert.equal(cariSemua(p.r.render(), (e) => e.props.severity === 'error').length, 0);
  });

  it('kelas lepas yang aksesnya ditolak (403, 404) tidak menampilkan nilai', () => {
    for (const status of [403, 404]) {
      const p = pasang({ sas: { hanya_baca: true, nilai_sas: MURID }, galatRdm: tolakan(status, 'TIDAK_DITEMUKAN') });
      assert.equal(p.ada('NilaiSasBacaSaja'), false, String(status));
    }
  });

  it('GET salin hanya pada hanya_baca false; jawaban lama tanpa hanya_baca berjalan seperti semula', async () => {
    const lama = pasang({ sas: { nilai_sas: MURID }, salin: { sumber: SUMBER, permintaan: null } });
    assert.equal(lama.opsi['lad-salin-sas'].enabled, false);
    assert.equal(lama.ada('SalinSas'), false);
    assert.ok(lama.ada('NilaiSas'));
    const baru = pasang({ sas: { hanya_baca: false, nilai_sas: MURID }, salin: { sumber: SUMBER, permintaan: null } });
    assert.equal(baru.opsi['lad-salin-sas'].enabled, true);
    assert.deepEqual(baru.opsi['lad-salin-sas'].queryKey, ['lad-salin-sas', 7, '30']);
    assert.ok(baru.ada('SalinSas'));
    const kiriman = [];
    globalThis.__server = async (metode, url) => { kiriman.push(`${metode} ${url}`); return { data: {} }; };
    await baru.opsi['lad-salin-sas'].queryFn();
    assert.deepEqual(kiriman, ['get /api/v1/lad/kelas/30/salin-sas']);
  });

  it('DISETUJUI memuat ulang data kelas sekali; MENUNGGU tidak', async () => {
    const sas = { hanya_baca: false, nilai_sas: MURID };
    const setuju = pasang({ sas, salin: { sumber: [], permintaan: permintaan('DISETUJUI') } });
    setuju.r.render();
    setuju.r.render();
    await tunggu();
    assert.equal(setuju.klien.catatan.filter((k) => k === 'lad/kelas/30').length, 1);
    const menunggu = pasang({ sas, salin: { sumber: [], permintaan: permintaan('MENUNGGU') } });
    menunggu.r.render();
    await tunggu();
    assert.deepEqual(menunggu.klien.catatan, []);
  });

  it('"Periksa ulang" ikut membaca status salinan', async () => {
    const p = pasang({ sas: { hanya_baca: false, nilai_sas: MURID }, salin: { sumber: SUMBER, permintaan: null } });
    await cariNama(p.r.render(), 'JudulTab').props.aksi.props.onClick();
    assert.ok(p.ulang.includes('lad-salin-sas'));
  });

  it('GET salin yang menjawab KELAS_LEPAS memuat ulang kelas', async () => {
    const p = pasang({ sas: { hanya_baca: false, nilai_sas: MURID }, galatSalin: tolakan(409, 'KELAS_LEPAS') });
    p.r.render();
    await tunggu();
    assert.ok(p.klien.catatan.includes('lad/kelas/30'));
  });
});

describe('NilaiSasBacaSaja', () => {
  it('nama murid dan nilai tampil tanpa isian dan tombol', () => {
    const pohon = renderDangkal(m.baca.default, { daftar: MURID }).render();
    const isi = teksPohon(pohon);
    assert.ok(isi.includes('Dimas') && isi.includes('Sari') && isi.includes('80'), isi);
    assert.match(teks(pohon), /hanya bisa dilihat/);
    assert.equal(cariSemua(pohon, (e) => e.props.onClick || e.props.onChange || e.props.inputProps).length, 0);
  });

  it('tidak mengulang judul "Nilai SAS" yang sudah ditulis kepala tab', () => {
    const pohon = renderDangkal(m.baca.default, { daftar: MURID }).render();
    assert.equal(cariSemua(pohon, (e) => e.props.judul === 'Nilai SAS' || e.props.children === 'Nilai SAS').length, 0);
  });
});

describe('SalinSas', () => {
  const pasang = (props = {}, balas = async () => ({ data: {} })) => {
    const kiriman = [];
    const muat = [];
    const klien = klienTiruan({ 'lad-salin-sas/7/30': { sumber: SUMBER, permintaan: null } });
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => { kiriman.push({ metode, url, badan }); return balas(); };
    const semua = {
      kelasId: '30', userId: 7, data: { sumber: SUMBER, permintaan: null }, galat: null, onMuatLagi: () => muat.push(1), ...props,
    };
    const r = renderDangkal(m.salin.default, semua);
    const kirim = async () => {
      tombol(r.render(), 'Minta persetujuan admin').props.onClick();
      tombol(r.render(), 'Kirim permintaan').props.onClick();
      await tunggu();
    };
    return {
      r, kiriman, muat, klien, kirim,
    };
  };

  it('tidak tampil bila sumber dan permintaan kosong, saat memuat, atau rute belum ada', () => {
    for (const props of [
      { data: { sumber: [], permintaan: null } }, { data: undefined }, { data: undefined, galat: tolakan(404) },
    ]) assert.equal(pasang(props).r.render(), null);
    assert.equal(ruteBelumAda(tolakan(404, 'KELAS_SUMBER_TIDAK_DITEMUKAN')), false);
  });

  it('minta persetujuan lewat konfirmasi, lalu status MENUNGGU masuk cache', async () => {
    const p = pasang({}, async () => ({ data: { permintaan: permintaan('MENUNGGU') } }));
    tombol(p.r.render(), 'Minta persetujuan admin').props.onClick();
    assert.equal(p.kiriman.length, 0, 'belum terkirim sebelum dikonfirmasi');
    await p.kirim();
    assert.deepEqual(p.kiriman, [{ metode: 'post', url: '/api/v1/lad/kelas/30/salin-sas', badan: { kelas_sumber_id: 12 } }]);
    assert.equal(p.klien.cache.get('lad-salin-sas/7/30').permintaan.status, 'MENUNGGU');
  });

  it('sumber lebih dari satu: harus dipilih dulu', () => {
    const p = pasang({ data: { sumber: [...SUMBER, { kelas_mapel_id: 13, guru_nama: 'Pak Budi', jumlah_nilai: 4 }], permintaan: null } });
    assert.equal(tombol(p.r.render(), 'Minta persetujuan admin').props.disabled, true);
    cariNama(p.r.render(), 'KolomIsian').props.onChange({ target: { value: '13' } });
    assert.equal(tombol(p.r.render(), 'Minta persetujuan admin').props.disabled, false);
  });

  it('MENUNGGU, DISETUJUI, dan DITOLAK', () => {
    const tampil = (p) => pasang({ data: { sumber: SUMBER, permintaan: p } }).r.render();
    const menunggu = tampil(permintaan('MENUNGGU'));
    assert.match(teks(menunggu), /Menunggu persetujuan admin sekolah\. Diminta 24 Desember 2026: 30 nilai SAS dari Bu Rina/);
    assert.equal(tombol(menunggu, 'Minta persetujuan admin'), undefined);
    const setuju = tampil(permintaan('DISETUJUI', { hasil: { disalin: 27, sudah_terisi: 2, tanpa_pasangan: 1, dari_aplikasi: 3 } }));
    for (const bagian of [
      'Dari 33 nilai SAS yang terisi di kelas guru sebelumnya:',
      'Disalin ke kelas ini: 27',
      'Murid sudah punya nilai di kelas ini, dibiarkan: 2',
      'Murid tidak ditemukan atau tidak aktif di kelas ini, tidak disalin: 1',
      'Nilai dari penilaian aplikasi di kelas lama, tidak disalin: 3',
    ]) {
      assert.ok(teksPohon(setuju).includes(bagian), bagian);
    }
    assert.equal(tombol(setuju, 'Minta persetujuan admin'), undefined);
    const tolak = tampil(permintaan('DITOLAK', { alasan_tolak: 'Guru salah' }));
    assert.match(teks(tolak), /ditolak admin\. Alasan: Guru salah/);
    assert.ok(tombol(tolak, 'Minta persetujuan admin'), 'boleh ajukan lagi');
  });

  it('kelas guru lama sudah dihapus: ketiga status tetap terbaca tanpa "null"', () => {
    for (const [status, kalimat] of [
      ['MENUNGGU', /30 nilai SAS dari kelas guru sebelumnya\./],
      ['DISETUJUI', /Salinan dari kelas guru sebelumnya\./],
      ['DITOLAK', /Permintaan salin dari kelas guru sebelumnya ditolak admin\./],
    ]) {
      const pohon = pasang({ data: { sumber: [], permintaan: permintaan(status, { guru_nama: null }) } }).r.render();
      assert.match(teks(pohon), kalimat, status);
      assert.doesNotMatch(teksPohon(pohon), /null|undefined/, status);
    }
  });

  it('tiap kode galat POST punya pesan, dan status dibaca ulang', async () => {
    for (const [kode, pesan] of Object.entries(PESAN_SALIN)) {
      const status = { KELAS_SUMBER_TIDAK_DITEMUKAN: 404, ISIAN_TIDAK_SAH: 422 }[kode] ?? 409;
      const p = pasang({}, async () => { throw tolakan(status, kode, 'mentah'); });
      await p.kirim();
      assert.ok(teks(p.r.render()).includes(pesan), kode);
      assert.equal(p.muat.length, 1, kode);
    }
  });

  it('pesan tetap tampil walau sumber menjadi kosong sesudah galat', async () => {
    const p = pasang({}, async () => { throw tolakan(409, 'SAS_SUDAH_DITAUTKAN'); });
    await p.kirim();
    assert.ok(p.klien.catatan.includes('lad/kelas/30'));
    const pohon = p.r.render({
      kelasId: '30', userId: 7, data: { sumber: [], permintaan: null }, galat: null, onMuatLagi: () => {},
    });
    assert.ok(teks(pohon).includes(PESAN_SALIN.SAS_SUDAH_DITAUTKAN));
  });

  it('koneksi putus: belum pasti terkirim; rute belum ada: tanpa galat', async () => {
    const a = pasang({}, async () => { throw putus(); });
    await a.kirim();
    assert.match(teks(a.r.render()), /belum pasti apakah permintaan terkirim/);
    const b = pasang({}, async () => { throw tolakan(404); });
    await b.kirim();
    assert.equal(teks(b.r.render()), '');
    assert.equal(b.muat.length, 1);
  });

  it('GET gagal menampilkan keterangan dan "Coba lagi"', () => {
    for (const [galat, pola] of [
      [tolakan(409, 'KELAS_LEPAS'), /sudah tidak tersambung/], [tolakan(409, 'KELAS_MANUAL'), /Kelas manual/], [putus(), /Tidak dapat terhubung/],
    ]) {
      const p = pasang({ data: undefined, galat });
      assert.match(teks(p.r.render()), pola);
      cariSemua(p.r.render(), (e) => e.props.action)[0].props.action.props.onClick();
      assert.equal(p.muat.length, 1);
    }
  });

  it('jawaban yang tiba sesudah akun berganti tidak menyentuh cache', async () => {
    const p = pasang({}, async () => {
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      return { data: { permintaan: permintaan('MENUNGGU') } };
    });
    await p.kirim();
    assert.equal(p.klien.cache.get('lad-salin-sas/7/30').permintaan, null);
  });
});

describe('draf nilai SAS terhadap nilai salinan', () => {
  // `hanyaBaca` undefined meniru server lama. Isian tidak diberi tahu apa pun tentang status permintaan salin.
  const pasang = ({ hanyaBaca = false, bacaBaru, galatBaca, awal = MURID } = {}) => {
    const kiriman = [];
    const klien = klienTiruan();
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => {
      kiriman.push({ metode, url, badan });
      if (metode === 'get' && galatBaca) throw galatBaca;
      return { data: metode === 'get' ? (bacaBaru ?? { hanya_baca: false, nilai_sas: awal }) : {} };
    };
    const props = (daftar) => ({
      kelasId: '30', sas: { hanya_baca: hanyaBaca, nilai_sas: daftar }, petaMurid: new Map(), onKotor: () => {},
    });
    const r = renderDangkal(m.sas.default, props(awal));
    const ketik = (i, value) => cariSemua(r.render(), (e) => e.props.inputProps?.['data-baris'] === i)[0].props.onChange({ target: { value } });
    const bilah = () => cariNama(r.render(), 'BilahSimpan').props;
    const simpan = async () => { bilah().onSimpan(); await tunggu(); };
    const setujui = async (label) => { tombol(r.render(), label).props.onClick(); await tunggu(); };
    const dialog = () => cariNama(r.render(), 'Dialog').props.open;
    const metode = () => kiriman.map((k) => k.metode);
    return {
      r, props, ketik, bilah, simpan, setujui, dialog, metode, kiriman, klien,
    };
  };
  const DISALIN = [MURID[0], { ...MURID[1], nilai: 90 }];

  it('nilai yang masuk di bawah draf diberi tahu dan diganti hanya sesudah konfirmasi', async () => {
    const p = pasang({ bacaBaru: { hanya_baca: false, nilai_sas: DISALIN } });
    p.ketik(1, '75');
    p.r.render(p.props(DISALIN));
    assert.equal(p.bilah().jumlahKotor, 1, 'draf tidak hilang');
    assert.match(teksPohon(p.r.render()), /Tersimpan sekarang: 90/);
    await p.simpan();
    assert.deepEqual(p.metode(), []);
    assert.equal(p.dialog(), true);
    await p.setujui('Ganti dan simpan');
    assert.deepEqual(p.metode(), ['get', 'put']);
    assert.deepEqual(p.kiriman[1].badan, { sel: [{ siswa_id: 2, nilai: 75 }] });
  });

  it('simpan membaca nilai dulu walau status permintaan belum terbaca, dan berhenti bila sudah bergeser', async () => {
    const p = pasang({ bacaBaru: { hanya_baca: false, nilai_sas: DISALIN } });
    p.ketik(1, '75');
    await p.simpan();
    assert.deepEqual(p.metode(), ['get']);
    assert.equal(p.klien.cache.get('lad/kelas/30/nilai-sas').nilai_sas[1].nilai, 90);
    p.r.render(p.props(DISALIN));
    assert.equal(p.bilah().jumlahKotor, 1);
    assert.match(teks(p.r.render()), /berbeda dengan nilai yang baru masuk/);
  });

  it('nilai yang tidak bergeser tersimpan dengan tepat satu GET per simpan', async () => {
    const p = pasang();
    p.ketik(1, '75');
    await p.simpan();
    assert.deepEqual(p.metode(), ['get', 'put']);
    assert.deepEqual(p.kiriman[1].badan, { sel: [{ siswa_id: 2, nilai: 75 }] }, 'tanpa kunci baru');
  });

  it('baca ulang yang gagal menahan simpan', async () => {
    const p = pasang({ galatBaca: putus() });
    p.ketik(1, '75');
    await p.simpan();
    assert.deepEqual(p.metode(), ['get']);
    assert.match(teks(p.r.render()), /isian belum disimpan/);
    assert.equal(p.bilah().jumlahKotor, 1);
  });

  it('server lama tanpa hanya_baca langsung menyimpan seperti semula', async () => {
    const p = pasang({ hanyaBaca: null });
    p.ketik(1, '75');
    await p.simpan();
    assert.deepEqual(p.metode(), ['put']);
  });

  // Kosongkan A, isi B yang kosong, buka konfirmasi, lalu B terisi dari salinan selagi dialog terbuka.
  it('konfirmasi lama tidak berlaku bila nilai asal berubah selagi dialog terbuka', async () => {
    const p = pasang({ bacaBaru: { hanya_baca: false, nilai_sas: DISALIN } });
    p.ketik(0, '');
    p.ketik(1, '75');
    await p.simpan();
    assert.equal(p.dialog(), true);
    p.r.render(p.props(DISALIN));
    await p.setujui('Kosongkan dan simpan');
    assert.deepEqual(p.metode(), [], 'tidak ada yang dikirim');
    assert.equal(p.dialog(), false);
    assert.match(teks(p.r.render()), /berubah sesudah konfirmasi dibuka/);
    assert.equal(p.bilah().jumlahKotor, 2, 'draf tidak hilang');
    // Konfirmasi baru menghitung keduanya.
    await p.simpan();
    assert.match(teksPohon(p.r.render()), /1 nilai SAS berubah sesudah isian diketik/);
    assert.match(teksPohon(p.r.render()), /1 nilai SAS yang sudah tersimpan akan dikosongkan/);
    await p.setujui('Ganti dan simpan');
    assert.deepEqual(p.metode(), ['get', 'put']);
  });

  it('konfirmasi tetap berlaku bila yang berubah bukan sel yang dikirim', async () => {
    const tiga = [...MURID, { siswa_id: 3, nama: 'Ayu', nilai: null, terkunci: false }];
    const berubah = [...MURID, { ...tiga[2], nilai: 60 }];
    const p = pasang({ awal: tiga, bacaBaru: { hanya_baca: false, nilai_sas: berubah } });
    p.ketik(0, '');
    await p.simpan();
    p.r.render(p.props(berubah));
    await p.setujui('Kosongkan dan simpan');
    assert.deepEqual(p.metode(), ['get', 'put']);
  });
});

describe('pemeriksaan nilai_sebelum di server', () => {
  const AWAL = [
    { siswa_id: 1, nama: 'Dimas', nilai: 80, terkunci: false },
    { siswa_id: 2, nama: 'Sari', nilai: null, terkunci: false },
    { siswa_id: 3, nama: 'Ayu', nilai: 70, terkunci: false },
  ];
  // Server tiruan memberi jawaban PUT berurutan; sisanya berhasil. `layar()` meneruskan isi cache ke komponen.
  const pasang = ({ cek = true, jawabanPut = [] } = {}) => {
    const kiriman = [];
    const data = { hanya_baca: false, nilai_sas: AWAL, ...(cek === null ? {} : { cek_nilai_sebelum: cek }) };
    const klien = klienTiruan({ 'lad/kelas/30/nilai-sas': data });
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => {
      kiriman.push({ metode, url, badan });
      if (metode === 'get') return { data };
      const galat = jawabanPut.shift();
      if (galat) throw galat;
      return { data: {} };
    };
    const props = () => ({
      kelasId: '30', sas: klien.cache.get('lad/kelas/30/nilai-sas'), petaMurid: new Map(), onKotor: () => {},
    });
    const r = renderDangkal(m.sas.default, props());
    const layar = () => r.render(props());
    const isian = (i) => cariSemua(layar(), (e) => e.props.inputProps?.['data-baris'] === i)[0];
    const ketik = (i, value) => isian(i).props.onChange({ target: { value } });
    const bilah = () => cariNama(layar(), 'BilahSimpan').props;
    const simpan = async () => { bilah().onSimpan(); await tunggu(); };
    const setujui = async (label) => { tombol(layar(), label).props.onClick(); await tunggu(); };
    const dialog = () => cariNama(layar(), 'Dialog').props.open;
    return {
      kiriman, klien, layar, isian, ketik, bilah, simpan, setujui, dialog,
    };
  };
  const bentrok = (galat) => Object.assign(new Error('409'), {
    response: { status: 409, data: { kode: 'NILAI_BERUBAH', msg: 'Nilai berubah', galat } },
  });

  it('flag true: tiap sel memuat nilai tersimpan di layar, angka atau null, tanpa baca ulang', async () => {
    const p = pasang();
    p.ketik(1, '75');
    p.ketik(2, '72,5');
    await p.simpan();
    assert.deepEqual(p.kiriman.map((k) => k.metode), ['put']);
    assert.deepEqual(p.kiriman[0].badan, {
      sel: [{ siswa_id: 2, nilai: 75, nilai_sebelum: null }, { siswa_id: 3, nilai: 72.5, nilai_sebelum: 70 }],
    });
  });

  it('flag tidak ada atau bukan true tegas: tanpa kunci asing, baca ulang dulu', async () => {
    for (const cek of [null, false, 'ya']) {
      const p = pasang({ cek });
      p.ketik(1, '75');
      await p.simpan();
      assert.deepEqual(p.kiriman.map((k) => k.metode), ['get', 'put'], String(cek));
      assert.deepEqual(p.kiriman[1].badan, { sel: [{ siswa_id: 2, nilai: 75 }] }, String(cek));
    }
  });

  it('409 beberapa sel: draf tetap, nilai terbaru tampil, lalu simpan ulang sesudah konfirmasi', async () => {
    const p = pasang({
      jawabanPut: [bentrok([
        { kolom: 'sel[0]', indeks: 0, pesan: 'berubah', nilai_sekarang: 90 },
        { kolom: 'sel[2]', indeks: 2, pesan: 'berubah', nilai_sekarang: null },
      ])],
    });
    p.ketik(0, '85');
    p.ketik(1, '75');
    p.ketik(2, '72');
    await p.simpan();
    assert.equal(p.bilah().jumlahKotor, 3, 'draf tidak hilang');
    assert.deepEqual([0, 1, 2].map((i) => p.isian(i).props.value), ['85', '75', '72']);
    assert.deepEqual(p.klien.cache.get('lad/kelas/30/nilai-sas').nilai_sas.map((n) => n.nilai), [90, null, null]);
    const isi = teksPohon(p.layar());
    assert.match(isi, /Tersimpan sekarang: 90/);
    assert.match(isi, /Tersimpan sekarang: kosong/);
    assert.match(teks(p.layar()), /2 nilai SAS sudah berubah sejak tampil di layar, jadi belum ada yang disimpan/);
    assert.ok(p.klien.catatan.includes('lad/kelas/30'));

    await p.simpan();
    assert.equal(p.kiriman.length, 1, 'menunggu konfirmasi');
    assert.equal(p.dialog(), true);
    assert.match(teksPohon(p.layar()), /2 nilai SAS berubah sesudah isian diketik/);
    await p.setujui('Ganti dan simpan');
    assert.deepEqual(p.kiriman[1].badan, {
      sel: [
        { siswa_id: 1, nilai: 85, nilai_sebelum: 90 }, { siswa_id: 2, nilai: 75, nilai_sebelum: null },
        { siswa_id: 3, nilai: 72, nilai_sebelum: null },
      ],
    });
    assert.equal(p.bilah().jumlahKotor, 0);
  });

  it('nilai yang berbalik ke nilai saat diketik tetap meminta konfirmasi ganti', async () => {
    const p = pasang({ jawabanPut: [bentrok([{ kolom: 'sel[0]', indeks: 0, pesan: 'berubah', nilai_sekarang: null }])] });
    p.ketik(1, '75');
    // Layar sempat menampilkan 90, guru menyetujui penggantian, lalu di server sel itu sudah kosong lagi.
    const data = p.klien.cache.get('lad/kelas/30/nilai-sas');
    p.klien.cache.set('lad/kelas/30/nilai-sas', { ...data, nilai_sas: data.nilai_sas.map((n) => (n.siswa_id === 2 ? { ...n, nilai: 90 } : n)) });
    await p.simpan();
    await p.setujui('Ganti dan simpan');
    assert.equal(p.kiriman[0].badan.sel[0].nilai_sebelum, 90);
    await p.simpan();
    assert.equal(p.kiriman.length, 1);
    assert.equal(p.dialog(), true);
  });
});

describe('permintaan tab pada kelas lepas', () => {
  const LEPAS = { sumber: 'ABSENIN', sambungan: { lepas_pada: '2026-12-01T00:00:00+07:00' } };
  const TERSAMBUNG = { sumber: 'ABSENIN', sambungan: { lepas_pada: null } };
  const RDM = { kelas: {}, murid: [], masalah: [], lembar: [] };

  // Cache TanStack asli: yang dihitung adalah permintaan yang benar-benar berangkat.
  const buka = ({ kelas, sas, galatSas, gantung = false }) => {
    const kiriman = [];
    const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const pengamat = new Map();
    const jawaban = { sas };
    globalThis.__server = async (metode, url) => {
      const rute = url.split('/').pop();
      kiriman.push(rute);
      if (gantung) return new Promise(() => {});
      if (rute === 'nilai-sas') {
        if (galatSas) throw galatSas;
        return { data: jawaban.sas };
      }
      if (rute === 'rdm') {
        if (jawaban.sas?.hanya_baca === true || galatSas) throw tolakan(409, 'KELAS_LEPAS', 'Kelas terputus');
        return { data: RDM };
      }
      return { data: { sumber: [], permintaan: null } };
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klien,
      useQuery: (o) => {
        const kunci = JSON.stringify(o.queryKey);
        let p = pengamat.get(kunci);
        if (!p) {
          p = new QueryObserver(klien, o);
          pengamat.set(kunci, p);
          p.subscribe(() => {});
        } else p.setOptions(o);
        return p.getCurrentResult();
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas, kemampuan: [], onAksesBerubah: () => {},
    });
    const diam = async () => {
      for (let i = 0; i < 6; i += 1) { r.render(); await tunggu(); }
      return r.render();
    };
    const periksaUlang = async () => {
      kiriman.length = 0;
      await cariNama(r.render(), 'JudulTab').props.aksi.props.onClick();
      return diam();
    };
    const tutup = () => { r.bongkar(); klien.clear(); };
    return {
      kiriman, jawaban, diam, periksaUlang, tutup,
    };
  };

  it('kelas yang sudah diketahui lepas tidak pernah meminta rdm, dan nilainya tetap tampil', async () => {
    const p = buka({ kelas: LEPAS, sas: { hanya_baca: true, nilai_sas: MURID } });
    let pohon = await p.diam();
    assert.deepEqual(p.kiriman, ['nilai-sas']);
    assert.ok(cariNama(pohon, 'NilaiSasBacaSaja'));
    pohon = await p.periksaUlang();
    assert.deepEqual(p.kiriman, ['nilai-sas']);
    assert.ok(cariNama(pohon, 'NilaiSasBacaSaja'));
    p.tutup();
  });

  it('kelas biasa meminta rdm dan nilai-sas sekaligus, tanpa menunggu satu sama lain', async () => {
    const p = buka({ kelas: TERSAMBUNG, sas: { hanya_baca: false, nilai_sas: MURID }, gantung: true });
    await p.diam();
    assert.deepEqual([...p.kiriman].sort(), ['nilai-sas', 'rdm']);
    p.tutup();
  });

  it('baru ketahuan lepas dari server: rdm sekali saat dibuka, tidak diulang oleh "Periksa ulang"', async () => {
    const p = buka({ kelas: TERSAMBUNG, sas: { hanya_baca: true, nilai_sas: MURID } });
    let pohon = await p.diam();
    assert.deepEqual([...p.kiriman].sort(), ['nilai-sas', 'rdm']);
    assert.ok(cariNama(pohon, 'NilaiSasBacaSaja'));
    pohon = await p.periksaUlang();
    assert.deepEqual(p.kiriman, ['nilai-sas']);
    assert.ok(cariNama(pohon, 'NilaiSasBacaSaja'));
    p.tutup();
  });

  it('kelas yang tersambung lagi membaca rdm kembali', async () => {
    const p = buka({ kelas: LEPAS, sas: { hanya_baca: true, nilai_sas: MURID } });
    await p.diam();
    p.jawaban.sas = { hanya_baca: false, nilai_sas: MURID };
    const pohon = await p.periksaUlang();
    assert.ok(p.kiriman.includes('rdm'), p.kiriman.join());
    assert.ok(cariNama(pohon, 'NilaiSas'));
    p.tutup();
  });

  it('server lama: jawaban tanpa hanya_baca tetap membaca rdm, dan 409 nilai-sas tetap diterangkan', async () => {
    const lama = buka({ kelas: LEPAS, sas: { nilai_sas: MURID } });
    assert.ok(cariNama(await lama.diam(), 'NilaiSas'));
    assert.ok(lama.kiriman.includes('rdm'));
    lama.tutup();
    const ditolak = buka({ kelas: LEPAS, galatSas: tolakan(409, 'KELAS_LEPAS', 'Kelas terputus') });
    assert.match(teks(await ditolak.diam()), /Kelas terputus/);
    ditolak.tutup();
  });
});
