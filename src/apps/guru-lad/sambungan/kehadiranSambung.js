// Rincian `perbedaan.kehadiran` dari GET sambungan (operasional.MD 28.5.1, backend f6eada7): apa yang terjadi pada
// setiap isian guru bila disetujui. Tanpa React supaya aturannya teruji dengan `node --test`.
//
// Aturan yang dijaga: tidak ada isian guru yang diganti atau hilang tanpa ikut pada pratinjau yang disetujui.
// `isian_guru` tidak pernah dipotong: jumlah per kelompok selalu tampil, setiap baris terjangkau lewat halaman, dan
// kalimat persetujuan menyebut jumlah yang diganti. Guru tidak diwajibkan membuka semua halaman (28.5.1).

import { tanggalPanjang } from '../kehadiran/kehadiran.js';

export const BARIS_PER_HALAMAN = 100;
/** Batas `perubahan` (28.5.1). Hitungan `jumlah` tetap penuh. */
const MAKS_PERUBAHAN = 200;

/**
 * Kalimat yang bergantung pada keputusan pemilik (K3-1 sampai K3-7 pada 28.5.1, diputuskan 1 Desember 2026, beserta
 * lanjutan K3-2: isian pada hari yang baru menjadi Libur sesudah tersambung tidak dihapus otomatis). Bila keputusannya
 * berubah, kalimatnya diubah di sini. Di luar berkas ini: K3-6 juga menentukan tombol hapus isian guru pada tab Kehadiran.
 */
