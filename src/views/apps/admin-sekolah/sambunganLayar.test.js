// Uji sambungan layar: memastikan layar benar-benar memakai keputusan murni yang sudah diuji.
// Komponen .jsx tidak dapat dirender di `node --test` tanpa dependensi baru, jadi uji ini membaca
// sumber layar dan memeriksa sambungannya (pola yang sama dengan uji tipografi dan landing).
// Uji ini membunuh mutan M3, M6, dan M8 dari laporan review ulang G1.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const baca = (relatif) => readFileSync(path.join(AKAR, relatif), 'utf8');

/** Seluruh potongan `nama(...)` dengan tanda kurung seimbang. */
const blokPanggilan = (sumber, nama) => {
  const hasil = [];
  let dari = 0;
  for (;;) {
    const awal = sumber.indexOf(`${nama}(`, dari);
    if (awal === -1) return hasil;
    let kedalaman = 0;
    let i = awal + nama.length;
    for (; i < sumber.length; i += 1) {
      if (sumber[i] === '(') kedalaman += 1;
      else if (sumber[i] === ')') {
        kedalaman -= 1;
        if (kedalaman === 0) break;
      }
    }
    hasil.push(sumber.slice(awal, i + 1));
    dari = i + 1;
  }
};

const semuaJsx = (dir) =>
  readdirSync(path.join(AKAR, dir)).flatMap((nama) => {
    const rel = path.join(dir, nama);
    if (statSync(path.join(AKAR, rel)).isDirectory()) return semuaJsx(rel);
    return nama.endsWith('.jsx') ? [rel] : [];
  });

// Dua belas layar hapus paket A (G1-A). Daftar eksplisit agar menghapus impor pun ketahuan.
const LAYAR_HAPUS = [
  'data-guru/PegawaiGuruList.jsx',
  'data-siswa/SiswaList.jsx',
  'data-staf/PegawaiStafList.jsx',
  'data-wali-siswa/WaliSiswaList.jsx',
  'ekskul/EkskulList.jsx',
  'kelas/KelasList.jsx',
  'status-kehadiran/StatusKehadiranList.jsx',
  'tingkat/TingkatList.jsx',
  'user-admin/UserAdminList.jsx',
  'user-guru/UserGuruList.jsx',
  'user-siswa/UserSiswaList.jsx',
  'user-staf/UserStafList.jsx',
];

