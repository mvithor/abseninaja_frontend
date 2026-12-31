// Halaman Piket: keadaan menurut status server, baris sesi, dialog, dan tulisan (badan permintaan, muat ulang, galat).
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-sekolah/PiketPage.jsx',
    dasbor: 'src/apps/guru-sekolah/piket/DasborPiket.jsx',
    dialog: 'src/apps/guru-sekolah/piket/DialogPiket.jsx',
    tindakan: 'src/apps/guru-sekolah/piket/useTindakanPiket.js',
    status: 'src/apps/guru-sekolah/piket/useStatusPiket.js',
    jeda: 'src/apps/guru-sekolah/piket/jedaPiket.js',
    agenda: 'src/apps/agenda-akademik/aturanAgenda.js',
    aturan: 'src/apps/guru-sekolah/piket/aturanPiket.js',
    api: 'src/apps/guru-sekolah/piket/apiPiket.js',
  }, { tiruan: {
    'utils/axiosInstance(\\.js)?$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });',
    'dasbor/umum/layar(\\.js)?$': 'export const useSekarang = (berdetak) => { globalThis.__uji.detak?.push(berdetak); return new Date(); };',
  } });
});

const ZONA = 'Asia/Jakarta';
const hariIni = () => m.agenda.hariIniDiZona(ZONA);
const state = { user: { userId: 7, timezone_sekolah: ZONA } };
const guru = (pegawai_id, nama) => ({ pegawai_id, nama });
const sesi = (lain = {}) => ({
  kelompok_kunci: 'k1', jadwal_ids: ['j1', 'j2'], kelas: 'X Contoh', mata_pelajaran: 'Matematika', jam_mulai: '07:10:00',
  jam_selesai: '08:40:00', guru_asal: guru(1, 'Guru Satu'), kebutuhan: 'BELUM_ISI', terisi: false, penggantian: null, ...lain,
});
const penggantian = { kelompok_id: 'g1', status: 'DIKONFIRMASI', pengganti: guru(2, 'Guru Dua'), fase: 'MENUNGGU_JAM', peran_pemilih: 'PIKET', dipilih_oleh: 'Guru Tiga' };
const isiDasbor = (lain = {}) => ({
  tanggal: '2026-12-16', piket: { rekan: [guru(3, 'Guru Tiga')] },
  guru_berhalangan: [{ pegawai_id: 1, nama: 'Guru Satu', sebab: 'IZIN', jenis_izin: 'Sakit', jumlah_sesi: 2 }],
  sesi: [sesi()], penggantian: [], ringkasan: { butuh_pengganti: 1, sudah_ditugaskan: 0, belum_ditangani: 1, terisi: 0 },
  meta: { alasan_kosong: null }, ...lain,
});
const baris = (lain) => ({
  kunci: 'k1', jadwalIds: ['j1', 'j2'], kelas: 'X Contoh', mapel: 'Matematika', jamMulai: '07:10:00', jamSelesai: '08:40:00',
  guruAsal: 'Guru Satu', kebutuhan: 'BELUM_ISI', terisi: false, penggantian: null, ...lain,
});

const halaman = (status, dasbor = {}) => {
  const diminta = [];
  globalThis.__uji = {
    state,
    useQuery: (o) => {
      diminta.push(o);
      const jawab = o.queryKey[2] === 'status' ? status : dasbor;
      return { isPending: false, isError: false, isFetching: false, refetch: async () => {}, ...jawab };
    },
  };
  let pohon;
  renderDangkal(() => { pohon = m.halaman.default(); return null; });
  return { pohon, diminta };
};
const kosong = (pohon) => { const k = cariNama(pohon, 'Kosong'); return k && k.props.judul; };

describe('halaman Piket', () => {
  it('bukan piket: keadaan sesuai alasan_tutup dan dasbor tidak diminta', () => {
    for (const [alasan, judul] of [['BUKAN_JADWAL', 'Bukan jadwal piket hari ini'], ['LIBUR', 'Hari ini libur'], ['BERIZIN', 'Tercatat berizin hari ini']]) {
      const { pohon, diminta } = halaman({ data: { sedang_piket: false, alasan_tutup: alasan, rekan: [] } });
      assert.equal(kosong(pohon), judul);
      assert.equal(diminta.find((o) => o.queryKey[2] === 'dasbor').enabled, false);
      assert.equal(cariNama(pohon, 'DasborPiket'), null);
    }
  });

  it('status gagal dimuat: galat dengan coba lagi, bukan halaman kosong', () => {
    const { pohon } = halaman({ isError: true, error: { response: { status: 500 } } });
    assert.ok(cariNama(pohon, 'GalatMuat'));
  });

  it('sedang piket: rekan di kepala, dasbor diteruskan, tanpa polling', () => {
    const { pohon, diminta } = halaman({ data: { sedang_piket: true, rekan: [] } }, { data: isiDasbor() });
    assert.match(teksPohon(pohon), /Rekan piket: Guru Tiga/);
    assert.equal(cariNama(pohon, 'DasborPiket').props.terkunci, false);
    for (const o of diminta) assert.equal(o.refetchInterval, undefined);
  });

  it('pembaruan yang gagal mengunci tindakan', () => {
    const { pohon } = halaman({ data: { sedang_piket: true } }, { data: isiDasbor(), isError: true, error: new Error('putus') });
    assert.equal(cariNama(pohon, 'DasborPiket').props.terkunci, true);
  });
});