export const KALIMAT_KEPUTUSAN = {
  // K3-1, K3-2, dan K3-6: isian yang disimpan pada pertemuan Abseninaja, termasuk saat belum ada padanan atau Libur.
  tertunda: 'Isian ini disimpan sekarang, tetapi akan diganti tanpa persetujuan lagi begitu Abseninaja punya absensinya. '
    + 'Selama tersambung isian ini tidak dapat diubah, tetapi dapat dihapus per sel di tab Kehadiran.',
  // K3-4 dan K3-6.
  tetap: 'Isian ini tidak diganti. Selama tersambung isian ini tidak dapat diubah, tetapi dapat dihapus per sel di tab '
    + 'Kehadiran; pada pertemuan buatan guru isinya juga ikut terhapus bila pertemuannya dihapus.',
  // K3-3.
  pertemuanBuatanGuru: 'Pertemuan buatan guru: tetap ada dan tidak digabung dengan absensi Abseninaja, juga bila tanggalnya '
    + 'sama. Rekap kehadiran menghitung keduanya sampai pertemuan buatan guru dihapus, yang dapat dilakukan sesudah tersambung.',
  // K3-2 dan K3-5: isian yang nilainya sama, sesudah menjadi salinan.
  disamakan: 'Nilainya sama dengan Abseninaja. Sesudah disetujui isian ini mengikuti Abseninaja, dan ikut terhapus kelak bila '
    + 'absensinya dihapus atau diliburkan di sana.',
  // Alasan yang belum dikenal web (28.5.1), menurut `dapat_diganti_kelak`.
  alasanLainKelak: 'sekarang disimpan, dapat diganti kelak',
  alasanLainTetap: 'tidak diganti',
  // Jenis yang belum dikenal web, pada isian guru maupun perubahan lain.
  jenisLain: 'akan berubah saat disetujui',
  // Keterbatasan pada 28.5.1: sel yang dikosongkan guru tampil sebagai `ditambah`.
  selDikosongkan: 'Sel yang dikosongkan selama kelas terputus tidak dapat dibedakan dari sel yang belum pernah diisi: isinya '
    + 'kembali dan terhitung ditambahkan.',
  // K3-4: isian tersimpan milik murid yang diberi `keluar_pada`.
  muridKeluar: 'isian milik murid yang keluar tetap disimpan, tetapi murid itu tidak ikut rekap dan evaluasi. Barisnya '
    + 'bertanda "murid keluar".',
  barisMuridKeluar: 'murid keluar, tidak ikut rekap dan evaluasi',
  // K3-3: pada daftar tanggal bentrok.
  bentrok: 'Menyetujui tidak menghapus atau mengubah pertemuan buatan guru maupun isiannya. Sesudah tersambung kedua '
    + 'pertemuan ada dan keduanya dihitung rekap dan evaluasi sampai pertemuan buatan guru dihapus.',
  // K3-1, K3-2, dan K3-4: daftar "Yang tidak berubah" pada layar persetujuan. `Rinci` untuk server berincian.
  tanpaPadanan: 'Isian kehadiran guru yang tidak punya padanan di Abseninaja: tidak dihapus dan tidak diubah saat disetujui.',
  tanpaPadananRinci: 'Isian kehadiran guru yang tidak punya padanan di Abseninaja: tidak dihapus dan tidak diubah saat '
    + 'disetujui, kecuali pada hari yang di Abseninaja Libur.',
  // K3-2: isian pada sel yang di Abseninaja Libur, saat sambung kembali disetujui.
  dihapus: 'Isian guru berikut hilang saat disetujui karena hari itu Libur di Abseninaja, dan tidak dapat dikembalikan dari sini.',
  // K3-2, K3-3, dan K3-5: mengapa sebuah kelas menunggu persetujuan (keterangan sinkron). `Rinci` untuk server yang
  // menyalin kehadiran.
  alasanMenunggu: 'berbeda dengan Abseninaja atau punya isian kehadiran manual yang dapat diganti',
  alasanMenungguRinci: 'berbeda dengan Abseninaja, punya isian kehadiran manual yang akan dihapus atau dapat diganti, atau '
    + 'punya pertemuan yang bentrok tanggal',
  // K3-6: penutup layar persetujuan. `Rinci` untuk server berincian, yang menerima penghapusan isian guru.
  sesudahTersambung: 'Sesudah tersambung, nama kelas, daftar murid, dan kehadiran mengikuti Abseninaja. Ketiganya hanya dapat '
    + 'dilihat di sini; kaitan lingkup materi pada pertemuan tetap dapat diubah. Isian kehadiran yang belum disimpan dibuang.',
  sesudahTersambungRinci: 'Sesudah tersambung, nama kelas, daftar murid, dan kehadiran mengikuti Abseninaja. Ketiganya hanya '
    + 'dapat dilihat di sini, kecuali isian kehadiran manual atau impor yang disimpan dapat dihapus per sel; kaitan lingkup '
    + 'materi pada pertemuan tetap dapat diubah. Isian kehadiran yang belum disimpan dibuang.',
  // K3-1 dan K3-2: petunjuk tab Kehadiran kelas yang tersambung.
  isianManualTersambung: 'Isian manual yang tersisa diganti sendiri begitu Abseninaja punya absensinya, kecuali pada pertemuan buatan guru.',
  // K3-6 dan lanjutan K3-2: petunjuk yang sama bila isian guru dapat dihapus. Tidak menjanjikan penghapusan otomatis.
  isianManualDapatDihapus: 'Isian manual yang tersisa diganti sendiri begitu Abseninaja punya absensinya, kecuali pada pertemuan '
    + 'buatan guru. Hari yang di Abseninaja menjadi Libur tidak menghapusnya sendiri. Isian manual atau impor dapat dihapus '
    + 'lewat tombol tempat sampah pada selnya, atau tombol Delete saat sel dipilih.',
  // K3-6: konfirmasi hapus satu isian guru.
  akibatHapusIsian: 'Sel menjadi belum dicatat dan tidak dihitung rekap. Isian tidak dapat dibuat atau diubah lagi di sini. '
    + 'Bila Abseninaja punya absensi untuk sel ini, pada pembaruan berikutnya sel ini diisi dari sana.',
};

const NAMA_KODE = {
  H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alpa',
};
const namaKode = (kode) => NAMA_KODE[kode] ?? String(kode ?? 'kosong');

const ALASAN = {
  BELUM_ADA_DI_ABSENIN: 'belum ada absensi mapelnya',
  STATUS_LIBUR: 'absensi mapelnya Libur',
  STATUS_TIDAK_DIKENAL: 'status absensi mapelnya tidak dikenal',
  PERTEMUAN_BUATAN_GURU: 'pertemuan buatan guru',
  MURID_BUATAN_GURU: 'murid buatan guru',
};

