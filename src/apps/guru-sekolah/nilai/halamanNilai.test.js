// Halaman Nilai: kelas yang tampil tidak berganti saat daftar dimuat ulang, dan penahan isian dilepas bersama tabelnya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { LABEL_JENIS } from '../penilaian/aturanSesi.js';
import { gabungRoster } from './aturanMatriks.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/NilaiPage.jsx',
      kelas: 'src/apps/guru-sekolah/nilai/KelasNilai.jsx',
      dialog: 'src/apps/guru-sekolah/nilai/DialogTempel.jsx',
      lembar: 'src/apps/guru-sekolah/nilai/LembarMurid.jsx',
      rincian: 'src/apps/guru-sekolah/nilai/DialogRincian.jsx',
    },
    {
      tiruan: {
        'utils/axiosInstance$': 'export default {};',
        'arsip/useUnduhArsip$': 'export default () => ({ dikunci: false, berjalan: null, galat: globalThis.__galatUnduh ?? null, unduh: () => {} });',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      },
    },
  );
});

const kelas = (id) => ({ offering_id: id, label: id, mapel: {}, kelas: {} });
const pemilihKelas = (pohon) => cariSemua(pohon, (_e, nama) => nama === 'PilihKelas');

describe('halaman Nilai', () => {
  it('tanpa ?offering=, urutan daftar yang berubah tidak memasang ulang tabel', () => {
    let daftar = [kelas('o1'), kelas('o2')];
    globalThis.__uji = { useQuery: () => ({ data: { data: daftar } }) };
    const layar = renderDangkal(m.halaman.default);
    const kunci = () => cariNama(layar.render(), 'KelasNilai').key;
    assert.equal(kunci(), 'o1');
    daftar = [kelas('o0'), kelas('o1'), kelas('o2')];
    assert.equal(kunci(), 'o1');
  });

  [['pilihan bawaan', ''], ['pilihan dari alamat', 'offering=o1']].forEach(([nama, alamat]) => {
    it(`kelas terpilih hilang dari daftar (${nama}): tidak pindah kelas diam-diam, guru diminta memilih`, () => {
      let daftar = [kelas('o1'), kelas('o2')];
      const pindah = [];
      globalThis.__uji = {
        useQuery: () => ({ data: { data: daftar } }),
        searchParams: [new URLSearchParams(alamat), () => {}],
        navigate: (ke) => pindah.push(ke),
      };
      const layar = renderDangkal(m.halaman.default);
      assert.equal(cariNama(layar.render(), 'KelasNilai').key, 'o1');
      daftar = [kelas('o2')];
      const pohon = layar.render();
      assert.equal(cariNama(pohon, 'KelasNilai'), null);
      assert.match(teksPohon(cariSemua(pohon, (e) => e.props.role === 'alert')), /tidak ada lagi.*Pilih kelas/);
      const [pilihan, ...lain] = pemilihKelas(pohon);
      assert.deepEqual([pilihan.props.nilai, lain.length], ['', 0]);
      pilihan.props.onUbah('o2');
      assert.deepEqual(pindah, ['/dashboard/guru-sekolah/nilai?offering=o2']);
    });
  });

  it('daftar kelas menjadi kosong: guru diberi tahu isian kelas tadi tidak tersimpan', () => {
    let daftar = [kelas('o1')];
    globalThis.__uji = { useQuery: () => ({ data: { data: daftar } }) };
    const layar = renderDangkal(m.halaman.default);
    assert.ok(cariNama(layar.render(), 'KelasNilai'));
    daftar = [];
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'KelasNilai'), null);
    assert.match(teksPohon(cariSemua(pohon, (e) => e.props.role === 'alert')), /tidak ada lagi.*belum disimpan.*tidak tersimpan/);
    assert.equal(cariNama(pohon, 'Kosong').props.judul, 'Belum ada kelas');
    assert.equal(pemilihKelas(pohon).length, 0);
  });

  it('belum pernah ada kelas: hanya keadaan kosong, tanpa peringatan', () => {
    globalThis.__uji = { useQuery: () => ({ data: { data: [] } }) };
    const pohon = renderDangkal(m.halaman.default).render();
    assert.equal(cariNama(pohon, 'Kosong').props.judul, 'Belum ada kelas');
    assert.equal(cariSemua(pohon, (e) => e.props.role === 'alert').length, 0);
  });

  it('penahan isian dilepas saat tabel dilepas', () => {
    globalThis.__uji = { useQuery: () => ({ isError: false, data: undefined, dataUpdatedAt: 0, refetch: () => {} }) };
    const pergiRef = { current: null };
    const layar = renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1', pergiRef });
    assert.equal(typeof pergiRef.current, 'function');
    layar.bongkar();
    assert.equal(pergiRef.current, null);
  });
});