describe('dasbor piket', () => {
  const gambar = (isi) => {
    globalThis.__uji = { state };
    let pohon;
    const aksi = [];
    renderDangkal(() => { pohon = m.dasbor.default({ dasbor: isi, terkunci: false, onAksi: (...a) => aksi.push(a) }); return null; });
    return { pohon, aksi, baris: cariSemua(pohon, (_e, n) => n === 'BarisSesi').map((el) => el.props.b) };
  };
  const barisTampil = (b) => {
    globalThis.__uji = { state };
    let pohon;
    renderDangkal(() => { pohon = m.dasbor.BarisSesi({ b, terkunci: false, onAksi: () => {} }); return null; });
    return { teks: teksPohon(pohon), tombol: cariSemua(pohon, (e) => e.type === 'button').map(teksPohon) };
  };

  it('ringkasan, guru berhalangan, dan sesi tampil', () => {
    const { pohon, baris: daftar } = gambar(isiDasbor());
    assert.match(teksPohon(pohon), /Butuh pengganti1.*Sudah ditugaskan0.*Belum ditangani1.*Sudah diisi0/);
    assert.equal(daftar.length, 1);
    const teks = teksPohon(cariSemua(pohon, (e) => e.type === 'ul' && e.props.className === 'gr-tl'));
    assert.match(teks, /Guru Satu2 sesi/);
    assert.equal(cariNama(pohon, 'KartuGuru') && cariSemua(pohon, (_e, n) => n === 'KartuGuru').at(-1).props.judul, 'Guru izin atau sakit');
  });

  it('kartu guru izin: teks kosong, dan jenis "Izin" bila server tidak menyebutnya', () => {
    assert.match(teksPohon(gambar(isiDasbor({ guru_berhalangan: [] })).pohon), /Tidak ada guru izin atau sakit yang tercatat hari ini\./);
    const jenis = (jenis_izin) => cariSemua(
      gambar(isiDasbor({ guru_berhalangan: [{ pegawai_id: 1, nama: 'Guru Satu', sebab: 'IZIN', jenis_izin, jumlah_sesi: 2 }] })).pohon,
      (_e, n) => n === 'TagGuru',
    ).map((e) => e.props.teks);
    assert.deepEqual(jenis('Sakit'), ['Sakit']);
    assert.deepEqual(jenis(undefined), ['Izin']);
  });

  it('tag baris: izin guru asal dan "Belum diisi" tampil sendiri-sendiri', () => {
    const tag = (lain) => {
      globalThis.__uji = { state };
      let pohon;
      renderDangkal(() => { pohon = m.dasbor.BarisSesi({ b: baris(lain), terkunci: false, onAksi: () => {} }); return null; });
      return cariSemua(pohon, (_e, n) => n === 'TagGuru').map((e) => e.props.teks);
    };
    assert.deepEqual(tag({ kebutuhan: 'IZIN', izin: 'Sakit' }), ['Sakit']);
    assert.deepEqual(tag({ izin: 'Tanpa izin (mendadak)' }), ['Tanpa izin (mendadak)', 'Belum diisi']);
  });

  it('keadaan kosong menurut meta.alasan_kosong', () => {
    const { pohon } = gambar(isiDasbor({ sesi: [], guru_berhalangan: [], meta: { alasan_kosong: 'TANPA_SESI' } }));
    assert.match(teksPohon(pohon), /Tidak ada sesi pelajaran/);
    assert.equal(cariNama(pohon, 'BarisSesi'), null);
  });

  it('tombol mengikuti keadaan sesi', () => {
    assert.deepEqual(barisTampil(baris()).tombol, ['Pilih pengganti']);
    const ada = barisTampil(baris({ penggantian }));
    assert.deepEqual(ada.tombol, ['Ganti', 'Batalkan']);
    assert.match(ada.teks, /Pengganti: Guru Dua.*Dipilih oleh Guru Tiga \(guru piket\)/);
    assert.deepEqual(barisTampil(baris({ terisi: true, kebutuhan: null })).tombol, []);
    const sebagian = barisTampil(baris({ terisi: true }));
    assert.deepEqual(sebagian.tombol, ['Pilih pengganti']);
    assert.match(barisTampil(baris({ penggantian: { ...penggantian, izin_tidak_berlaku: true } })).teks, /Izin guru asal sudah tidak berlaku/);
  });
});