const KELOMPOK = [
  {
    kunci: 'ditimpa',
    judul: 'Diganti nilai Abseninaja',
    severity: 'warning',
    keterangan: 'Isian guru berikut diganti sesudah disetujui dan tidak dapat dikembalikan dari sini.',
  },
  {
    kunci: 'disamakan',
    judul: 'Mulai mengikuti Abseninaja',
    severity: 'info',
    keterangan: KALIMAT_KEPUTUSAN.disamakan,
  },
  {
    kunci: 'dihapus', judul: 'Dihapus karena Libur di Abseninaja', severity: 'error', keterangan: KALIMAT_KEPUTUSAN.dihapus,
  },
  {
    kunci: 'tertunda', judul: 'Disimpan, dapat diganti kelak', severity: 'warning', keterangan: KALIMAT_KEPUTUSAN.tertunda,
  },
  {
    kunci: 'tetap', judul: 'Disimpan sebagai isian manual', severity: 'info', keterangan: KALIMAT_KEPUTUSAN.tetap,
  },
  {
    kunci: 'lainnya',
    judul: 'Akan berubah saat disetujui',
    severity: 'warning',
    keterangan: 'Aplikasi web ini belum mengenal rincian perlakuan isian berikut. Periksa nilainya sebelum menyetujui.',
  },
];

const kelompokIsian = (b) => {
  if (b.jenis === 'ditimpa' || b.jenis === 'disamakan' || b.jenis === 'dihapus') return b.jenis;
  if (b.jenis === 'dipertahankan') return b.dapat_diganti_kelak ? 'tertunda' : 'tetap';
  return 'lainnya';
};

const teksMurid = (m) => (m.nis ? `${m.nama} (NISN ${m.nis})` : String(m.nama ?? 'Murid tanpa nama'));

const jam = (teks) => String(teks).replace(':', '.');

const namaPertemuan = (p) => (p.nomor ? `P${p.nomor}` : 'pertemuan baru');

const waktuPertemuan = (p) => (p.jam_mulai && p.jam_selesai ? `, ${jam(p.jam_mulai)} sampai ${jam(p.jam_selesai)}` : '');

function teksPertemuan(p) {
  const nama = p.buatan_guru ? `${namaPertemuan(p)} buatan guru` : namaPertemuan(p);
  return `${nama}, ${tanggalPanjang(p.tanggal)}${waktuPertemuan(p)}`;
}

/** Tanggal pertemuan sesudah persetujuan diterapkan. */
const tanggalBerlaku = (p) => String(p.tanggal_baru ?? p.tanggal);

/** Urutan tampil: tanggal sekarang, jam (tanpa jam paling akhir), lalu nomor; `pertemuan[]` sendiri tidak berurutan. */
const bandingPertemuan = (a, b) => (
  String(a.tanggal).localeCompare(String(b.tanggal))
  || String(a.jam_mulai ?? '99:99').localeCompare(String(b.jam_mulai ?? '99:99'))
  || (a.nomor ?? Number.MAX_SAFE_INTEGER) - (b.nomor ?? Number.MAX_SAFE_INTEGER)
);

function sisiBentrok(p) {
  const asal = p.buatan_guru ? 'buatan guru' : 'dari Abseninaja';
  const pindah = p.tanggal_baru && p.tanggal_baru !== p.tanggal ? ` (tanggal sekarang ${tanggalPanjang(p.tanggal)})` : '';
  return `${namaPertemuan(p)} ${asal}${waktuPertemuan(p)}${pindah}`;
}

/**
 * Daftar pertemuan yang dipulihkan, dibuat, dan bentrok, disaring dari seluruh `pertemuan[]` karena dapat tidak dirujuk
 * baris mana pun (28.5.1). Bentrok satu baris per tanggal, sisi Abseninaja lebih dulu.
 */