const kolomTempel = (...id) => id.map((k) => ({ id: k, nama: k.toUpperCase(), judul: '', maks: 100 }));
const muridTempel = (...id) => id.map((k) => ({ siswa_id: k, nama: `Murid ${k}`, nilai_per_sesi: {}, bisa_diisi: { a: true, b: true, c: true } }));

// Dialog tempel dengan cara urutan, kolom awal A, dan dua angka (A lalu B) sudah siap diterapkan.
const pasangTempel = () => {
  const terapan = [];
  const awal = { kolom: kolomTempel('a', 'b', 'c'), baris: muridTempel('m1', 'm2'), onTerapkan: (isi) => terapan.push(isi), onTutup: () => {} };
  const layar = renderDangkal(m.dialog.default, awal);
  const cari = (cocok) => cariSemua(layar.render(), cocok);
  const pilihCara = () => cari((e) => e.type === 'input' && e.props.type === 'radio')[1].props.onChange();
  const pilihKolom = (id) => cari((_e, nama) => nama === 'Dropdown')[0].props.onPilih(id);
  pilihCara();
  cari((e) => e.type === 'textarea')[0].props.onChange({ target: { value: '80\t90' } });
  const masukkan = () => cari((e) => e.type === 'button' && e.props.children === 'Masukkan nilai')[0].props;
  const sasaran = () => { masukkan().onClick(); return terapan.at(-1).map((s) => [s.muridId, s.kolomId, s.baru]); };
  const peringatan = () => teksPohon(cari((e) => e.props.role === 'alert'));
  const muatUlang = (baru) => layar.render({ ...awal, ...baru });
  return { muatUlang, pilihCara, pilihKolom, masukkan, sasaran, peringatan };
};

describe('dialog Tempel dari Excel saat daftar dimuat ulang', () => {
  const ubahan = [
    ['kolom awal dihapus', { kolom: kolomTempel('b', 'c') }],
    ['kolom di tengah dihapus', { kolom: kolomTempel('a', 'c') }],
    ['urutan kolom berpindah', { kolom: kolomTempel('a', 'c', 'b') }],
    ['daftar murid berubah', { baris: muridTempel('m0', 'm1', 'm2') }],
  ];
  ubahan.forEach(([nama, baru]) => {
    it(`${nama}: penerapan tertahan sampai cara dan kolom awal dipilih lagi`, () => {
      const d = pasangTempel();
      assert.deepEqual(d.sasaran(), [['m1', 'a', 80], ['m1', 'b', 90]]);
      d.muatUlang(baru);
      assert.equal(d.masukkan().disabled, true);
      assert.match(d.peringatan(), /berubah/);
      d.pilihCara();
      assert.equal(d.masukkan().disabled, true, 'kolom awal belum dipilih lagi');
      d.pilihKolom((baru.kolom ?? kolomTempel('a'))[0].id);
      assert.equal(d.masukkan().disabled, false);
      assert.equal(d.peringatan(), '');
    });
  });

  it('muat ulang tanpa perubahan daftar tidak membuang pilihan', () => {
    const d = pasangTempel();
    d.muatUlang({ kolom: kolomTempel('a', 'b', 'c'), baris: muridTempel('m1', 'm2') });
    assert.equal(d.masukkan().disabled, false);
    assert.equal(d.peringatan(), '');
  });
});