const KANDIDAT = [{ pegawai_id: 2, nama: 'Guru Dua', sama_mapel: true, jam_hari_ini: 4, beban_penggantian: 1 }, { pegawai_id: 4, nama: 'Guru Empat', sama_mapel: false, jam_hari_ini: 0, beban_penggantian: 0 }];
const galat = (status, data = {}, headers = {}) => Object.assign(new Error('x'), { response: { status, data, headers } });
// Komponen dilepas sesudah tiap uji supaya pewaktu hitung mundur tidak menahan proses.
const terpasang = [];
afterEach(() => { terpasang.splice(0).forEach((layar) => layar.bongkar()); });
let kirim;
let jawab;
beforeEach(() => {
  m.jeda.lupakanJeda();
  kirim = [];
  jawab = {};
  const layani = (metode) => async (url, ...sisa) => {
    kirim.push([metode, url.replace('/api/v1/guru/piket/', ''), metode === 'delete' ? sisa[0].data : sisa[0]]);
    const g = jawab[metode];
    if (g instanceof Error) throw g;
    return { data: { data: g ?? {} } };
  };
  globalThis.__klien = { post: layani('post'), put: layani('put'), delete: layani('delete'), get: layani('get') };
});

const dialog = (komponen, props, { hariKlien, kandidatGalat = null, guruAsal = null } = {}) => {
  const catat = { muat: 0, tutup: 0, kandidat: 0 };
  globalThis.__uji = {
    state,
    useQuery: () => ({
      data: kandidatGalat ? undefined : { daftar: KANDIDAT, guruAsal }, error: kandidatGalat, isPending: false, isError: Boolean(kandidatGalat), isSuccess: !kandidatGalat,
      refetch: () => { catat.kandidat += 1; },
    }),
  };
  let pohon;
  let tindakan;
  const layar = renderDangkal(() => {
    tindakan = m.tindakan.default({ zona: ZONA, hariKlien: hariKlien ?? hariIni(), muatUlang: async () => { catat.muat += 1; } });
    pohon = komponen({ ...props, tindakan, onTutup: () => { catat.tutup += 1; } });
    return null;
  });
  terpasang.push(layar);
  const gambar = () => layar.render();
  const radio = () => cariSemua(pohon, (e) => e.type === 'input' && e.props.type === 'radio');
  const tombol = (teks) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === teks)[0];
  const pilih = (n) => { radio()[n].props.onChange(); gambar(); };
  const tulis = (teks) => { cariSemua(pohon, (e) => e.type === 'textarea')[0].props.onChange({ target: { value: teks } }); gambar(); };
  const tekan = async (teks) => { await tombol(teks).props.onClick(); gambar(); };
  const alert = () => cariSemua(pohon, (e) => e.props.role === 'alert').map(teksPohon).join(' ');
  return { catat, pilih, tulis, tekan, tombol, radio, alert, tindakan: () => tindakan, pohon: () => pohon };
};