function daftarPertemuan(pertemuan) {
  const urut = pertemuan.filter(Boolean).sort(bandingPertemuan);
  const bernomor = (daftar) => daftar.map((teks, i) => ({ kunci: i, teks }));
  const perTanggal = new Map();
  urut.filter((p) => p.bentrok_tanggal).forEach((p) => {
    const t = tanggalBerlaku(p);
    if (!perTanggal.has(t)) perTanggal.set(t, []);
    perTanggal.get(t).push(p);
  });
  return {
    tanggalDipulihkan: bernomor(urut.filter((p) => p.tanggal_baru).map((p) => (
      `${p.nomor ? `P${p.nomor}` : 'Pertemuan'}: ${tanggalPanjang(p.tanggal)} kembali menjadi ${tanggalPanjang(p.tanggal_baru)}`
    ))),
    pertemuanDibuat: bernomor(urut.filter((p) => p.pertemuan_id === null && !p.buatan_guru).map((p) => (
      `${tanggalPanjang(p.tanggal)}${waktuPertemuan(p)}`
    ))),
    bentrok: [...perTanggal.keys()].sort().map((t) => ({
      kunci: t,
      teks: `${tanggalPanjang(t)}: ${[...perTanggal.get(t)].sort((a, b) => Number(a.buatan_guru) - Number(b.buatan_guru))
        .map(sisiBentrok).join('; ')}`,
    })),
  };
}

function nasibIsian(b) {
  if (b.jenis === 'ditimpa') return `${namaKode(b.lad)} menjadi ${namaKode(b.absenin)}`;
  if (b.jenis === 'disamakan') return `tetap ${namaKode(b.lad)}`;
  if (b.jenis === 'dihapus') return `${namaKode(b.lad)} dihapus`;
  if (b.jenis === 'dipertahankan') {
    const umum = b.dapat_diganti_kelak ? KALIMAT_KEPUTUSAN.alasanLainKelak : KALIMAT_KEPUTUSAN.alasanLainTetap;
    return `${namaKode(b.lad)} disimpan (${Object.hasOwn(ALASAN, b.alasan) ? ALASAN[b.alasan] : umum})`;
  }
  const absenin = b.absenin ? ` (menurut Abseninaja ${namaKode(b.absenin)})` : '';
  return `${namaKode(b.lad)} ${KALIMAT_KEPUTUSAN.jenisLain}${absenin}`;
}

function nasibPerubahan(b) {
  if (b.jenis === 'ditambah') return `${namaKode(b.absenin)} ditambahkan`;
  if (b.jenis === 'salinan_dihapus') return `${namaKode(b.lad)} dihapus`;
  if (b.jenis === 'salinan_diubah') return `${namaKode(b.lad)} menjadi ${namaKode(b.absenin)}`;
  return KALIMAT_KEPUTUSAN.jenisLain;
}

const JUMLAH_PERUBAHAN = [
  ['ditambah', 'isian ditambahkan'],
  ['salinan_diubah', 'salinan Abseninaja diperbarui'],
  ['salinan_dihapus', 'salinan dihapus karena tidak ada di Abseninaja'],
];

/** Hitungan tiap kelompok pada layar persetujuan, selalu dari `jumlah` (28.5.1). Kunci lain pada `jumlah` diabaikan. */
const HITUNGAN = [
  ['Isian guru', [
    ['ditimpa', 'Diganti'], ['disamakan', 'Mulai mengikuti Abseninaja'], ['dihapus', 'Dihapus'], ['dipertahankan', 'Disimpan'],
  ]],
  ['Catatan Abseninaja', [['ditambah', 'Ditambahkan'], ['salinan_diubah', 'Salinan diperbarui'], ['salinan_dihapus', 'Salinan dihapus']]],
  ['Pertemuan', [['tanggal_dipulihkan', 'Tanggal dipulihkan'], ['pertemuan_dibuat', 'Dibuat'], ['pertemuan_bentrok', 'Bentrok tanggal']]],
];

const hitung = (jumlah, kunci) => Number(jumlah?.[kunci]) || 0;

const TANPA_RINCIAN = 'Server belum mengirim rincian isian kehadiran yang akan diganti, jadi sambung kembali belum dapat disetujui di sini.';
const TIDAK_LENGKAP = 'Daftar isian guru atau pertemuan dari server tidak lengkap, jadi sambung kembali belum dapat disetujui di sini. '
  + 'Tutup layar ini lalu buka lagi.';
const PERSETUJUAN = 'Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja.';

/** Isi tiap indeks dihitung sekali: puluhan ribu baris merujuk murid dan pertemuan yang sama. */
const sekaliPerIndeks = (daftar, bentuk) => {
  const hasil = [];
  return (i) => {
    if (hasil[i] === undefined) hasil[i] = daftar[i] ? bentuk(daftar[i]) : null;
    return hasil[i];
  };
};

