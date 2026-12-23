// Pembentukan data Beranda Orang Tua: yang tidak diketahui tidak boleh tampil sebagai angka.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  agregatMemuat, bacaAgregat, bagianKurang, izinMenunggu, judulSapa, ringkasData, ringkasKehadiran, ringkasTugas, sapaan,
  susunAnak, susunPelajaran, tugasDariDaftar,
} from './dataBeranda.js';

const SEKARANG = Date.parse('2026-12-23T10:20:00+07:00');
const tugas = (id, status, due = '2026-12-23T23:59:00+07:00') => ({ id, judul: `Tugas ${id}`, status_pengumpulan: status, due_at: due });

describe('sapaan', () => {
  it('Ibu atau Bapak hanya bila datanya ada; selain itu Bapak/Ibu', () => {
    assert.equal(sapaan({ data: { hubungan: 'Ibu kandung' } }), 'Ibu');
    assert.equal(sapaan({ data: [{ hubungan: 'AYAH' }, { hubungan: 'Bapak' }] }), 'Bapak');
    assert.equal(sapaan({ data: [{ hubungan: 'Ibu' }, { hubungan: 'Ayah' }] }), 'Bapak/Ibu');
    assert.equal(sapaan({ data: { hubungan: 'Paman' } }), 'Bapak/Ibu');
    assert.equal(sapaan(undefined), 'Bapak/Ibu');
    assert.equal(judulSapa('Selamat pagi', undefined, ''), 'Selamat pagi, Bapak/Ibu');
    assert.equal(judulSapa('Selamat pagi', { data: { hubungan: 'Ayah' } }, 'Bapak Slamet Pratama'), 'Selamat pagi, Bapak Slamet');
    assert.equal(judulSapa('Selamat pagi', { data: { hubungan: 'Ibu' } }, 'Ibu'), 'Selamat pagi, Ibu');
    assert.equal(judulSapa('Selamat pagi', { data: { hubungan: 'ibu' } }, 'M. Ratna Sari'), 'Selamat pagi, Ibu Ratna');
  });
});

describe('kehadiran', () => {
  const anak = (...kode) => kode.map((k) => ({ kode: k }));
  it('anak yang libur tidak dihitung; tanpa data tidak ada angka', () => {
    assert.deepEqual(ringkasKehadiran(anak('HADIR', 'TERLAMBAT', 'LIBUR')), { nilai: '2 dari 2', satuan: 'hadir', sub: '1 terlambat, 1 libur' });
    assert.equal(ringkasKehadiran(anak('LIBUR')).nilai, 'Libur');
    assert.equal(ringkasKehadiran(anak(null, null)).nilai, '–');
  });

  it('status dari server didahulukan atas rekaman insight', () => {
    const [a] = susunAnak(
      { data: [{ siswa_id: 'r', nama_siswa: 'Raka Putra', status_hari_ini: { kode: 'SAKIT' } }] },
      { anak: [{ siswa_id: 'r', code: 'H', jam_masuk: '06:52:00', kelas: '-' }] },
    );
    assert.deepEqual([a.kode, a.masuk, a.kelas, a.panggil], ['SAKIT', '06.52', null, 'Raka']);
  });
});

describe('tanda pulang', () => {
  it('menggantikan Hadir sesudah absen pulang, tidak menggantikan Terlambat', () => {
    const tag = (kode, jam_pulang) => susunAnak(
      { data: [{ siswa_id: 'r', status_hari_ini: { kode } }] }, { anak: [{ siswa_id: 'r', jam_pulang }] },
    )[0].tag.label;
    assert.deepEqual([tag('HADIR', null), tag('HADIR', '15:10:00'), tag('TERLAMBAT', '15:10:00')], ['Hadir', 'Pulang', 'Terlambat']);
  });
});

describe('pelajaran', () => {
  const j = (mulai, selesai, lain = {}) => ({ id: mulai, mata_pelajaran: mulai, jam_mulai: mulai, jam_selesai: selesai, ...lain });
  it('yang berlangsung dan berikutnya menurut jam; istirahat dan yang diliburkan diabaikan', () => {
    const p = susunPelajaran({ jadwal: [
      j('07:00', '08:30'), j('10:00', '10:15', { kategori: 'ISTIRAHAT' }), j('10:15', '11:45'),
      j('13:00', '14:00'), j('14:00', '15:00', { badge: { code: 'DILIBURKAN' } }),
    ] }, SEKARANG);
    assert.equal(p.kini.mapel, '10:15');
    assert.equal(p.total, 3);
    assert.deepEqual(p.daftar.map((x) => [x.mapel, x.berikutnya]), [['13:00', true]]);
  });

  it('murid terlambat tidak tampil Hadir walau server mengirim kode H', () => {
    const label = (status_kehadiran_siswa, status_kehadiran_siswa_code) => susunPelajaran(
      { jadwal: [j('10:15', '11:45', { status_kehadiran_siswa, status_kehadiran_siswa_code })] }, SEKARANG,
    ).kini.kehadiran?.label ?? null;
    assert.equal(label('Terlambat', 'H'), 'Terlambat di kelas ini');
    assert.equal(label(' terlambat ', 'H'), 'Terlambat di kelas ini');
    assert.equal(label('Hadir', 'H'), 'Hadir di kelas ini');
    assert.equal(label('Tanpa Keterangan', 'TK'), 'Tidak hadir di kelas ini');
    assert.equal(label(null, null), null);
  });

  it('pencatat hanya tampil bila server mengirimnya', () => {
    const tanpa = susunPelajaran({ jadwal: [j('10:15', '11:45')] }, SEKARANG);
    const dengan = susunPelajaran({ jadwal: [j('10:15', '11:45', { dicatat_oleh_nama: 'Bu Sinta', dicatat_pada: '2026-12-23T10:18:00+07:00' })] }, SEKARANG);
    assert.equal(tanpa.kini.pencatat, null);
    assert.equal(dengan.kini.pencatat, 'Dicatat Bu Sinta, 10.18');
    assert.equal(susunPelajaran(undefined, SEKARANG), null);
  });
});