describe('tunjuk, ganti, batalkan', () => {
  const tunjuk = (b = baris(), opsi) => dialog(m.dialog.DialogPilih, { jenis: 'tunjuk', baris: b, userId: 7 }, opsi);

  it('tanpa pilihan atau alasan yang cukup tidak ada yang dikirim', async () => {
    const d = tunjuk();
    await d.tekan('Tugaskan');
    assert.match(d.alert(), /Pilih guru pengganti/);
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.match(d.alert(), /Alasan wajib diisi/);
    assert.deepEqual(kirim, []);
  });

  it('mengirim alasan, tanpa tanggal dan jenis alasan; jam yang dilewati diberitahukan', async () => {
    jawab.post = { kelompok_id: 'g1', dilewati_terisi: ['j1'] };
    const d = tunjuk();
    d.pilih(0);
    d.tulis('Rapat dinas');
    await d.tekan('Tugaskan');
    assert.deepEqual(kirim, [['post', 'penggantian', {
      jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan: 'Rapat dinas',
    }]]);
    assert.deepEqual(d.catat, { muat: 1, tutup: 1, kandidat: 0 });
    assert.match(d.tindakan().hasil.pesan, /Guru Dua ditugaskan/);
    assert.match(d.tindakan().hasil.catatan, /Jam ke 1 .*sudah diisi/);
  });

  it('guru_asal dari kandidat mengalahkan kebutuhan baris', async () => {
    const wajib = tunjuk(baris({ kebutuhan: 'IZIN' }), { guruAsal: { pegawai_id: 1, berizin: false, jenis_izin: null } });
    wajib.pilih(0);
    await wajib.tekan('Tugaskan');
    assert.match(wajib.alert(), /Alasan wajib diisi/);
    assert.match(teksPohon(wajib.pohon()), /Alasan \(wajib, 5 sampai 300 karakter\)/);
    assert.deepEqual(kirim, []);
    const bebas = tunjuk(baris(), { guruAsal: { pegawai_id: 1, berizin: true, jenis_izin: 'Sakit' } });
    assert.match(teksPohon(bebas.pohon()), /Alasan \(boleh kosong, guru sakit\)/);
    bebas.pilih(1);
    await bebas.tekan('Tugaskan');
    assert.deepEqual(kirim.map((k) => k[2]), [{ jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 4 }]);
  });

  it('kandidat: data tetap larik, guru_asal dibaca dari sebelahnya; server lama tanpa guru_asal', async () => {
    const klien = (badan) => ({ get: async () => ({ data: badan }) });
    const guruAsal = { pegawai_id: 1, berizin: true, jenis_izin: 'Izin' };
    assert.deepEqual(await m.api.ambilKandidat(klien({ data: KANDIDAT, guru_asal: guruAsal }), ['j1']), { daftar: KANDIDAT, guruAsal });
    assert.deepEqual(await m.api.ambilKandidat(klien({ data: KANDIDAT }), ['j1']), { daftar: KANDIDAT, guruAsal: null });
    assert.deepEqual(await m.api.ambilKandidat(klien({}), ['j1']), { daftar: [], guruAsal: null });
  });

  it('IZIN boleh tanpa alasan', async () => {
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(1);
    await d.tekan('Tugaskan');
    assert.deepEqual(kirim[0][2], { jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 4 });
  });

  it('IZIN dengan alasan terlalu pendek tidak dikirim', async () => {
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    d.tulis('abc');
    await d.tekan('Tugaskan');
    assert.match(d.alert(), /paling sedikit 5 karakter, atau dikosongkan/);
    assert.deepEqual(kirim, []);
  });

  it('pengganti bentrok: dialog tetap, pesan server, kandidat dibaca ulang', async () => {
    jawab.post = galat(409, { kode: 'PENGGANTI_BENTROK', message: 'Guru pengganti berhalangan atau memiliki jadwal yang bertumpang pada jam ini' });
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.match(d.alert(), /bertumpang pada jam ini/);
    assert.deepEqual(d.catat, { muat: 0, tutup: 0, kandidat: 1 });
  });

  it('ALASAN_WAJIB: dialog tetap dan kandidat (beserta guru_asal) dibaca ulang', async () => {
    jawab.post = galat(400, { kode: 'ALASAN_WAJIB', message: 'Alasan wajib diisi' });
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.match(d.alert(), /Alasan wajib diisi/);
    assert.deepEqual(d.catat, { muat: 0, tutup: 0, kandidat: 1 });
  });

  it('daftar usang (sudah ada pengganti): dialog ditutup, pesan di halaman, daftar dimuat ulang', async () => {
    jawab.post = galat(409, { kode: 'SUDAH_ADA_PENGGANTI', message: 'Sesi ini sudah memiliki guru pengganti' });
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.deepEqual(d.catat, { muat: 1, tutup: 1, kandidat: 0 });
    assert.deepEqual([d.tindakan().hasil.tempat, d.tindakan().hasil.pesan], ['halaman', 'Sesi ini sudah memiliki guru pengganti']);
  });

  it('jaringan putus atau 5xx: hasil tidak pasti, tidak dikirim ulang, daftar dimuat ulang', async () => {
    for (const g of [new Error('putus'), galat(500, { msg: 'Internal Server Error' })]) {
      kirim.length = 0;
      terpasang.splice(0).forEach((layar) => layar.bongkar());
      jawab.post = g;
      const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
      d.pilih(0);
      await d.tekan('Tugaskan');
      assert.equal(kirim.length, 1);
      assert.match(d.tindakan().hasil.pesan, /Belum dapat dipastikan/);
      assert.deepEqual(d.catat, { muat: 1, tutup: 1, kandidat: 0 });
    }
  });

  it('429: dialog tetap dengan jeda', async () => {
    jawab.post = galat(429, { msg: 'Terlalu banyak permintaan' }, { 'retry-after': '20' });
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.equal(d.tindakan().sisa, 20);
    assert.equal(d.tombol('Coba lagi dalam 20 detik').props.disabled, true);
    assert.equal(d.catat.tutup, 0);
  });

  it('dua ketukan cepat hanya satu kiriman', async () => {
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }));
    d.pilih(0);
    await Promise.all([d.tekan('Tugaskan'), d.tekan('Tugaskan')]);
    assert.equal(kirim.length, 1);
  });

  it('hari sudah berganti: tidak ada yang dikirim', async () => {
    const d = tunjuk(baris({ kebutuhan: 'IZIN' }), { hariKlien: '2020-01-01' });
    d.pilih(0);
    await d.tekan('Tugaskan');
    assert.deepEqual(kirim, []);
    assert.match(d.tindakan().hasil.pesan, /Tanggal sudah berganti/);
    assert.equal(d.catat.muat, 1);
  });

  it('ganti: PUT kelompok dengan pengganti baru saja; pengganti sekarang tidak bisa dipilih', async () => {
    const d = dialog(m.dialog.DialogPilih, { jenis: 'ganti', baris: baris({ penggantian }), userId: 7 });
    assert.equal(d.radio()[0].props.disabled, true);
    assert.equal(cariSemua(d.pohon(), (e) => e.type === 'textarea').length, 0);
    d.pilih(1);
    await d.tekan('Ganti pengganti');
    assert.deepEqual(kirim, [['put', 'penggantian/g1', { pengganti_pegawai_id: 4 }]]);
  });

  it('batalkan: DELETE dengan alasan opsional', async () => {
    let d = dialog(m.dialog.DialogBatal, { baris: baris({ penggantian }) });
    await d.tekan('Batalkan penggantian');
    d = dialog(m.dialog.DialogBatal, { baris: baris({ penggantian }) });
    d.tulis(' Guru asal hadir ');
    await d.tekan('Batalkan penggantian');
    assert.deepEqual(kirim, [['delete', 'penggantian/g1', {}], ['delete', 'penggantian/g1', { alasan: 'Guru asal hadir' }]]);
  });
});