/**
 * `perbedaan.kehadiran` menjadi isi layar. `tertahan` berisi kalimat bila persetujuan tidak boleh ditawarkan karena
 * isian guru atau pertemuan yang terdampak tidak dapat ditampilkan seluruhnya. Server berincian mengirim `jumlah`, yang menjadi sumber
 * semua angka (`hitungan`); `diisi` dan `diubah` hanya dipakai untuk server tanpa rincian (`ringkasAngka`).
 */
export function ringkasKehadiran(kehadiran, { keluar = new Set() } = {}) {
  const diisi = kehadiran?.diisi ?? 0;
  const diubah = kehadiran?.diubah ?? 0;
  const jumlah = kehadiran?.jumlah;
  const kosongan = {
    kelompok: [], tanggalDipulihkan: [], pertemuanDibuat: [], bentrok: [], lain: null, ringkasAngka: null, jumlah: null, hitungan: null, tertahan: null,
    muridKeluar: null, kosong: false,
  };

  if (!jumlah) {
    if (diisi === 0 && diubah === 0) return { ...kosongan, kosong: true };
    const bagian = [
      diisi > 0 ? `${diisi} isian kehadiran ditambahkan dari Abseninaja` : null,
      diubah > 0 ? `${diubah}${diisi > 0 ? '' : ' isian kehadiran'} diganti` : null,
    ].filter(Boolean);
    return { ...kosongan, ringkasAngka: `${bagian.join(' dan ')}.`, tertahan: diubah > 0 ? TANPA_RINCIAN : null };
  }

  const murid = kehadiran.murid ?? [];
  const pertemuan = kehadiran.pertemuan ?? [];
  const labelMurid = sekaliPerIndeks(murid, teksMurid);
  const labelPertemuan = sekaliPerIndeks(pertemuan, teksPertemuan);
  const baris = (b, i, nasib) => {
    if (!b) return null;
    const m = labelMurid(b.murid);
    const p = labelPertemuan(b.pertemuan);
    return m && p ? { kunci: i, teks: `${m} · ${p}: ${nasib(b)}` } : null;
  };

  const perKelompok = new Map(KELOMPOK.map((k) => [k.kunci, []]));
  let terbaca = 0;
  let milikKeluar = 0;
  (kehadiran.isian_guru ?? []).forEach((b, i) => {
    const hasil = baris(b, i, nasibIsian);
    if (!hasil) return;
    terbaca += 1;
    // Murid buatan guru selalu diberi `keluar_pada` (K3-4), juga bila daftar muridnya tidak memuatnya.
    if (b.jenis === 'dipertahankan' && (b.alasan === 'MURID_BUATAN_GURU' || keluar.has(murid[b.murid].siswa_id))) {
      hasil.teks = `${hasil.teks}; ${KALIMAT_KEPUTUSAN.barisMuridKeluar}`;
      milikKeluar += 1;
    }
    perKelompok.get(kelompokIsian(b)).push(hasil);
  });
  const daftar = daftarPertemuan(pertemuan);
  // Setiap kelompok dan daftar pertemuan diperiksa sendiri terhadap hitungannya; kelompok lain tidak menutupi kekurangan.
  const tampil = {
    ditimpa: perKelompok.get('ditimpa').length,
    disamakan: perKelompok.get('disamakan').length,
    dihapus: perKelompok.get('dihapus').length,
    dipertahankan: perKelompok.get('tertunda').length + perKelompok.get('tetap').length,
    tanggal_dipulihkan: daftar.tanggalDipulihkan.length,
    pertemuan_dibuat: daftar.pertemuanDibuat.length,
    pertemuan_bentrok: pertemuan.filter((p) => p?.bentrok_tanggal && p.buatan_guru).length,
  };
  const lengkap = Array.isArray(kehadiran.isian_guru) && terbaca === kehadiran.isian_guru.length
    && Object.entries(tampil).every(([kunci, n]) => n >= hitung(jumlah, kunci));

  const total = JUMLAH_PERUBAHAN.reduce((n, [kunci]) => n + hitung(jumlah, kunci), 0);
  const semuaPerubahan = Array.isArray(kehadiran.perubahan) ? kehadiran.perubahan : [];
  const barisLain = semuaPerubahan.slice(0, MAKS_PERUBAHAN).map((b, i) => baris(b, i, nasibPerubahan)).filter(Boolean);
  // Baris `perubahan[]` dengan `jenis` yang belum dikenal tetap ditampilkan walau ketiga hitungan lama nol (28.5.1, "Nilai baru").
  const banyakPerubahan = Math.max(total, semuaPerubahan.length);
  const lain = banyakPerubahan === 0 ? null : {
    ringkasan: total > 0
      ? `${JUMLAH_PERUBAHAN.filter(([kunci]) => jumlah[kunci] > 0).map(([kunci, teks]) => `${jumlah[kunci]} ${teks}`).join(', ')}.`
      : `Ada perubahan kehadiran yang ${KALIMAT_KEPUTUSAN.jenisLain}.`,
    baris: barisLain,
    dikosongkan: hitung(jumlah, 'ditambah') > 0 ? KALIMAT_KEPUTUSAN.selDikosongkan : null,
    terpotong: barisLain.length < banyakPerubahan
      ? `Menampilkan ${barisLain.length} dari ${banyakPerubahan} perubahan; menyetujui berarti menerapkan semuanya.`
      : null,
  };

  const kelompok = KELOMPOK.map((k) => ({ ...k, baris: perKelompok.get(k.kunci) })).filter((k) => k.baris.length > 0);
  return {
    ...kosongan,
    kelompok,
    muridKeluar: milikKeluar > 0 ? `${milikKeluar} ${KALIMAT_KEPUTUSAN.muridKeluar}` : null,
    ...daftar,
    lain,
    jumlah,
    hitungan: HITUNGAN.map(([judul, butir]) => ({ judul, butir: butir.map(([kunci, teks]) => `${teks}: ${hitung(jumlah, kunci)}`) })),
    tertahan: lengkap ? null : TIDAK_LENGKAP,
    kosong: lengkap && kelompok.length === 0 && !lain && Object.values(daftar).every((d) => d.length === 0)
      && HITUNGAN.every(([, butir]) => butir.every(([kunci]) => hitung(jumlah, kunci) === 0)),
  };
}