describe('tugas', () => {
  it('hanya yang belum dikumpulkan; respons anak lain ditolak', () => {
    const resp = { siswa_id: 'r', meta: { total: 60 }, data: [tugas(1, 'BELUM_KUMPUL'), tugas(2, 'DINILAI'), tugas(3, 'MELEWATI_DEADLINE')] };
    const hasil = tugasDariDaftar(resp, 'r');
    assert.deepEqual([hasil.tertunda, hasil.terpotong], [1, true]);
    assert.equal(tugasDariDaftar(resp, 's'), null);
    assert.equal(tugasDariDaftar({ data: [] }, 'r'), null, 'backend tanpa gema siswa_id');
    assert.equal(tugasDariDaftar(undefined, null), null);
  });

  it('total tidak ditampilkan bila satu anak belum diketahui', () => {
    const anak = [{ id: 'r', panggil: 'Raka' }, { id: 's', panggil: 'Salsa' }];
    const r = tugasDariDaftar({ data: [tugas(1, 'BELUM_KUMPUL')] }, null);
    assert.equal(ringkasTugas(anak, { r, s: null }, SEKARANG).jumlah, null);
    assert.deepEqual([ringkasTugas(anak, { r, s: r }, SEKARANG).jumlah, ringkasTugas(anak, { r, s: r }, SEKARANG).sub], [2, '2 tenggat hari ini']);
  });
});

describe('tugas lewat tenggat', () => {
  const LALU = '2026-12-01T00:00:00Z';
  const NANTI = '2027-01-10T00:00:00Z';
  const ringkas = (p) => ringkasTugas([{ id: 'r', panggil: 'Raka' }], { r: { hariIni: 0, terpotong: false, ...p } }, SEKARANG).sub;
  const butir = (n, tenggat) => Array.from({ length: n }, (_, i) => ({ id: i, tenggat }));

  it('daftar ringkasan yang terpotong dan seluruhnya lewat ditandai "+"', () => {
    assert.equal(ringkas({ tertunda: 60, daftar: butir(50, LALU) }), '50+ lewat tenggat');
  });

  it('angka pasti tetap tanpa "+": daftar utuh, atau sudah memuat tugas yang belum jatuh tempo', () => {
    assert.equal(ringkas({ tertunda: 3, daftar: butir(3, LALU) }), '3 lewat tenggat');
    assert.equal(ringkas({ tertunda: 60, daftar: [...butir(2, LALU), ...butir(48, NANTI)] }), '2 lewat tenggat');
  });

  it('daftar lama yang terpotong (urut waktu dibuat) selalu batas bawah', () => {
    assert.equal(ringkas({ tertunda: 2, terpotong: true, daftar: [...butir(1, LALU), ...butir(1, NANTI)] }), '1+ lewat tenggat');
  });
});

describe('izin dan data', () => {
  it('"0 menunggu" tidak disimpulkan dari backend lama', () => {
    assert.equal(izinMenunggu({ data: [] }, false), null);
    assert.equal(izinMenunggu({ data: [] }, true), 0);
    assert.equal(izinMenunggu({ data: [{ id: 1 }] }, true), null);
    assert.equal(izinMenunggu({ data: [{ status: 'Menunggu' }, { status: 'Disetujui' }] }, false), 1);
  });

  it('bagian berikutnya dan jumlah hanya dari bentuk yang dikenal', () => {
    const status = { ekonomi: 'lengkap', geografis: 'kosong', kesehatan: 'kosong', kendaraan: 'kosong' };
    assert.equal(bagianKurang(status), 'geografis');
    assert.equal(bagianKurang({ ekonomi: true }), null);
    assert.equal(ringkasData([{ bagian_lengkap: 1, total_bagian: 4 }, { total_bagian: 4 }]), null);
    assert.equal(ringkasData([{ bagian_lengkap: 0, total_bagian: 0 }]), null);
  });
});

describe('ringkasan server', () => {
  const respons = { msg: 'OK', data: { server_time: '2026-12-23T03:20:00Z', anak: [{
    siswa_id: 'r', wali_kelas: { nama: 'Pak Hendra' },
    tugas: { tertunda: 70, jatuh_tempo_hari_ini: 2, daftar: [{ id: 1, judul: 'A', mata_pelajaran: 'IPA', due_at: '2026-12-24T00:00:00Z' }] },
    nilai_terbaru: { mata_pelajaran: 'Matematika', nilai: 86.5, dinilai_pada: null }, izin_menunggu: 1,
    data: { status: {}, bagian_lengkap: 2, total_bagian: 4 },
  }, { siswa_id: 's', wali_kelas: null, nilai_terbaru: null }] } };

  it('dibaca per anak; kunci yang tidak ada tetap null', () => {
    const a = bacaAgregat(respons);
    assert.deepEqual([a.r.waliKelas, a.r.nilai, a.r.izin], ['Pak Hendra', 'Matematika 86,5', 1]);
    assert.deepEqual([a.r.tugas.tertunda, a.r.tugas.hariIni, a.r.tugas.terpotong], [70, 2, false]);
    assert.deepEqual([a.s.waliKelas, a.s.tugas, a.s.nilai, a.s.izin, a.s.data], [null, null, null, null, null]);
    assert.equal(agregatMemuat(a, ['r'], 'tugas'), true);
    assert.equal(agregatMemuat(a, ['r', 's'], 'tugas'), false);
    assert.deepEqual(bacaAgregat(null), {});
  });
});