describe('status piket', () => {
  it('satu GET tanpa polling dan tanpa ulang otomatis', async () => {
    let opsi;
    globalThis.__uji = { state, useQuery: (o) => { opsi = o; return {}; } };
    renderDangkal(() => { m.status.default(); return null; });
    assert.deepEqual([opsi.retry, opsi.refetchInterval, opsi.enabled], [false, undefined, true]);
    assert.deepEqual([opsi.refetchOnWindowFocus, opsi.refetchOnReconnect, opsi.refetchOnMount], [false, false, undefined]);
    jawab.get = { sedang_piket: true };
    assert.deepEqual(await opsi.queryFn(), { sedang_piket: true });
    assert.equal(kirim[0][1], 'status');
  });
});

/** Halaman beserta dialognya, dengan hook tindakan yang sungguhan milik halaman. */
const utuh = ({ dasbor, berikut = [], status = { sedang_piket: true, rekan: [] } } = {}) => {
  let isiKini = { ...dasbor, hariKlien: hariIni() };
  let galatKini = null;
  const antre = [...berikut];
  const opsi = {};
  const hitung = { dasbor: 0, status: 0 };
  const saatMuat = { fn: () => {} };
  globalThis.__uji = {
    state,
    useQuery: (o) => {
      const jenis = o.queryKey[2];
      opsi[jenis] = o;
      const dasar = { isPending: false, isError: false, isFetching: false, isSuccess: true };
      if (jenis === 'kandidat') return { ...dasar, data: { daftar: KANDIDAT, guruAsal: null }, refetch: () => {} };
      if (jenis === 'status') return { ...dasar, data: status, refetch: async () => { hitung.status += 1; } };
      return {
        ...dasar, data: isiKini, isError: Boolean(galatKini), error: galatKini, errorUpdatedAt: galatKini ? 1 : 0, dataUpdatedAt: Date.now(),
        refetch: async () => { hitung.dasbor += 1; if (antre.length) isiKini = { ...antre.shift(), hariKlien: hariIni() }; saatMuat.fn(); },
      };
    },
  };
  let pohon;
  const layar = renderDangkal(() => { pohon = m.halaman.default(); return null; });
  terpasang.push(layar);
  let dialogLayar = null;
  let isiDialog = null;
  const gambar = () => {
    layar.render();
    if (dialogLayar) dialogLayar.render();
  };
  const barisKe = (n) => cariSemua(m.dasbor.default({ dasbor: isiKini, terkunci: false, onAksi: () => {} }), (_e, nama) => nama === 'BarisSesi')[n].props.b;
  const buka = (jenis, n = 0) => {
    globalThis.__ujiKait ??= {};
    const b = susunBaris(isiKini)[n];
    cariNama(pohon, 'DasborPiket').props.onAksi(jenis, b);
    layar.render();
    const nama = jenis === 'batal' ? 'DialogBatal' : 'DialogPilih';
    dialogLayar = renderDangkal(() => { const el = cariNama(pohon, nama); isiDialog = el && el.type(el.props); return null; });
    terpasang.push(dialogLayar);
  };
  const tombol = (teks) => cariSemua(isiDialog, (e) => e.type === 'button' && teksPohon(e) === teks)[0];
  const isiAlert = () => cariSemua(isiDialog, (e) => e.props.role === 'alert').map(teksPohon).join(' ');
  const susunBaris = (d) => m.aturan.susunBarisPiket(d);
  return {
    opsi, hitung, saatMuat, buka, gambar, barisKe, tombol, isiAlert,
    pohon: () => pohon,
    halamanAlert: () => cariSemua(pohon, (e) => e.props.role === 'alert').map(teksPohon).join(' '),
    muatUlang: () => cariSemua(pohon, (e) => e.type === 'button' && e.props.className === 'btn-s')[0],
    pilih: (n) => { cariSemua(isiDialog, (e) => e.type === 'input' && e.props.type === 'radio')[n].props.onChange(); gambar(); },
    tekan: async (teks) => { await tombol(teks).props.onClick(); gambar(); },
    tutup: () => { cariNama(pohon, jenisDialog()).props.onTutup(); dialogLayar = null; isiDialog = null; layar.render(); },
    galatDasbor: (g) => { galatKini = g; layar.render(); },
  };
  function jenisDialog() { return cariNama(pohon, 'DialogBatal') ? 'DialogBatal' : 'DialogPilih'; }
};
const duaSesi = () => isiDasbor({ sesi: [sesi({ kebutuhan: 'IZIN' }), sesi({ kelompok_kunci: 'k2', kebutuhan: 'IZIN' })] });

