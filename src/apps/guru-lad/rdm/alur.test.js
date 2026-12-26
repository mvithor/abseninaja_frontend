// Alur berkas RDM: pilihan murid memeriksa ulang, unduhan memakai pratinjau terakhir, penolakan di dalam Blob terbaca.
import { after, before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nanti } from 'node:timers/promises';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  m = await muatModulUji(
    {
      kunci: 'src/utils/hasilTidakPasti.js', alur: 'src/apps/guru-lad/rdm/AlurBerkas.jsx', banding: 'src/apps/guru-lad/rdm/Bandingkan.jsx',
      cocok: 'src/apps/guru-lad/rdm/CocokkanMurid.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { request: (c) => globalThis.__server(c) };',
        '(^|/)utils/unduhBerkas(\\.js)?$': 'export const picuUnduhBlob = (blob, nama) => globalThis.__unduh.push({ blob, nama });',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;`,
      },
    },
  );
  mock.timers.enable({ apis: ['setTimeout'] });
});
after(() => mock.timers.reset());

// Pewaktu ditiru, jadi giliran kejadian ditunggu lewat `setImmediate` sungguhan (pembacaan Blob perlu beberapa).
const giliran = async () => { for (let i = 0; i < 10; i += 1) await nanti(); };

const XLSX = new File(['PK'], 'Sumatif VII E.xlsx');
const baris = (ubah) => ({
  kunci: 'k1', baris: [7], nama_rdm: 'DIMAS P', nisn_rdm: '1', siswa_id: 881, nama: 'Dimas Pratama', nisn: '2',
  keadaan: 'PERLU_KONFIRMASI', alasan: 'NISN_BERBEDA', boleh_pilih_lain: false, nilai: [85], sas: null, ...ubah,
});
const pratinjau = (ubahBaris) => ({
  berkas: [{ indeks: 0, jenis: 'SUMATIF', sidik: 'r1:abc', kelas_sama: true, mapel_sama: true }],
  murid: [baris(ubahBaris)], masalah: [], perlu_setuju: [], murid_belum_berpasangan: [],
});

function pasang(balas) {
  const kiriman = [];
  let usang = 0;
  globalThis.__unduh = [];
  globalThis.__server = async (c) => {
    const nama = c.url.split('/').pop();
    const isi = { nama, responseType: c.responseType };
    for (const k of ['konfirmasi', 'sidik', 'setuju']) if (c.data.get(k) !== null) isi[k] = c.data.get(k);
    isi.berkas = c.data.getAll('berkas').map((f) => f.name);
    kiriman.push(isi);
    return balas(nama, kiriman.length);
  };
  const dasar = [];
  const props = {
    kelasId: '12', rdm: { kelas: { semester: 'Ganjil', tahun_ajaran: '2026/2027' }, lembar: [{ ke: 1 }] }, dasar,
    petaMurid: new Map(), adaDraf: false, onUsang: () => { usang += 1; },
  };
  const r = renderDangkal(m.alur.default, props);
  const tombol = (teks) => cariSemua(r.render(), (e) => e.props.onClick && teksPohon(e).includes(teks))[0];
  const mulai = async () => {
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    tombol('Periksa templat').props.onClick();
    await giliran();
  };
  /** Bagian "n. ..." pada pohon yang sekarang, untuk memeriksa apa yang tampil di langkah itu. */
  const langkah = (n) => cariSemua(r.render(), (e) => String(e.props.judul ?? '').startsWith(`${n}.`))[0];
  const teksDi = (n, severity) => teksPohon(cariSemua(langkah(n), (e) => e.props.severity === severity));
  const tombolDi = (n, teks) => cariSemua(langkah(n), (e) => e.props.onClick && teksPohon(e).includes(teks))[0];
  return {
    r, props, kiriman, tombol, mulai, langkah, teksDi, tombolDi, cocok: () => cariNama(r.render(), 'CocokkanMurid').props, usang: () => usang,
  };
}

/** Penolakan HTTP seperti dari axios; `blob` untuk rute yang jawabannya berkas. */
const tolakan = (status, badan, { blob = false, headers = {} } = {}) => Object.assign(new Error(String(status)), {
  response: { status, data: blob ? new Blob([JSON.stringify(badan)]) : badan, headers },
});

describe('AlurBerkas', () => {
  it('pilihan murid memeriksa ulang, dan unduhan memakai pratinjau terakhir dengan nama berkas asli', async () => {
    const blob = new Blob(['isi']);
    const p = pasang((nama, ke) => (nama === 'isi'
      ? { data: blob }
      : { data: pratinjau(ke === 1 ? {} : { keadaan: 'DIKONFIRMASI' }) }));
    await p.mulai();
    assert.equal(p.tombol('Unduh berkas Sumatif').props.disabled, true, 'masih ada baris yang belum dipastikan');

    p.cocok().onPilih('k1', 881);
    assert.equal(p.tombol('Unduh berkas Sumatif').props.disabled, true, 'pratinjau usang');
    mock.timers.tick(1200);
    await giliran();
    assert.deepEqual(p.kiriman.map((k) => [k.nama, k.konfirmasi]), [
      ['pratinjau', '[]'], ['pratinjau', '[{"kunci":"k1","siswa_id":881}]'],
    ]);

    const unduh = p.tombol('Unduh berkas Sumatif');
    assert.equal(unduh.props.disabled, false);
    unduh.props.onClick();
    await giliran();
    assert.deepEqual(p.kiriman[2], {
      nama: 'isi', responseType: 'blob', konfirmasi: '[{"kunci":"k1","siswa_id":881}]', sidik: 'r1:abc', setuju: '[]',
      berkas: ['Sumatif VII E.xlsx'],
    });
    assert.deepEqual(globalThis.__unduh, [{ blob, nama: 'Sumatif VII E.xlsx' }]);
  });

  it('akun berganti saat berkas sedang diisi: tidak ada unduhan maupun pesan', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return { data: pratinjau({ keadaan: 'COCOK' }) };
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      return { data: new Blob(['isi']) };
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.deepEqual(globalThis.__unduh, []);
    assert.equal(cariSemua(p.r.render(), (e) => e.props.severity === 'error').length, 0);
  });

  it('galat berkas menyebut nama berkas yang ditunjuk `indeks`', async () => {
    const p = pasang(() => {
      throw Object.assign(new Error('422'), {
        response: { status: 422, data: { kode: 'TEMPLAT_SUDAH_TERISI', msg: 'Berkas ini sudah berisi nilai.', indeks: 1 }, headers: {} },
      });
    });
    cariNama(p.r.render(), 'PemilihBerkas').props.onTambah([XLSX, new File(['PK'], 'SAS VII E.xlsx')]);
    p.tombol('Periksa templat').props.onClick();
    await giliran();
    assert.ok(teksPohon(cariSemua(p.r.render(), (e) => e.props.severity === 'error')).includes('SAS VII E.xlsx: Berkas ini sudah berisi nilai.'));
  });

  it('PRATINJAU_USANG di dalam Blob terbaca: tidak mengunduh, membaca ulang, lalu memeriksa lagi', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return { data: pratinjau({ keadaan: 'COCOK' }) };
      throw Object.assign(new Error('409'), {
        response: { status: 409, data: new Blob([JSON.stringify({ kode: 'PRATINJAU_USANG', msg: 'Data sudah berubah.' })]), headers: {} },
      });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.deepEqual(globalThis.__unduh, []);
    assert.equal(p.usang(), 1);
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    assert.deepEqual(p.kiriman.map((k) => k.nama), ['pratinjau', 'isi', 'pratinjau']);
  });
});

describe('pesan tampil di langkah tempat guru berada', () => {
  const cocokSemua = () => ({ data: pratinjau({ keadaan: 'COCOK' }) });

  it('penolakan unduhan tampil di langkah 4', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return cocokSemua();
      throw tolakan(429, { kode: 'TERLALU_BANYAK_PERMINTAAN', msg: 'Terlalu sering. Tunggu satu menit.' }, { blob: true });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.ok(p.teksDi(4, 'error').includes('Terlalu sering. Tunggu satu menit.'));
    assert.equal(p.teksDi(2, 'error'), '');
    p.r.bongkar();
  });

  it('catatan PRATINJAU_USANG tampil di langkah 4, dan hilang pada tindakan guru berikutnya', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return cocokSemua();
      throw tolakan(409, { kode: 'PRATINJAU_USANG', msg: 'Data sudah berubah.' }, { blob: true });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.ok(p.teksDi(4, 'warning').includes('Data sudah berubah. Templat diperiksa ulang.'));
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    p.cocok().onPilih('k1', 881);
    assert.ok(!p.teksDi(4, 'warning').includes('Templat diperiksa ulang.'));
    p.r.bongkar();
  });

  it('jeda ulang 503 saat mengisi berkas tampil di langkah 4', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return cocokSemua();
      throw tolakan(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Sibuk' }, { blob: true, headers: { 'retry-after': '7' } });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.match(p.teksDi(4, 'info'), /7 detik/);
    p.r.bongkar();
  });

  it('pratinjau ulang otomatis gagal: galat dan "Periksa lagi" ada di langkah 3 dan 4, tidak lagi menyuruh menunggu', async () => {
    const p = pasang((nama, ke) => {
      if (ke === 2) throw tolakan(429, { kode: 'TERLALU_BANYAK_PERMINTAAN', msg: 'Terlalu sering.' });
      return { data: pratinjau(ke === 1 ? {} : { keadaan: 'DIKONFIRMASI' }) };
    });
    await p.mulai();
    p.cocok().onPilih('k1', 881);
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    for (const n of [3, 4]) {
      assert.ok(p.teksDi(n, 'error').includes('Terlalu sering.'), `langkah ${n}`);
      assert.ok(p.tombolDi(n, 'Periksa lagi'), `langkah ${n}`);
    }
    assert.equal(p.cocok().kabarDi, 'k1', 'menempel pada baris yang baru diubah');
    assert.ok(!p.teksDi(4, 'warning').includes('Tunggu pemeriksaan'));
    assert.ok(p.teksDi(4, 'warning').includes('Pemeriksaan terakhir gagal'));

    p.tombolDi(4, 'Periksa lagi').props.onClick();
    await giliran();
    assert.equal(p.kiriman.length, 3);
    assert.equal(p.teksDi(4, 'error'), '');
    assert.equal(p.tombol('Unduh berkas Sumatif').props.disabled, false);
    p.r.bongkar();
  });

  it('unduhan yang ditolak tidak menghentikan pratinjau ulang saat nilai berubah', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return cocokSemua();
      throw tolakan(429, { msg: 'Terlalu sering.' }, { blob: true });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    p.r.render({ ...p.props, dasar: ['baru'] });
    mock.timers.tick(1200);
    await giliran();
    assert.deepEqual(p.kiriman.map((k) => k.nama), ['pratinjau', 'isi', 'pratinjau']);
    p.r.bongkar();
  });

  it('JENIS_GANDA memakai kalimat server', async () => {
    const msg = 'Kedua berkas sama jenisnya. Unggah satu templat Sumatif dan satu templat SAS.';
    const p = pasang(() => { throw tolakan(422, { kode: 'JENIS_GANDA', msg, indeks: 1 }); });
    cariNama(p.r.render(), 'PemilihBerkas').props.onTambah([XLSX, new File(['PK'], 'Sumatif lain.xlsx')]);
    p.tombol('Periksa templat').props.onClick();
    await giliran();
    assert.equal(p.teksDi(2, 'error'), `Sumatif lain.xlsx: ${msg}`);
    p.r.bongkar();
  });
});

describe('murid yang baru dikenal pratinjau', () => {
  it('namanya dipakai di langkah 3 dan pada persetujuan di langkah 4', async () => {
    const p = pasang(() => ({
      data: {
        ...pratinjau({ keadaan: 'TIDAK_ADA', siswa_id: null, boleh_pilih_lain: true }),
        murid_belum_berpasangan: [{ siswa_id: 902, nama: 'Nur Baru', nisn: '33' }],
        masalah: [{ kode: 'TIDAK_DI_TEMPLAT', tingkat: 'perlu_setuju', pesan: '1 murid tidak ada di templat.', siswa_ids: [902] }],
        perlu_setuju: ['TIDAK_DI_TEMPLAT'],
      },
    }));
    await p.mulai();
    assert.equal(p.cocok().petaMurid.get(902)?.nama, 'Nur Baru');
    const centang = cariSemua(p.langkah(4), (e) => String(e.props.label ?? '').startsWith('Saya tahu'))[0];
    assert.match(centang.props.label, /\(Nur Baru\)/);
    p.r.bongkar();
  });
});

describe('kabar pemeriksaan pada daftar murid', () => {
  const pasangDaftar = (kabarDi, pilihan = {}) => {
    globalThis.__uji = {};
    const r = renderDangkal(m.cocok.default, {
      pratinjau: { ...pratinjau(), murid: [baris(), baris({ kunci: 'k2', baris: [8] })] },
      pilihan, petaMurid: new Map(), kabar: 'KABAR', kabarDi, onPilih: () => {}, onUbah: () => {},
    });
    const pohon = r.render();
    return {
      r, diKartu: cariSemua(pohon, (e) => e.props.baris && e.props.kabar).map((e) => e.props.baris.kunci), di: () => teksPohon(r.render()),
    };
  };

  it('menempel pada kartu baris yang diubah saja; bila kartunya tidak tampil, di atas daftar', () => {
    const pada = pasangDaftar('k2');
    assert.deepEqual(pada.diKartu, ['k2']);
    assert.ok(!pada.di().includes('KABAR'));
    const tanpa = pasangDaftar(null);
    assert.deepEqual(tanpa.diKartu, []);
    assert.ok(tanpa.di().includes('KABAR'));
  });
});

describe('nomor baris pada kartu murid', () => {
  const teksKartu = (nomor) => {
    globalThis.__uji = {};
    const induk = renderDangkal(m.cocok.default, {
      pratinjau: { ...pratinjau(), murid: [baris({ baris: nomor })] }, pilihan: {}, petaMurid: new Map(), onPilih: () => {}, onUbah: () => {},
    });
    const kartu = cariNama(induk.render(), 'BarisMurid');
    return teksPohon(renderDangkal(kartu.type, kartu.props).render());
  };

  it('nomor yang sama di kedua templat ditulis sekali; yang berbeda ditulis keduanya', () => {
    assert.ok(teksKartu([7, 7]).includes('Baris 7: DIMAS P'));
    assert.ok(!teksKartu([7, 7]).includes('7 dan 7'));
    assert.ok(teksKartu([7, 9]).includes('Baris 7 dan 9: DIMAS P'));
  });
});

describe('halaman ditinggalkan saat server sibuk', () => {
  const sibuk = () => tolakan(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Sibuk' }, { headers: { 'retry-after': '7' } });
  const lewatiJeda = async () => {
    mock.timers.tick(30_000);
    await giliran();
  };

  it('pemeriksaan templat tidak dikirim ulang', async () => {
    const p = pasang(() => { throw sibuk(); });
    await p.mulai();
    p.r.bongkar();
    await lewatiJeda();
    assert.equal(p.kiriman.length, 1);
  });

  it('perbandingan tidak dikirim ulang', async () => {
    let kiriman = 0;
    globalThis.__server = async () => { kiriman += 1; throw sibuk(); };
    const r = renderDangkal(m.banding.default, { kelasId: '12', konfirmasi: [], petaMurid: new Map() });
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    cariSemua(r.render(), (e) => e.props.onClick && e.props.children === 'Bandingkan')[0].props.onClick();
    await giliran();
    r.bongkar();
    await lewatiJeda();
    assert.equal(kiriman, 1);
  });
});

describe('baris dengan NISN sama tetapi nama beda ejaan', () => {
  it('tidak dianggap cocok: tidak ada yang terpilih, guru yang memastikan', () => {
    const dipilih = [];
    globalThis.__uji = {};
    const aisyah = baris({
      nama_rdm: 'AISYAH PUTRI', nisn_rdm: '9', nama: 'Aisyah Putra', nisn: '9', alasan: 'NAMA_BERBEDA',
    });
    const induk = renderDangkal(m.cocok.default, {
      pratinjau: { ...pratinjau(), murid: [aisyah] }, pilihan: {}, petaMurid: new Map(),
      onPilih: (...a) => dipilih.push(a), onUbah: () => {},
    });
    const baris1 = cariNama(induk.render(), 'BarisMurid');
    const r = renderDangkal(baris1.type, baris1.props);
    const pohon = r.render();
    assert.ok(cariSemua(pohon, (e) => e.props.label === 'Perlu dipastikan').length === 1);
    assert.ok(teksPohon(pohon).includes('NISN sama, tetapi namanya berbeda.'));
    assert.deepEqual(dipilih, []);
    cariSemua(pohon, (e) => e.props.onClick && teksPohon(e).includes('Setuju'))[0].props.onClick();
    assert.deepEqual(dipilih, [['k1', 881]]);
  });
});

describe('Bandingkan', () => {
  it('masalah tetap tampil walau sesuai', async () => {
    const mapel = { kode: 'MAPEL_BERBEDA', tingkat: 'perlu_setuju', pesan: 'Nama mapel berbeda ejaan' };
    globalThis.__server = async () => ({ data: { berkas: [{ jenis: 'SUMATIF' }], sama: 32, sesuai: true, masalah: [mapel] } });
    const r = renderDangkal(m.banding.default, { kelasId: '12', konfirmasi: [], petaMurid: new Map() });
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    cariSemua(r.render(), (e) => e.props.onClick && e.props.children === 'Bandingkan')[0].props.onClick();
    await giliran();
    const hasil = cariNama(r.render(), 'HasilBanding');
    const pohon = renderDangkal(hasil.type, hasil.props).render();
    assert.ok(teksPohon(pohon).includes('Nilai Sumatif sama: 32 murid tanpa perbedaan. SAS belum dibandingkan.'));
    assert.deepEqual(cariNama(pohon, 'DaftarMasalah').props.masalah, [mapel]);
  });
});

describe('nilai dari aplikasi belum dipastikan', () => {
  it('unduhan mati dengan alasannya', async () => {
    const p = pasang(() => ({ data: pratinjau({ keadaan: 'COCOK' }) }));
    await p.mulai();
    assert.equal(p.tombol('Unduh berkas Sumatif').props.disabled, false);
    p.r.render({ ...p.props, tahan: 'Nilai belum terbaru.' });
    assert.equal(p.tombol('Unduh berkas Sumatif').props.disabled, true);
    assert.ok(p.teksDi(4, 'warning').includes('Nilai belum terbaru.'));
    p.r.bongkar();
  });

  it('selagi diperbarui tidak ada pratinjau, lalu diperiksa sesudah selesai', async () => {
    const p = pasang(() => ({ data: pratinjau({ keadaan: 'COCOK' }) }));
    await p.mulai();
    p.r.render({ ...p.props, menyegarkan: true, dasar: ['baru'] });
    mock.timers.tick(5000);
    await giliran();
    assert.equal(p.kiriman.length, 1);
    assert.equal(p.tombol('Periksa lagi').props.disabled, true);
    p.r.render({ ...p.props, menyegarkan: false, dasar: ['baru'] });
    mock.timers.tick(1200);
    await giliran();
    assert.equal(p.kiriman.length, 2);
    p.r.bongkar();
  });
});

describe('server menolak akses saat memakai berkas', () => {
  it('pratinjau lama berisi data murid dibuang dan keadaan rapor dibaca ulang', async () => {
    const p = pasang((nama) => {
      if (nama !== 'isi') return { data: pratinjau({ keadaan: 'COCOK' }) };
      throw tolakan(409, { kode: 'KELAS_LEPAS', msg: 'Kelas ini terputus.' }, { blob: true });
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.equal(cariNama(p.r.render(), 'CocokkanMurid'), null);
    assert.equal(p.tombol('Unduh berkas Sumatif'), undefined);
    assert.equal(p.usang(), 1);
    p.r.bongkar();
  });

  it('perbandingan yang ditolak 403 meminta keadaan rapor dibaca ulang', async () => {
    let ditolak = 0;
    globalThis.__server = async () => { throw tolakan(403, { msg: 'Akses ditolak' }); };
    const r = renderDangkal(m.banding.default, { kelasId: '12', konfirmasi: [], petaMurid: new Map(), onDitolak: () => { ditolak += 1; } });
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    cariSemua(r.render(), (e) => e.props.onClick && e.props.children === 'Bandingkan')[0].props.onClick();
    await giliran();
    assert.equal(ditolak, 1);
    r.bongkar();
  });
});

describe('hasil Bandingkan mengikuti pilihan dan data yang dipakai', () => {
  const LAPORAN = { berkas: [{ jenis: 'SUMATIF' }], sama: 32, sesuai: true };
  const DASAR = ['rapor'];
  const PILIH = [{ kunci: 'k1', siswa_id: 881 }];

  const pasangBanding = async (balas) => {
    globalThis.__server = balas;
    const props = {
      kelasId: '12', konfirmasi: [], dasar: DASAR, petaMurid: new Map(), onDitolak: () => {},
    };
    const r = renderDangkal(m.banding.default, props);
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    cariSemua(r.render(), (e) => e.props.onClick && e.props.children === 'Bandingkan')[0].props.onClick();
    await giliran();
    const lihat = (ubah = {}) => {
      const pohon = r.render({ ...props, ...ubah });
      return {
        ada: Boolean(cariNama(pohon, 'HasilBanding')),
        usang: teksPohon(cariSemua(pohon, (e) => e.props.severity === 'warning')).includes('tidak berlaku'),
      };
    };
    return { r, props, lihat };
  };

  it('pasangan murid atau nilai yang berubah menggugurkan laporan "sama"', async () => {
    const p = await pasangBanding(async () => ({ data: LAPORAN }));
    assert.deepEqual(p.lihat(), { ada: true, usang: false });
    assert.deepEqual(p.lihat({ konfirmasi: PILIH }), { ada: false, usang: true });
    assert.deepEqual(p.lihat({ dasar: ['nilai baru'] }), { ada: false, usang: true });
    assert.deepEqual(p.lihat(), { ada: true, usang: false }, 'kembali ke keadaan yang dibandingkan');
    p.r.bongkar();
  });

  it('bacaan ulang menggugurkan laporan walau isinya sama', async () => {
    const p = await pasangBanding(async () => ({ data: LAPORAN }));
    assert.deepEqual(p.lihat({ bacaan: '2:2:2' }), { ada: false, usang: true });
    p.r.bongkar();
  });

  it('jawaban yang tiba sesudah pilihan berubah tidak tampil sebagai hasil sekarang', async () => {
    let selesai;
    const p = await pasangBanding(() => new Promise((s) => { selesai = s; }));
    p.r.render({ ...p.props, konfirmasi: PILIH });
    selesai({ data: LAPORAN });
    await giliran();
    assert.deepEqual(p.lihat({ konfirmasi: PILIH }), { ada: false, usang: true });
    p.r.bongkar();
  });

  it('langkah 5 menerima versi data yang sama dengan pratinjau', async () => {
    const p = pasang(() => ({ data: pratinjau() }));
    assert.equal(cariNama(p.r.render(), 'Bandingkan').props.dasar, p.props.dasar);
    assert.equal(cariNama(p.r.render({ ...p.props, bacaan: '1:1:1' }), 'Bandingkan').props.bacaan, '1:1:1');
    p.r.bongkar();
  });
});

describe('pesan lama tidak tertinggal', () => {
  const cocokSemua = () => ({ data: pratinjau({ keadaan: 'COCOK' }) });
  const periksaUlangOtomatis = async (p, dasar) => {
    p.r.render({ ...p.props, dasar });
    mock.timers.tick(1200);
    await giliran();
  };
  const tolakUnduh = () => tolakan(409, { kode: 'PRATINJAU_USANG', msg: 'Data sudah berubah.' }, { blob: true });

  it('catatan unduhan batal hilang bila pemeriksaan ulangnya gagal', async () => {
    const p = pasang((nama, ke) => {
      if (nama === 'isi') throw tolakUnduh();
      if (ke > 1) throw tolakan(429, { msg: 'Terlalu sering.' });
      return cocokSemua();
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    assert.ok(p.teksDi(4, 'error').includes('Terlalu sering.'));
    assert.ok(!p.teksDi(4, 'warning').includes('Templat diperiksa ulang.'));
    p.r.bongkar();
  });

  it('catatan bertahan pada pemeriksaan ulangnya, lalu hilang sesudah perubahan data berikutnya', async () => {
    const p = pasang((nama) => {
      if (nama === 'isi') throw tolakUnduh();
      return cocokSemua();
    });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    assert.ok(p.teksDi(4, 'warning').includes('Templat diperiksa ulang.'));
    await periksaUlangOtomatis(p, ['nilai SAS baru']);
    assert.ok(!p.teksDi(4, 'warning').includes('Templat diperiksa ulang.'));
    p.r.bongkar();
  });

  it('sesudah perubahan baris diperiksa, kegagalan berikutnya tidak menempel pada baris itu', async () => {
    const p = pasang((nama, ke) => {
      if (ke === 3) throw tolakan(429, { msg: 'Terlalu sering.' });
      return { data: pratinjau(ke === 1 ? {} : { keadaan: 'DIKONFIRMASI' }) };
    });
    await p.mulai();
    p.cocok().onPilih('k1', 881);
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    await periksaUlangOtomatis(p, ['nilai SAS baru']);
    assert.equal(p.cocok().kabarDi, null);
    p.r.bongkar();
  });
});

describe('templat yang kuncinya dibuka', () => {
  const msg = 'Kunci templat ini sudah dibuka, jadi urutan murid tidak bisa dijamin. Unduh templat baru dari RDM, lalu unggah tanpa mengubahnya.';
  const badan = (indeks) => ({ kode: 'TEMPLAT_KUNCI_DIBUKA', msg, ...(indeks === undefined ? {} : { indeks }) });
  const SAS = new File(['PK'], 'SAS VII E.xlsx');

  it('pratinjau menampilkan pesan server utuh, dengan nama berkas bila `indeks` ada', async () => {
    for (const [indeks, teks] of [[1, `SAS VII E.xlsx: ${msg}`], [undefined, msg]]) {
      const p = pasang(() => { throw tolakan(422, badan(indeks)); });
      cariNama(p.r.render(), 'PemilihBerkas').props.onTambah([XLSX, SAS]);
      p.tombol('Periksa templat').props.onClick();
      await giliran();
      assert.equal(p.teksDi(2, 'error'), teks);
      p.r.bongkar();
    }
  });

  it('unduhan (galat Blob) menampilkan pesan server utuh dengan nama berkas yang dikirim', async () => {
    const p = pasang((nama) => {
      if (nama === 'isi') throw tolakan(422, badan(0), { blob: true });
      const data = pratinjau({ keadaan: 'COCOK' });
      return { data: { ...data, berkas: [...data.berkas, { ...data.berkas[0], indeks: 1, jenis: 'SAS' }] } };
    });
    cariNama(p.r.render(), 'PemilihBerkas').props.onTambah([XLSX, SAS]);
    p.tombol('Periksa templat').props.onClick();
    await giliran();
    p.tombol('Unduh berkas SAS').props.onClick();
    await giliran();
    // Hanya berkas yang diisi yang dikirim, jadi `indeks` 0 menunjuk berkas itu.
    assert.equal(p.teksDi(4, 'error'), `SAS VII E.xlsx: ${msg}`);
    assert.deepEqual(globalThis.__unduh, []);
    p.r.bongkar();
  });

  it('Bandingkan menampilkan pesan server utuh dengan nama berkas', async () => {
    globalThis.__server = async () => { throw tolakan(422, badan(0)); };
    const r = renderDangkal(m.banding.default, { kelasId: '12', konfirmasi: [], petaMurid: new Map() });
    cariNama(r.render(), 'PemilihBerkas').props.onTambah([XLSX]);
    cariSemua(r.render(), (e) => e.props.onClick && e.props.children === 'Bandingkan')[0].props.onClick();
    await giliran();
    assert.equal(teksPohon(cariSemua(r.render(), (e) => e.props.severity === 'error')), `Sumatif VII E.xlsx: ${msg}`);
    r.bongkar();
  });

  it('larangan mengubah templat tampil di panel unggah, dan sesudah unduh disarankan Bandingkan', async () => {
    const p = pasang((nama) => (nama === 'isi' ? { data: new Blob(['isi']) } : { data: pratinjau({ keadaan: 'COCOK' }) }));
    assert.ok(teksPohon(p.langkah(2)).includes('Jangan membuka kunci, mengurutkan, atau memindah baris templat.'));
    await p.mulai();
    const saran = 'periksa hasilnya lewat langkah 5, Bandingkan.';
    assert.ok(!teksPohon(p.langkah(4)).includes(saran));
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    assert.ok(teksPohon(p.langkah(4)).includes(saran));
    p.r.bongkar();
  });
});

describe('pengisian berkas tidak berjalan bersamaan dengan penyegaran', () => {
  const cocok = () => ({ data: pratinjau({ keadaan: 'COCOK' }) });
  const teksBatal = 'selagi berkas diisi';
  const mulaiUnduh = async (balasIsi) => {
    const p = pasang((nama) => (nama === 'isi' ? balasIsi() : cocok()));
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    await giliran();
    p.r.render();
    return p;
  };
  const isiKe = (p) => p.kiriman.filter((k) => k.nama === 'isi').length;

  it('induk diberi tahu selama mengisi', async () => {
    let selesai;
    const laporan = [];
    const p = pasang((nama) => (nama === 'isi' ? new Promise((s) => { selesai = s; }) : cocok()));
    p.r.render({ ...p.props, onMengisi: (v) => laporan.push(v) });
    await p.mulai();
    p.tombol('Unduh berkas Sumatif').props.onClick();
    p.r.render();
    assert.equal(laporan.at(-1), true);
    await giliran();
    selesai({ data: new Blob(['isi']) });
    await giliran();
    p.r.render();
    assert.equal(laporan.at(-1), false);
    p.r.bongkar();
  });

  it('penyegaran dimulai saat menunggu dikirim ulang (503): tidak dikirim ulang dan tidak diunduh', async () => {
    const p = await mulaiUnduh(() => { throw tolakan(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Sibuk' }, { blob: true, headers: { 'retry-after': '7' } }); });
    p.r.render({ ...p.props, menyegarkan: true, tahan: 'Tunggu.' });
    mock.timers.tick(30_000);
    await giliran();
    assert.equal(isiKe(p), 1);
    assert.deepEqual(globalThis.__unduh, []);
    assert.ok(p.teksDi(4, 'warning').includes(teksBatal));
    p.r.bongkar();
  });

  it('Blob yang tiba sesudah data berubah dibuang, lalu templat diperiksa ulang', async () => {
    let selesai;
    const p = await mulaiUnduh(() => new Promise((s) => { selesai = s; }));
    p.r.render({ ...p.props, dasar: ['sesudah penyegaran'] });
    selesai({ data: new Blob(['70']) });
    await giliran();
    assert.deepEqual(globalThis.__unduh, []);
    assert.ok(p.teksDi(4, 'warning').includes(teksBatal));
    p.r.render();
    mock.timers.tick(1200);
    await giliran();
    assert.equal(p.kiriman.at(-1).nama, 'pratinjau');
    p.r.bongkar();
  });
});
