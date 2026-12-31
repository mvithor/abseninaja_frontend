// Formulir buat penilaian: sesi yang sudah ada tidak ditimpa tautannya, dan sesi masuk yang berganti tidak memindahkan layar.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const PILIHAN_TP = { tersedia: true, kelas_mapel_id: 7, lm: [] };
const KELAS = { offering_id: 'o1', mapel: { nama_mapel: 'Matematika' }, kelas: { nama_kelas: 'VIII A' } };
const tunggu = () => new Promise((r) => setTimeout(r, 0));

let m;
before(async () => {
  m = await muatModulUji({ form: 'src/apps/guru-sekolah/penilaian/FormSesi.jsx', sesi: 'src/utils/cacheSesi.js' });
});

const pasang = ({ jawab, kirim, saatTautkan = () => {} }) => {
  const tulis = [];
  const selesai = [];
  globalThis.__uji = {
    useQuery: (opsi) => (opsi.queryKey[0] === 'guru-pilihan-tp'
      ? { data: PILIHAN_TP, isSuccess: true }
      : { data: { data: [KELAS] } }),
  };
  const api = {
    buatPenilaian: kirim ?? (async () => jawab),
    pilihanTp: async () => PILIHAN_TP,
    tautkanTp: async (id, data) => { saatTautkan(); tulis.push([id, data]); },
  };
  // PAS memilih "Penilaian akhir semester" sendiri, jadi ada yang akan ditautkan.
  const layar = renderDangkal(m.form.default, {
    api, userId: 1, awal: { jenis: 'PAS', offeringId: 'o1' }, hariIni: '2026-12-24',
    onSelesai: (id, pesan) => selesai.push([id, pesan]), onTutup: () => {},
  });
  const buat = async () => {
    await cariSemua(layar.render(), (el) => el.type === 'button' && teksPohon(el) === 'Buat dan isi nilai')[0].props.onClick();
    await tunggu();
    return layar.render();
  };
  return { layar, buat, tulis, selesai };
};

const SESI = { data: { id: 's9', jenis: 'PAS', judul: 'PAS lama' } };

describe('FormSesi', () => {
  it('sesi baru langsung ditautkan', async () => {
    const r = pasang({ jawab: SESI });
    await r.buat();
    assert.equal(r.tulis.length, 1);
    assert.match(r.selesai[0][1], /tertaut ke LAD/);
  });

  it('sesi yang sudah ada: tautan tidak ditulis, dialog pemakaian dibuka, menutupnya tidak mengubah apa pun', async () => {
    const r = pasang({ jawab: { ...SESI, already_exists: true } });
    const pohon = await r.buat();
    assert.deepEqual(r.tulis, []);
    assert.deepEqual(r.selesai, []);
    const dialog = cariNama(pohon, 'DialogPemakaian');
    assert.equal(dialog.props.asalRef, 's9');
    assert.equal(dialog.props.awal.pilihan, 'PAS');
    dialog.props.onTutup();
    assert.match(r.selesai[0][1], /Pemakaian di LAD tidak diubah/);
  });

  it('Ujian Semester yang sudah tersimpan: tombol membukanya, tidak ada yang dibuat atau ditautkan', () => {
    globalThis.__uji = {
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'guru-pilihan-tp') return { data: PILIHAN_TP };
        if (opsi.queryKey[0] === 'guru-penilaian-sesi') return { data: { data: [{ offering_id: 'o1', penilaian_id: 's5' }] } };
        return { data: { data: [KELAS] } };
      },
    };
    const dibuka = [];
    const layar = renderDangkal(m.form.default, {
      api: {}, userId: 1, awal: { jenis: 'PAS', offeringId: 'o1' }, hariIni: '2026-12-24',
      onSelesai: () => {}, onTutup: () => {}, onBuka: (id) => dibuka.push(id),
    });
    const pohon = layar.render();
    const tombol = cariSemua(pohon, (el) => el.type === 'button').map((el) => teksPohon(el));
    assert.deepEqual(tombol.filter((t) => /Buat|Buka/.test(t)), ['Buka Ujian Semester']);
    assert.equal(cariNama(pohon, 'PemakaianPenilaian') ?? null, null);
    cariSemua(pohon, (el) => el.type === 'button' && teksPohon(el) === 'Buka Ujian Semester')[0].props.onClick();
    assert.deepEqual(dibuka, ['s5']);
  });

  it('batas tuntas awal 75 ikut dikirim', async () => {
    let badan;
    const r = pasang({ kirim: async (d) => { badan = d; return SESI; } });
    await r.buat();
    assert.equal(badan.kkm, 75);
    assert.equal(badan.tanggal, undefined);
  });

  it('sesi masuk berganti saat menautkan: layar tidak dipindahkan', async () => {
    const r = pasang({ jawab: SESI, saatTautkan: () => m.sesi.naikkanGenerasiSesi() });
    await r.buat();
    assert.deepEqual(r.selesai, []);
  });

  it('dialog sudah dilepas saat jawaban tiba: layar tidak dipindahkan', async () => {
    const r = pasang({ jawab: SESI, saatTautkan: () => r.layar.bongkar() });
    await r.buat();
    assert.deepEqual(r.selesai, []);
  });

  const bentrok = () => Object.assign(new Error('x'), {
    response: { status: 409, data: { kode: 'KUNCI_BUAT_BENTROK', msg: 'Sesi tidak bisa dibuat. Muat ulang halaman lalu coba lagi.' }, headers: {} },
  });

  it('kunci bentrok: dikirim ulang sekali dengan kunci baru, dan kunci itu dipakai lagi bila jawabannya hilang', async () => {
    const kunci = [];
    const urutan = [bentrok, () => new Error('putus'), null];
    const r = pasang({
      kirim: async (d) => {
        kunci.push(d.kunci_buat);
        const galat = urutan.shift();
        if (galat) throw galat();
        return SESI;
      },
    });
    await r.buat();
    await r.buat();
    assert.equal(kunci.length, 3);
    assert.notEqual(kunci[0], kunci[1]);
    assert.equal(kunci[1], kunci[2]);
    assert.equal(r.selesai.length, 1);
  });

  it('semester terkunci saat formulir terbuka: pesan server tampil, tidak ada sesi yang dibuka', async () => {
    const PESAN = 'Semester sudah dikunci, sesi tidak bisa dibuat.';
    const r = pasang({
      kirim: async () => { throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'SEMESTER_TERKUNCI', msg: PESAN }, headers: {} } }); },
    });
    const pohon = await r.buat();
    assert.deepEqual(r.selesai, []);
    assert.equal(teksPohon(cariSemua(pohon, (el) => el.props.role === 'alert')), PESAN);
  });

  it('masih bentrok sesudah sekali diulang: galat tampil, tidak ada sesi yang dibuka', async () => {
    let jumlah = 0;
    const r = pasang({ kirim: async () => { jumlah += 1; throw bentrok(); } });
    const pohon = await r.buat();
    assert.equal(jumlah, 2);
    assert.deepEqual(r.selesai, []);
    assert.match(teksPohon(cariSemua(pohon, (el) => el.props.role === 'alert')), /tidak bisa dibuat/);
  });
});