describe('jeda server dari halaman sampai dialog', () => {
  const sibuk = () => galat(429, { msg: 'Terlalu banyak permintaan' }, { 'retry-after': '90' });

  it('429, tutup, buka dialog lain: hitung mundur berlanjut dan galat lama tidak terbawa', async (t) => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
    jawab.post = sibuk();
    const h = utuh({ dasbor: duaSesi() });
    h.buka('tunjuk', 0);
    h.pilih(0);
    await h.tekan('Tugaskan');
    assert.match(h.isiAlert(), /Terlalu banyak permintaan/);
    assert.equal(h.tombol('Coba lagi dalam 90 detik').props.disabled, true);
    h.tutup();
    assert.match(h.halamanAlert(), /ditahan server\. Coba lagi dalam 90 detik/);
    assert.equal(cariNama(h.pohon(), 'DasborPiket').props.terkunci, true);

    t.mock.timers.tick(30_000);
    h.gambar();
    h.buka('tunjuk', 1);
    assert.equal(h.isiAlert(), '', 'galat sesi pertama tidak ikut');
    assert.equal(h.tombol('Coba lagi dalam 60 detik').props.disabled, true);
    h.pilih(0);
    await h.tekan('Coba lagi dalam 60 detik');
    assert.equal(kirim.length, 1, 'selama jeda tidak ada kiriman');
    h.tutup();

    t.mock.timers.tick(61_000);
    h.gambar();
    assert.equal(cariNama(h.pohon(), 'DasborPiket').props.terkunci, false);
    h.buka('tunjuk', 1);
    assert.equal(h.tombol('Tugaskan').props.disabled, false, 'sesudah jeda habis kirim dibuka lagi');
    assert.equal(h.isiAlert(), '');
  });

  it('PUT mengembalikan kelompok_id baru: tindakan berikutnya memakai yang baru', async () => {
    const dengan = (kelompok_id, pengganti) => isiDasbor({ sesi: [sesi({ penggantian: { ...penggantian, kelompok_id, pengganti } })] });
    jawab.put = { kelompok_id: 'g2' };
    const h = utuh({ dasbor: dengan('g1', guru(2, 'Guru Dua')), berikut: [dengan('g2', guru(4, 'Guru Empat'))] });
    h.buka('ganti');
    h.pilih(1);
    await h.tekan('Ganti pengganti');
    assert.equal(h.hitung.dasbor, 1);
    // Kiriman diterima menutup dialognya sendiri.
    assert.equal(cariNama(h.pohon(), 'DialogPilih'), null);
    h.buka('batal');
    await h.tekan('Batalkan penggantian');
    assert.deepEqual(kirim.map(([metode, url]) => [metode, url]), [['put', 'penggantian/g1'], ['delete', 'penggantian/g2']]);
  });

  it('jeda pembacaan mengunci Muat ulang dan coba lagi kandidat', async (t) => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
    jawab.get = sibuk();
    const h = utuh({ dasbor: duaSesi() });
    assert.equal(h.muatUlang().props.disabled, false);
    await assert.rejects(h.opsi.dasbor.queryFn());
    h.galatDasbor(jawab.get);
    assert.equal(h.muatUlang().props.disabled, true);
    assert.equal(teksPohon(h.muatUlang()), 'Coba lagi dalam 90 detik');
    // Selama jeda, pembacaan apa pun dijawab dari galat yang sama tanpa permintaan baru.
    await assert.rejects(h.opsi.dasbor.queryFn());
    await assert.rejects(h.opsi.status.queryFn());
    assert.equal(kirim.length, 1);
    h.buka('tunjuk');
    const kandidat = dialog(m.dialog.DialogPilih, { jenis: 'tunjuk', baris: baris(), userId: 7 }, { kandidatGalat: jawab.get });
    assert.equal(cariNama(kandidat.pohon(), 'GalatKp').props.ulangDikunci, 90);
  });

  it('503 tanpa Retry-After: pembacaan boleh diulang, tulisan ditahan sebentar', () => {
    m.jeda.catatJeda('baca', galat(503));
    m.jeda.catatJeda('tulis', galat(503));
    assert.deepEqual([m.jeda.sisaJeda('baca'), m.jeda.sisaJeda('tulis')], [0, 5]);
  });

  it('penolakan bukan piket menyegarkan status', () => {
    const h = utuh({ dasbor: duaSesi() });
    assert.equal(h.hitung.status, 0);
    h.galatDasbor(galat(403, { kode: 'BUKAN_PIKET_SAAT_INI', msg: 'Akses ditolak' }));
    assert.equal(h.hitung.status, 1);
  });

  it('keadaan tertutup dapat dimuat ulang; dasbor dan status tidak dibaca ulang karena fokus jendela', () => {
    const h = utuh({ dasbor: duaSesi() });
    assert.deepEqual([h.opsi.dasbor.refetchOnWindowFocus, h.opsi.dasbor.refetchOnReconnect], [false, false]);
    const tertutup = utuh({ dasbor: duaSesi(), status: { sedang_piket: false, alasan_tutup: 'LIBUR' } });
    tertutup.muatUlang().props.onClick();
    assert.deepEqual(tertutup.hitung, { dasbor: 0, status: 1 });
  });
});