describe('kotak nilai lembar murid', () => {
  it('nilai bilangan bulat: papan ketik angka tanpa pecahan; bukan sasaran tidak berkotak', () => {
    const isian = { sel: (k) => ({ teks: '80', terkunci: k === 'b', berubah: false, salah: false }), ubah: () => {}, mengirim: false };
    const kolom = kolomTempel('a', 'b').map((k) => ({ ...k, kategori: 'PRAKTIK', kkm: 75 }));
    const props = {
      kemRef: { current: null }, kolom, murid: muridTempel('m1')[0], nomor: 0, jumlah: 1, judulKelas: '', rata: [], isian,
      konteks: { hariIni: '2026-12-25', zona: 'Asia/Jakarta', semesterTerkunci: false }, onDaftar: () => {}, onGeser: () => {}, onRincian: () => {},
    };
    const baris = cariSemua(renderDangkal(m.lembar.default, props).render(), (_e, nama) => nama === 'BarisNilai');
    const isi = baris.map((el) => renderDangkal(el.type, el.props).render());
    const kotak = isi.map((pohon) => cariNama(pohon, 'KotakNilai'));
    assert.equal(kotak[1], null);
    assert.match(teksPohon(isi[1]), /Bukan sasaran/);
    const [masukan] = cariSemua(renderDangkal(kotak[0].type, kotak[0].props).render(), (e) => e.type === 'input');
    assert.equal(masukan.props.inputMode, 'numeric');
    assert.equal(cariSemua(renderDangkal(m.lembar.default, props).render(), (e) => e.props['data-kn-grup'] !== undefined).length, 1);
  });
});

describe('pintasan buat penilaian pada kategori yang masih kosong', () => {
  /** Kelas dengan kolom Praktik saja; kategori lain kosong. Mengembalikan lembar muridnya dan alamat yang dituju. */
  const pasang = ({ terkunci = false } = {}) => {
    const pindah = [];
    const jawaban = (kategori) => ({
      data: {
        meta: {
          write_target: kategori.startsWith('TUGAS') ? 'tugas_mapel' : 'penilaian_langsung',
          sesi_list: kategori === 'PRAKTIK' ? [{ id: 'p', urutan: 1, maks: 100 }] : [],
          semester_terkunci: terkunci,
        },
        data: [{ siswa_id: 'm1', nama: 'Murid', nilai_per_sesi: {}, bisa_diisi: { p: !terkunci } }],
      },
      dataUpdatedAt: 1, isError: false, refetch: () => {},
    });
    globalThis.__uji = { useQueries: (queries) => queries.map((q) => jawaban(q.queryKey[3])), navigate: (ke) => pindah.push(ke) };
    // Id berisi pemisah alamat: harus terenkode di `?kelas=`.
    const layar = renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1&x', pergiRef: { current: null } });
    const lembar = cariNama(layar.render(), 'LembarMurid');
    const kartu = cariSemua(renderDangkal(lembar.type, lembar.props).render(), (_e, nama) => nama === 'KartuKosong')
      .map((el) => renderDangkal(el.type, el.props).render());
    const tombol = kartu.flatMap((pohon) => cariSemua(pohon, (e) => e.type === 'button'));
    return { pindah, tombol, teks: kartu.map(teksPohon).join(' ') };
  };

  it('tiap kategori inti yang kosong punya tombol ke halaman pembuatannya; proyek dan susulan tidak', () => {
    const s = pasang();
    s.tombol.forEach((t) => t.props.onClick());
    assert.deepEqual(s.pindah, [
      '/dashboard/guru-sekolah/tugas',
      '/dashboard/guru-sekolah/penilaian/buat?jenis=TES_LISAN&kelas=o1%26x',
      '/dashboard/guru-sekolah/penilaian/buat?jenis=TES_TERTULIS&kelas=o1%26x',
      '/dashboard/guru-sekolah/penilaian/buat?jenis=PTS&kelas=o1%26x',
      '/dashboard/guru-sekolah/penilaian/buat?jenis=PAS&kelas=o1%26x',
    ]);
    // Halaman buat hanya mengenal jenis di LABEL_JENIS; jenis lain diganti Praktik tanpa pemberitahuan.
    s.pindah.slice(1).forEach((ke) => assert.ok(Object.hasOwn(LABEL_JENIS, new URL(ke, 'http://x').searchParams.get('jenis')), ke));
    assert.deepEqual(s.tombol.map(teksPohon), ['Buka menu Tugas', 'Buat penilaian', 'Buat penilaian', 'Buat penilaian', 'Buat penilaian']);
    assert.deepEqual(s.tombol.map((t) => t.props['aria-label']), [
      'Buka menu Tugas untuk Tugas harian', 'Buat penilaian untuk Tes lisan', 'Buat penilaian untuk Tes tertulis',
      'Buat penilaian untuk Mid Semester', 'Buat penilaian untuk Ujian Semester',
    ]);
    assert.doesNotMatch(s.teks, /Tugas proyek|Susulan/);
  });

  it('semester terkunci: tidak ada pintasan membuat', () => {
    assert.equal(pasang({ terkunci: true }).tombol.length, 0);
  });
});

