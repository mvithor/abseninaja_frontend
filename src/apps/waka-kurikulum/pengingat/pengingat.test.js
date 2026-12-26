// Pengingat perangkat ajar: badan permintaan, pemberitahuan, dan kapan tombolnya muncul di dasbor serta Tenggat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { badanPengingat, dukungPengingat, guruTertandai, pemberitahuanPengingat } from './pengingat.js';
import { lengkapiMinta, lengkapiUnggahan } from '../deadline/aturanTenggat.js';

let m;
before(async () => {
  m = await muatModulUji({
    samping: 'src/apps/waka-kurikulum/deadline/List/RincianTenggat.jsx',
    dasbor: 'src/apps/waka-kurikulum/dasbor/KartuSamping.jsx',
  });
});

describe('aturan pengingat', () => {
  it('badan: satu guru atau semua, jenis hanya bila disebut', () => {
    assert.deepEqual(badanPengingat({ semesterId: 's', guruId: 7 }), { semester_ajaran_id: 's', guru_ids: [7] });
    assert.deepEqual(badanPengingat({ semesterId: 's', jenis: 'cp' }), { semester_ajaran_id: 's', semua: true, jenis: 'cp' });
  });

  it('server lama dikenali dari tidak adanya kunci, bukan nilainya', () => {
    assert.equal(dukungPengingat({}), false);
    assert.equal(dukungPengingat(null), false);
    assert.equal(dukungPengingat({ diingatkan_pada: null }), true);
  });

  it('yang sudah diingatkan ikut ditandai; massal kosong tidak disebut terkirim', () => {
    const hasil = { terkirim: [1], dilewati: [{ guru_id: 2, sebab: 'SUDAH_DIINGATKAN' }, { guru_id: 3, sebab: 'AKUN_TIDAK_AKTIF' }] };
    assert.deepEqual(guruTertandai(hasil), [1, 2]);
    assert.equal(pemberitahuanPengingat({ terkirim: [], dilewati: [] }).judul, 'Tidak ada yang perlu diingatkan');
  });
});

describe('angka tenggat', () => {
  const peta = new Map([['cp', { ada: 1, total: 4, belum: 3, persen: 25 }]]);
  it('server lama membiarkan hitungan ringkasan; server baru menggantinya', () => {
    const lama = [{ jenis: { kode: 'cp' } }];
    assert.deepEqual(lengkapiUnggahan(peta, lama).get('cp'), peta.get('cp'));
    assert.equal(lengkapiMinta(new Map([['cp', 2]]), lama).get('cp'), 2);
    const baru = [{ jenis: { kode: 'cp' }, total_dokumen: 4, sudah_diunggah: 2, permintaan_menunggu: 0 }];
    assert.deepEqual(lengkapiUnggahan(peta, baru).get('cp'), { ada: 2, total: 4, belum: 2, persen: 50 });
    assert.equal(lengkapiMinta(new Map([['cp', 2]]), baru).get('cp'), 0);
  });
});

const pengingat = (lain = {}) => ({ sudah: () => false, sedang: '', kirim: () => {}, ...lain });

describe('tombol di rincian tenggat', () => {
  const tombol = (deadline, { status = 'J', ...lain } = {}) => {
    globalThis.__uji = {};
    const baris = { kode: 'cp', label: 'CP', singkat: 'CP', status, sisa: '', tanggal: '2026-12-30', deadline };
    const pohon = m.samping.default.render({
      baris: [baris], tanggal: '2026-12-30', hariIni: '2026-12-20', unggahan: new Map(), minta: new Map(), bacaSaja: false,
      pengingat: pengingat(), onPilihJenis: () => {}, onTambah: () => {}, onUbah: () => {}, onHapus: () => {},
      onBukaKunci: () => {}, ...lain,
    }, null);
    const rincian = cariNama(pohon, 'Rincian');
    let isi;
    renderDangkal(() => { isi = rincian.type(rincian.props); return isi; });
    const ingat = cariNama(isi, 'Ingatkan');
    if (!ingat) return null;
    let hasil;
    renderDangkal(() => { hasil = ingat.type(ingat.props); return hasil; });
    return hasil?.props ?? null;
  };
  const d = { jam_deadline: '23:59', guru_belum_unggah: 3, guru_belum_diingatkan: 2 };

  it('tampil dengan jumlah guru yang belum diingatkan; nol tidak ditawarkan kecuali baru dikirim', () => {
    assert.equal(tombol(d).teks, 'Ingatkan 2 guru');
    assert.equal(tombol(d).terkirim, false);
    const nol = { ...d, guru_belum_diingatkan: 0 };
    assert.equal(tombol(nol), null);
    assert.equal(tombol(nol, { pengingat: pengingat({ sudah: () => true }) }).terkirim, true);
  });

  it('tidak tampil: server lama, tenggat terkunci, semua sudah mengunggah', () => {
    assert.equal(tombol({ jam_deadline: '23:59' }), null);
    assert.equal(tombol(d, { status: 'K' }), null);
    assert.equal(tombol({ ...d, guru_belum_unggah: 0 }), null);
  });
});

describe('tombol di kartu tenggat terdekat', () => {
  const daftar = (tenggat) => [{
    kode: 'cp', label: 'CP', x: { total: 4, belum_unggah: 2 },
    tenggat: { waktu: 1, tanggal: '2026-12-30', jam: '23.59', lewat: false, sisaHari: 6, ...tenggat },
  }];
  const tombol = (tenggat, arsip = false, p = pengingat()) => {
    globalThis.__uji = {};
    const pohon = m.dasbor.KartuTenggat({ daftar: daftar(tenggat), kueri: { data: [{}] }, arsip, pengingat: p, onSemua: () => {} });
    const isi = cariNama(pohon, 'IsiTenggat');
    return cariNama(isi.type(isi.props), 'TombolIngatkan')?.props ?? null;
  };

  it('hanya bila server mengirim hitungannya dan bukan arsip', () => {
    assert.equal(tombol({}), null);
    assert.equal(tombol({ belumDiingatkan: 3 }).teks, 'Ingatkan 3 guru');
    assert.equal(tombol({ belumDiingatkan: 0 }), null);
    assert.equal(tombol({ belumDiingatkan: 0 }, false, pengingat({ sudah: () => true })).terkirim, true);
    assert.equal(tombol({ belumDiingatkan: 3 }, true), null);
  });
});