describe('pesan terlihat tanpa menggulir sendiri', () => {
  const petakGalat = (pohon) => cariSemua(pohon, (e) => e.props.role === 'alert')[0];
  const catatGulir = () => { const daftar = []; return { daftar, simpul: { scrollIntoView: (o) => daftar.push(o) } }; };

  it('dialog: galat validasi digulirkan ke dalam pandangan, juga saat ditekan ulang', async () => {
    const d = dialog(m.dialog.DialogPilih, { jenis: 'tunjuk', baris: baris(), userId: 7 });
    d.pilih(0);
    await d.tekan('Tugaskan');
    const gulir = catatGulir();
    petakGalat(d.pohon()).props.ref.current = gulir.simpul;
    await d.tekan('Tugaskan');
    assert.deepEqual(gulir.daftar, [{ block: 'nearest' }]);
    d.tulis('a');
    assert.equal(gulir.daftar.length, 1, 'mengetik tidak menggulir');
  });

  it('dialog: galat server pada elemen yang sama ikut digulirkan, juga di dialog batalkan', async () => {
    jawab.post = galat(409, { kode: 'PENGGANTI_BENTROK', message: 'Guru pengganti berhalangan' });
    const d = dialog(m.dialog.DialogPilih, { jenis: 'tunjuk', baris: baris({ kebutuhan: 'IZIN' }), userId: 7 });
    d.pilih(0);
    await d.tekan('Tugaskan');
    const gulir = catatGulir();
    petakGalat(d.pohon()).props.ref.current = gulir.simpul;
    await d.tekan('Tugaskan');
    assert.equal(gulir.daftar.length, 1);

    jawab.delete = galat(400, { kode: 'ISIAN_TIDAK_SAH', message: 'Alasan tidak sah' });
    const b = dialog(m.dialog.DialogBatal, { baris: baris({ penggantian }) });
    await b.tekan('Batalkan penggantian');
    const gulirBatal = catatGulir();
    petakGalat(b.pohon()).props.ref.current = gulirBatal.simpul;
    await b.tekan('Batalkan penggantian');
    assert.deepEqual(gulirBatal.daftar, [{ block: 'nearest' }]);
  });

  it('halaman: hasil digulirkan sesudah dialog tertutup, sekali saja, termasuk "Belum dapat dipastikan"', async () => {
    const h = utuh({ dasbor: duaSesi() });
    const gulir = catatGulir();
    const petakHalaman = () => cariSemua(h.pohon(), (e) => e.props.role === 'status' || e.props.role === 'alert')[0];
    h.buka('tunjuk', 0);
    h.pilih(0);
    await h.tekan('Tugaskan');
    petakHalaman().props.ref.current = gulir.simpul;

    jawab.post = new Error('putus');
    h.saatMuat.fn = () => h.gambar();
    h.buka('tunjuk', 1);
    h.pilih(0);
    await h.tekan('Tugaskan');
    assert.match(h.halamanAlert(), /Belum dapat dipastikan/);
    assert.deepEqual(gulir.daftar, [{ block: 'center' }]);

    h.buka('tunjuk', 1);
    h.tutup();
    assert.equal(gulir.daftar.length, 1, 'menutup dialog lain tidak menggulir lagi ke pesan lama');
  });

  it('halaman: selagi dialog masih terbuka belum digulirkan', async () => {
    const h = utuh({ dasbor: duaSesi() });
    const gulir = catatGulir();
    h.buka('tunjuk', 0);
    h.pilih(0);
    await h.tekan('Tugaskan');
    cariSemua(h.pohon(), (e) => e.props.role === 'status')[0].props.ref.current = gulir.simpul;
    let selagiTerbuka = null;
    h.saatMuat.fn = () => { h.gambar(); selagiTerbuka = gulir.daftar.length; };
    h.buka('tunjuk', 1);
    h.pilih(0);
    await h.tekan('Tugaskan');
    assert.equal(selagiTerbuka, 0);
    assert.equal(gulir.daftar.length, 1);
  });
});