/**
 * Kalimat pada centang persetujuan: berapa isian guru yang diganti dan dihapus, dan yang nasibnya masih dapat berubah. Persetujuan
 * yang ditahan tidak menyebut angka, karena daftarnya tidak dapat dipercaya.
 */
export function labelPersetujuan(ringkas) {
  if (ringkas.tertahan) return PERSETUJUAN;
  const banyak = (kunci) => ringkas.kelompok.find((k) => k.kunci === kunci)?.baris.length ?? 0;
  const diganti = hitung(ringkas.jumlah, 'ditimpa');
  const dihapus = hitung(ringkas.jumlah, 'dihapus');
  const [tertunda, lainnya] = ['tertunda', 'lainnya'].map(banyak);
  return [
    PERSETUJUAN,
    `Isian kehadiran guru yang diganti: ${diganti}${diganti > 0 ? ', tidak dapat dikembalikan' : ''}.`,
    dihapus > 0 ? `Isian kehadiran guru yang dihapus karena hari itu Libur di Abseninaja: ${dihapus}, tidak dapat dikembalikan.` : null,
    tertunda > 0 ? `Disimpan tetapi dapat diganti kelak tanpa persetujuan lagi: ${tertunda}.` : null,
    lainnya > 0 ? `Isian guru lain yang ${KALIMAT_KEPUTUSAN.jenisLain}: ${lainnya}.` : null,
  ].filter(Boolean).join(' ');
}

/**
 * Potongan satu halaman dari `total` baris: `awal` sampai sebelum `akhir`. `nomor` di luar rentang atau bukan bilangan
 * dijepit ke halaman yang ada.
 */
export function potongHalaman(total, nomor, per = BARIS_PER_HALAMAN) {
  const jumlahHalaman = Math.max(1, Math.ceil(total / per));
  const kini = Math.min(Math.max(Math.trunc(Number(nomor)) || 1, 1), jumlahHalaman);
  const awal = (kini - 1) * per;
  return {
    nomor: kini, jumlahHalaman, awal, akhir: Math.min(awal + per, total),
  };
}