describe('tempel menurut urutan daftar saat ada murid sasaran tugas yang sudah pindah kelas', () => {
  const jawaban = (kategori, nama) => ({
    meta: { write_target: kategori.startsWith('TUGAS') ? 'tugas_mapel' : 'penilaian_langsung', sesi_list: [{ id: kategori, urutan: 1, maks: 100 }] },
    data: nama.map((n) => ({ siswa_id: n, nama: n, nilai_per_sesi: {}, bisa_diisi: { [kategori]: true } })),
  });
  // Server: kategori tugas menyertakan murid pindahan (Abdul, Budi); kategori sesi hanya murid aktif kelas itu.
  const { kolom, baris } = gabungRoster([
    { kategori: 'TUGAS_HARIAN', jawaban: jawaban('TUGAS_HARIAN', ['Abdul', 'Andi', 'Budi', 'Citra', 'Dewi']) },
    { kategori: 'PRAKTIK', jawaban: jawaban('PRAKTIK', ['Andi', 'Citra', 'Dewi']) },
  ]);

  const tempel = (mulai, teks) => {
    const terapan = [];
    const layar = renderDangkal(m.dialog.default, { kolom, baris, mulaiAwal: mulai, onTerapkan: (isi) => terapan.push(isi), onTutup: () => {} });
    const cari = (cocok) => cariSemua(layar.render(), cocok);
    cari((e) => e.type === 'input' && e.props.type === 'radio')[1].props.onChange();
    cari((e) => e.type === 'textarea')[0].props.onChange({ target: { value: teks } });
    const petunjuk = teksPohon(layar.render());
    cari((e) => e.type === 'button' && e.props.children === 'Masukkan nilai')[0].props.onClick();
    return { isi: terapan[0].map((s) => [s.muridId, s.baru]), petunjuk };
  };

  it('Praktik memakai daftar Praktik: tidak ada baris yang termakan murid pindahan', () => {
    const h = tempel('PRAKTIK', '80\n90\n75');
    assert.deepEqual(h.isi, [['Andi', 80], ['Citra', 90], ['Dewi', 75]]);
    assert.match(h.petunjuk, /Baris pertama untuk Andi,/);
    assert.doesNotMatch(h.petunjuk, /bukan sasaran/);
  });

  it('Tugas memakai daftar Tugas: murid pindahan tetap mendapat barisnya', () => {
    const h = tempel('TUGAS_HARIAN', '1\n2\n3\n4\n5');
    assert.deepEqual(h.isi, [['Abdul', 1], ['Andi', 2], ['Budi', 3], ['Citra', 4], ['Dewi', 5]]);
    assert.match(h.petunjuk, /Baris pertama untuk Abdul,/);
  });
});