describe('jam yang batasnya sudah lewat', () => {
  it('halaman meneruskan batas ke dasbor memakai jam server, dan tombol Pilih pengganti hilang', (t) => {
    // 19.30 WIB menurut server, walau jam perangkat lain.
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-16T01:00:00Z') });
    const h = utuh({ dasbor: isiDasbor({ zona: ZONA, meta: { alasan_kosong: null, server_time: '2026-12-16T12:30:00Z' } }) });
    const sekarang = cariNama(h.pohon(), 'DasborPiket').props.sekarang;
    assert.equal(sekarang.toISOString(), '2026-12-16T12:30:00.000Z');
    globalThis.__uji = { state };
    let pohon;
    renderDangkal(() => {
      pohon = m.dasbor.default({ dasbor: { ...isiDasbor({ zona: ZONA }) }, terkunci: false, onAksi: () => {}, sekarang });
      return null;
    });
    assert.equal(cariNama(pohon, 'BarisSesi').props.lewat, true);
  });

  it('baris yang lewat tidak menawarkan Pilih pengganti maupun Ganti; Batalkan tetap', () => {
    const tombol = (b, lewat) => {
      globalThis.__uji = { state };
      let pohon;
      renderDangkal(() => { pohon = m.dasbor.BarisSesi({ b, terkunci: false, onAksi: () => {}, lewat }); return null; });
      return cariSemua(pohon, (e) => e.type === 'button').map(teksPohon);
    };
    assert.deepEqual(tombol(baris(), true), []);
    assert.deepEqual(tombol(baris(), false), ['Pilih pengganti']);
    assert.deepEqual(tombol(baris({ penggantian }), true), ['Batalkan']);
    assert.deepEqual(tombol(baris({ penggantian }), false), ['Ganti', 'Batalkan']);
  });
});

describe('halaman berdetak supaya tombol berbatas waktu hilang sendiri', () => {
  it('berlangganan jam hanya bila dasbor tampil', () => {
    const langganan = (status, dasbor) => {
      const detak = [];
      globalThis.__uji = {
        state, detak,
        useQuery: (o) => ({ isPending: false, isError: false, isFetching: false, refetch: async () => {}, ...(o.queryKey[2] === 'status' ? status : dasbor) }),
      };
      renderDangkal(() => { m.halaman.default(); return null; });
      return detak;
    };
    assert.deepEqual(langganan({ data: { sedang_piket: true, rekan: [] } }, { data: isiDasbor() }), [true]);
    assert.deepEqual(langganan({ data: { sedang_piket: false, alasan_tutup: 'LIBUR', rekan: [] } }, {}), [false]);
  });
});