describe('mutasi hapus memakai OPSI_MUTASI_HAPUS (mutan M8)', () => {
  it('daftar layar hapus paket A lengkap', () => {
    const memakai = semuaJsx('src/views/apps/admin-sekolah')
      .filter((f) => baca(f).includes('OPSI_MUTASI_HAPUS'))
      .map((f) => path.relative('src/views/apps/admin-sekolah', f))
      .sort();
    assert.deepEqual(memakai, [...LAYAR_HAPUS].sort());
  });

  for (const nama of LAYAR_HAPUS) {
    it(`${nama}: setiap useMutation yang menghapus menyebar OPSI_MUTASI_HAPUS`, () => {
      const kode = baca(path.join('src/views/apps/admin-sekolah', nama));
      const blokHapus = blokPanggilan(kode, 'useMutation').filter((b) =>
        b.includes('axiosInstance.delete(')
      );
      assert.ok(blokHapus.length > 0, 'axiosInstance.delete harus berada di dalam useMutation');
      for (const blok of blokHapus) {
        assert.match(blok, /^useMutation\(\{\s*\.\.\.OPSI_MUTASI_HAPUS,/);
      }
    });
  }
});

const LAYAR_EDIT = [
  {
    berkas: 'src/views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaEdit.jsx',
    sumber: 'PrestasiSiswa',
    isi: 'IsiPrestasiSiswaEdit',
  },
  {
    berkas: 'src/views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahEdit.jsx',
    sumber: 'PrestasiMadrasah',
    isi: 'IsiPrestasiMadrasahEdit',
  },
  {
    berkas: 'src/views/apps/admin-sekolah/ekskul/EkskulEdit.jsx',
    sumber: 'ekskul',
    isi: 'IsiEkskulEdit',
  },
];

describe('layar edit mengisi form dari potret data segar (H-1, M-1, mutan M3)', () => {
  it('usePotretFormEdit selalu mengambil ulang detail saat dipasang, membuang potret saat id berganti, dan menunggu simpanan berjalan', () => {
    const kode = baca('src/components/berkas/usePotretFormEdit.js');
    // Sesudah keempat opsi ini hanya boleh ada `retry` opsional (dijaga `usePotretFormEdit.test.js`).
    assert.match(kode, /useQuery\(\{\s*queryKey, queryFn, refetchOnMount: 'always', staleTime: 0,/);
    assert.ok(kode.includes('useIsMutating({ mutationKey })'));
    assert.ok(kode.includes('keadaanRef.current = keadaan;'));
    assert.ok(kode.includes('setIdGagalPotret(keadaan.potretGagal ? keadaan.idBatas : null);'));
    assert.ok(kode.includes("if (aksi === 'ambil') {"));
    assert.ok(kode.includes('setPotret({ id: keadaan.idPotret, versi: keadaan.versiPotret, data });'));
    assert.ok(kode.includes("} else if (aksi === 'buang') {"));
    assert.ok(kode.includes('setPotret(null);'));
    assert.ok(kode.includes("} else if (aksi === 'muatUlang') {"));
    assert.ok(kode.includes('const idNormal = normalkanIdPotret(id);'));
    assert.ok(kode.includes('gagalPotret,'));
  });

  for (const { berkas, sumber, isi } of LAYAR_EDIT) {
    const kode = baca(berkas);
    const nama = path.basename(berkas);

    it(`${nama}: kueri detail hanya lewat usePotretFormEdit dengan kunci simpan yang sama dengan mutasinya`, () => {
      const [potret] = blokPanggilan(kode, 'usePotretFormEdit');
      assert.ok(potret, 'usePotretFormEdit wajib dipakai');
      assert.ok(potret.includes(`mutationKey: kunciSimpanEdit("${sumber}", id)`));
      const mutasi = blokPanggilan(kode, 'useMutation');
      assert.equal(mutasi.length, 1);
      assert.ok(mutasi[0].includes(`mutationKey: kunciSimpanEdit("${sumber}", id)`));
      // Tidak ada kueri detail kedua yang bisa menyajikan cache lama ke isi form.
      for (const kueri of blokPanggilan(kode, 'useQuery')) {
        assert.ok(!kueri.includes(`["${sumber}", id]`), 'kueri detail tidak boleh dibaca langsung');
      }
      assert.ok(!/harusInisialisasiFormEdit|idTerinisialisasiRef/.test(kode));
    });

    it(`${nama}: isi form dipasang ulang per id dan versi potret, nilai awalnya hanya dari potret`, () => {
      assert.ok(kode.includes(`<${isi} key={\`\${potret.id}-\${potret.versi}\`} id={id} awal={potret.data} />`));
      assert.ok(kode.includes('<TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />'));
      // Tidak ada efek yang menyalin data server ke state form.
      for (const efek of blokPanggilan(kode, 'useEffect')) {
        assert.ok(!/set(PrestasiData|EkskulData)\(/.test(efek), 'state form tidak boleh diisi dari efek');
      }
    });

    it(`${nama}: kunci tombol dan isian dari turunkanKunciKirim (M-3)`, () => {
      assert.ok(kode.includes('const kunci = turunkanKunciKirim({ mutasi: mutation, galatUnggah });'));
      assert.ok(kode.includes('if (kunci.tombolSimpanTerkunci'));
      assert.ok(kode.includes('isSubmitting={kunci.prosesAtauSelesai}'));
      assert.ok(kode.includes('isianTerkunci={kunci.isianTerkunci}'));
      assert.ok(kode.includes('disabledSubmit={kunci.terkunciHasilTidakPasti}'));
      const penjagaIsian = kode.match(/if \(kunci\.isianTerkunci\) return;/g) || [];
      assert.ok(penjagaIsian.length >= 2, 'setiap pengubah isian dijaga');
    });
  }

  it('PrestasiSiswaEdit: anggotaAwal dan berkas dari potret yang sama dengan isian', () => {
    const kode = baca(LAYAR_EDIT[0].berkas);
    assert.ok(kode.includes('const anggotaAwal = Array.isArray(awal.anggota) ? awal.anggota : ANGGOTA_KOSONG;'));
    assert.ok(kode.includes('const berkasSertifikat = awal.berkas ?? null;'));
    assert.ok(kode.includes('useState(() => ({ ...awal }))'));
  });

  it('EkskulEdit: pembina awal dari detail, bukan dari dropdown guru (M-1), dan ganti logo menjaga hasilTidakPasti (L-3)', () => {
    const kode = baca(LAYAR_EDIT[2].berkas);
    assert.ok(kode.includes('pembinaTerpilih: susunPembinaAwal(awal),'));
    assert.ok(kode.includes('pembina_ids: idPembinaUntukKirim(ekskulData.pembinaTerpilih),'));
    assert.ok(!/pegawaiOptions\.filter/.test(kode));
    const awalLogo = kode.indexOf('const handleLogoChange =');
    const akhirLogo = kode.indexOf('return (', awalLogo);
    const blokLogo = kode.slice(awalLogo, akhirLogo);
    assert.ok(blokLogo.includes('setGalatUnggah((prev) => (prev?.hasilTidakPasti ? prev : null));'));
    assert.ok(!blokLogo.includes('setGalatUnggah(null)'));
    const form = baca('src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm.jsx');
    assert.ok(form.includes('if (isLoading) {'), 'dropdown guru tidak boleh menahan form');
    assert.ok(form.includes('isOptionEqualToValue={samaPembina}'));
  });

  it('form edit meneruskan isianTerkunci ke setiap isian', () => {
    const daftar = [
      ['src/apps/admin-sekolah/prestasi-siswa/Edit/PrestasiSiswaEditForm.jsx', 15],
      ['src/apps/admin-sekolah/prestasi-madrasah/Edit/PrestasiMadrasahEditForm.jsx', 12],
      ['src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm.jsx', 4],
    ];
    for (const [berkas, jumlah] of daftar) {
      const kode = baca(berkas);
      const terkunci = (kode.match(/disabled=\{isianTerkunci\}/g) || []).length;
      assert.equal(terkunci, jumlah, berkas);
      const pengubah = (kode.match(/onChange=\{/g) || []).length;
      assert.ok(terkunci >= pengubah, `${berkas}: ${pengubah} isian, ${terkunci} terkunci`);
    }
  });
});

describe('form tambah memakai turunkanKunciKirim dan mengunci isian saat kirim (mutan M6, M-C)', () => {
  const DAFTAR_TAMBAH = [
    ['src/apps/admin-sekolah/ekskul/Add/EkskulForm.jsx', 4, 3],
    ['src/apps/admin-sekolah/prestasi-siswa/Add/PrestasiSiswaForm.jsx', 15, 5],
    ['src/apps/admin-sekolah/prestasi-madrasah/Add/PrestasiMadrasahForm.jsx', 12, 4],
  ];

  for (const [berkas, jumlahIsian, jumlahPengubah] of DAFTAR_TAMBAH) {
    it(`${path.basename(berkas)}: tombol dan seluruh isian terkunci selama proses dan sesudah berhasil`, () => {
      const kode = baca(berkas);
      assert.ok(kode.includes('} = turunkanKunciKirim({ mutasi: mutation, galatUnggah });'));
      assert.ok(kode.includes('prosesAtauSelesai: sedangMengirimAtauSelesai,'));
      assert.ok(kode.includes('isianTerkunci,'));
      assert.ok(kode.includes('if (tombolSimpanTerkunci) return;'));
      assert.ok(kode.includes('<SubmitButton isLoading={sedangMengirimAtauSelesai}>'));
      const terkunci = (kode.match(/disabled=\{isianTerkunci\}/g) || []).length;
      assert.equal(terkunci, jumlahIsian, berkas);
      const pengubah = (kode.match(/onChange=\{/g) || []).length;
      assert.ok(terkunci >= pengubah, `${berkas}: ${pengubah} isian, ${terkunci} terkunci`);
      const penjaga = (kode.match(/if \(isianTerkunci\) return;/g) || []).length;
      assert.equal(penjaga, jumlahPengubah, `${berkas}: semua pengubah isian wajib menolak saat terkunci`);
    });
  }
});

describe('semester: networkMode always dan kunci sesudah berhasil (L-c, L-d)', () => {
  for (const berkas of [
    'src/views/apps/admin-sekolah/semester-ajaran/SemesterAjaranEdit.jsx',
    'src/apps/admin-sekolah/semester-ajaran/Add/SemesterAjaranForm.jsx',
  ]) {
    it(path.basename(berkas), () => {
      const kode = baca(berkas);
      const [mutasi] = blokPanggilan(kode, 'useMutation');
      assert.match(mutasi, /^useMutation\(\{\s*\.\.\.OPSI_MUTASI_SEMESTER,/);
      assert.ok(kode.includes('sudahBerhasil: mutation.isSuccess,'));
      assert.equal((kode.match(/if \(terkunci\(\)\) return;/g) || []).length, 3);
      assert.ok(
        kode.includes('isSubmitting={tampilTerkunci}') ||
          kode.includes('<SubmitButton type="submit" isLoading={tampilTerkunci}>')
      );
    });
  }
});

describe('AlertStatusUnggah tidak memuat ulang seluruh halaman (L-a, L-f)', () => {
  it('tanpa window.location.reload dan pesan galat lewat pesanGalatMuatUlang', () => {
    const kode = baca('src/components/berkas/AlertStatusUnggah.jsx');
    assert.ok(!kode.includes('location.reload'));
    assert.ok(kode.includes('setGalatMuatUlang(pesanGalatMuatUlang(err));'));
    assert.ok(!/err\?\.message/.test(kode));
  });
});