describe('rincian penilaian saat semester terkunci', () => {
  it('tugas: jumlah dinilai tanpa penyebut, karena sasarannya tidak dapat dibedakan', () => {
    const baris = muridTempel('m1', 'm2', 'm3');
    const isian = { sel: (_k, id) => ({ teks: id === 'm1' ? '80' : '', terkunci: true }), tertunda: [], mengirim: false };
    const butir = (tugas) => teksPohon(renderDangkal(m.rincian.default, {
      kolom: { id: 'a', kategori: tugas ? 'TUGAS_HARIAN' : 'PRAKTIK', tugas, maks: 100, nama: 'A' }, baris, isian,
      zona: 'Asia/Jakarta', semesterTerkunci: true, judulKelas: '', onTutup: () => {}, onLembar: () => {},
    }).render());
    assert.match(butir(true), /Sudah dinilai1 muridRata-rata/);
    assert.match(butir(false), /Sudah dinilai1 dari 3 murid/);
  });
});

describe('galat unduh PDF', () => {
  it('tampil di bawah judul halaman, bukan di atasnya', () => {
    globalThis.__uji = { useQuery: () => ({ data: { data: [kelas('o1')] } }) };
    globalThis.__galatUnduh = { pesan: 'PDF gagal disiapkan.' };
    try {
      const pohon = renderDangkal(m.halaman.default).render();
      assert.equal(cariSemua(pohon, (e) => e.props.role === 'alert').length, 0);
      const atas = cariNama(pohon, 'KelasNilai').props.kepala();
      const urutan = cariSemua(atas, (e, nama) => nama === 'Kepala' || e.props.role === 'alert').map((e) => e.props.role ?? 'kepala');
      assert.deepEqual(urutan, ['kepala', 'alert']);
    } finally {
      delete globalThis.__galatUnduh;
    }
  });
});

describe('bacaan roster Nilai', () => {
  it('disimpan sebentar per kelas; kategori yang dijawab 400 tidak diminta ulang saat kelas dibuka lagi', () => {
    let daftar = [];
    const lama = { response: { status: 400 } };
    globalThis.__uji = {
      queryClient: {
        removeQueries: () => {},
        getQueryState: (kunci) => (kunci[3] === 'TUGAS_PROYEK' ? { error: lama } : undefined),
      },
      useQueries: (queries) => { daftar = queries; return queries.map(() => ({ isError: false, data: undefined, refetch: () => {} })); },
    };
    renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1', pergiRef: { current: null } });
    assert.equal(daftar.length, 8);
    daftar.forEach((q) => assert.deepEqual([q.gcTime > 0, typeof q.staleTime], [true, 'function'], q.queryKey[3]));
    assert.deepEqual(daftar.filter((q) => q.retryOnMount === false).map((q) => q.queryKey[3]), ['TUGAS_PROYEK']);
  });

  it('fokus atau sambungan kembali tidak mengulang permintaan yang dijawab 400', () => {
    let daftar = [];
    globalThis.__uji = {
      queryClient: { removeQueries: () => {}, getQueryState: () => undefined },
      useQueries: (queries) => { daftar = queries; return queries.map(() => ({ isError: false, data: undefined, refetch: () => {} })); },
    };
    renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1', pergiRef: { current: null } });
    const kueri = (status) => ({ state: { error: status ? { response: { status } } : null } });
    for (const nama of ['refetchOnWindowFocus', 'refetchOnReconnect']) {
      assert.deepEqual([400, 500, 0].map((s) => daftar[0][nama](kueri(s))), [false, true, true], nama);
    }
  });
});
