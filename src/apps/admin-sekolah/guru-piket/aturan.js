// Aturan murni layar guru piket dan guru pengganti admin sekolah. Tanpa React dan tanpa jaringan.
// Tanggal berupa 'YYYY-MM-DD' (hari kalender sekolah), jam 'HH:mm:ss' dari server.
import { formatTanggal, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { nilaiTingkat } from '../../agenda-akademik/aturanCakupan.js';

export const RENTANG_MAKS_HARI = 31;
export const MAKS_HARI_TUNJUK = 14;
export const MAKS_SESI = 12;
export const MAKS_CATATAN = 200;
export const MAKS_ALASAN = 300;
export const MIN_ALASAN = 5;

export const HARI = Object.freeze({
  1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Minggu',
});

export const LABEL_STATUS = Object.freeze({ DIKONFIRMASI: 'Dikonfirmasi', DIBATALKAN: 'Dibatalkan' });
export const LABEL_SEBAB_BATAL = Object.freeze({
  PIKET: 'Dibatalkan guru piket',
  ADMIN: 'Dibatalkan admin sekolah',
  WAKA: 'Dibatalkan Waka Kurikulum',
  DIGANTI_PILIHAN: 'Diganti dengan pilihan lain',
  JADWAL_BERUBAH: 'Jadwal pelajaran berubah',
});
export const LABEL_FASE = Object.freeze({
  MENUNGGU_JAM: 'Menunggu jam pelajaran',
  BERJALAN: 'Jam pelajaran berlangsung',
  TERISI: 'Sudah diisi',
  TIDAK_TERISI: 'Tidak diisi',
});
export const LABEL_PERAN = Object.freeze({ PIKET: 'Guru piket', ADMIN: 'Admin sekolah', WAKA: 'Waka Kurikulum' });

/** Label enum; nilai yang tidak dikenal tidak diterjemahkan sendiri. */
export const label = (peta, nilai) => (Object.hasOwn(peta, nilai ?? '') ? peta[nilai] : '-');
/** Untuk `peran_pemilih` dan `sebab_batal`: menurut kontrak, nilai yang tidak dikenal diperlakukan seperti ADMIN. */
export const labelPelaku = (peta, nilai) => (Object.hasOwn(peta, nilai ?? '') ? peta[nilai] : peta.ADMIN);

/**
 * Keadaan guru yang digantikan. `jenis_izin` pegawai yang terisi ("Izin" atau "Sakit") menang atas `alasan_jenis`;
 * tanpa itu BERHALANGAN berarti tanpa izin, dan IZIN berarti "Izin". Urutan ini sama di semua layar.
 */
export const labelAlasan = (alasanJenis, jenisIzin) => {
  if (jenisIzin) return jenisIzin === 'Sakit' ? 'Sakit' : 'Izin';
  if (alasanJenis === 'BERHALANGAN') return 'Tanpa izin (mendadak)';
  return alasanJenis === 'IZIN' ? 'Izin' : '-';
};

// Hanya menyatakan soal penunjukan: pengganti yang sudah ditunjuk bisa tidak tersedia (ditulis terpisah di atas daftar).
const TIDAK_PERLU = Object.freeze({
  judul: 'Tidak ada jam yang belum ditunjuk penggantinya',
  keterangan: 'Berlaku untuk jam guru yang izin atau sakit sampai 14 hari ke depan.',
});
const KOSONG_PERLU = Object.freeze({
  TIDAK_ADA_SEMESTER: Object.freeze({
    judul: 'Belum ada semester aktif',
    keterangan: 'Daftar ini terisi sesudah sekolah punya semester aktif.',
  }),
  LIBUR: Object.freeze({
    judul: 'Sekolah libur',
    keterangan: 'Semua tanggal dari hari ini sampai 14 hari ke depan libur.',
  }),
  TIDAK_PERLU,
});
/** Teks daftar "Perlu pengganti" yang kosong menurut `meta.alasan_kosong`; nilai lain memakai teks TIDAK_PERLU. */
export const teksKosongPerlu = (alasan) => (Object.hasOwn(KOSONG_PERLU, alasan ?? '') ? KOSONG_PERLU[alasan] : TIDAK_PERLU);

const POLA_YMD = /^\d{4}-\d{2}-\d{2}$/;
const SEHARI_MS = 86_400_000;
const keMs = (ymd) => Date.parse(`${ymd}T00:00:00Z`);

export const adalahYMD = (nilai) => (
  typeof nilai === 'string' && POLA_YMD.test(nilai) && !Number.isNaN(keMs(nilai))
  && new Date(keMs(nilai)).toISOString().startsWith(nilai)
);

export const tambahHari = (ymd, jumlah) => new Date(keMs(ymd) + jumlah * SEHARI_MS).toISOString().slice(0, 10);

/** 1 = Senin .. 7 = Minggu. */
export const hariIso = (ymd) => new Date(keMs(ymd)).getUTCDay() || 7;

/** '' bila rentang boleh dikirim; selain itu pesan untuk layar. Kedua ujung ikut dihitung. */
export function galatRentang(dari, sampai) {
  if (!adalahYMD(dari) || !adalahYMD(sampai)) return 'Isi tanggal awal dan tanggal akhir.';
  if (dari > sampai) return 'Tanggal awal tidak boleh sesudah tanggal akhir.';
  if (sampai > tambahHari(dari, RENTANG_MAKS_HARI - 1)) return `Rentang paling lama ${RENTANG_MAKS_HARI} hari.`;
  return '';
}

export const batasTunjuk = (hariIni) => ({ min: hariIni, max: tambahHari(hariIni, MAKS_HARI_TUNJUK) });

export function galatTanggalTunjuk(tanggal, hariIni) {
  if (!adalahYMD(tanggal)) return 'Pilih tanggal.';
  const { min, max } = batasTunjuk(hariIni);
  if (tanggal < min || tanggal > max) return `Pilih tanggal hari ini sampai ${MAKS_HARI_TUNJUK} hari ke depan.`;
  return '';
}

const bandingkanTeks = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'id');

/**
 * Jam satu guru pada satu tanggal, urut jam. `sesi` = `data[]` monitoring/sesi tanggal itu: server yang menilai kalender
 * (jadwal hari lain, jadwal khusus, libur). `baris` = jadwal guru itu, sumber jam per jam; jam yang tidak ada di sana
 * memakai keterangan sesinya, ditambah urutannya dalam blok (`bagian`) bila blok itu lebih dari satu jam. `pasti` = id
 * jam dari baris "Perlu pengganti".
 */
export function jamGuru(sesi, guruId, baris, pasti = []) {
  const jadwal = new Map((baris ?? []).filter((b) => b?.id).map((b) => [b.id, b]));
  const hasil = new Map();
  (sesi ?? []).filter((s) => s?.guru && Number(s.guru.pegawai_id) === Number(guruId)).forEach((s) => {
    (s.jadwal_ids ?? []).forEach((id, urut, ids) => hasil.set(id, jadwal.get(id) ?? {
      id, kelas: s.kelas?.nama, mata_pelajaran: s.mapel?.nama, waktu: `${s.jam_mulai} - ${s.jam_selesai}`,
      ...(ids.length > 1 && { bagian: `jam ${urut + 1} dari ${ids.length}` }),
    }));
  });
  pasti.filter((id) => jadwal.has(id)).forEach((id) => hasil.set(id, jadwal.get(id)));
  return [...hasil.values()].sort((a, b) => bandingkanTeks(a.waktu, b.waktu));
}

/** Baris guru yang punya id pegawai sah (`id`, cadangan `pegawai_id`); tanpa id tidak dapat dipilih. */
export const guruBerId = (daftar) => (daftar ?? []).flatMap((g) => {
  const id = Number(g?.id ?? g?.pegawai_id);
  return Number.isInteger(id) && id > 0 ? [{ ...g, id }] : [];
});

/** Menutup kalimat dengan titik, kecuali teksnya sudah berakhir titik (nama bergelar, mis. "S.Pd."). */
export const denganTitik = (teks) => (String(teks).trimEnd().endsWith('.') ? String(teks) : `${teks}.`);

/** "07:00:00 - 07:40:00" dari jadwal pelajaran ditampilkan tanpa detik. */
export const waktuJadwal = (nilai) => (
  typeof nilai === 'string' && nilai ? nilai.replace(/(\d{2}:\d{2}):\d{2}/g, '$1') : '-'
);

/**
 * Peta id jadwal -> nama pengganti, untuk penggantian aktif guru itu pada tanggal itu. Penggantian atas nama guru lain
 * (jadwalnya sudah berpindah guru) tidak dihitung: server menutupnya saat ada penunjukan baru.
 */
export function penggantiPerSesi(daftar, tanggal, guruAsalId) {
  const peta = new Map();
  (daftar ?? []).forEach((p) => {
    if (p?.status !== 'DIKONFIRMASI' || p.tanggal !== tanggal || Number(p.guru_asal?.pegawai_id) !== Number(guruAsalId)) return;
    (p.jadwal_ids ?? []).forEach((id) => peta.set(id, p.pengganti?.nama ?? '-'));
  });
  return peta;
}

/**
 * `berizin` dari server; wajib diisi hanya bila `false`. Belum diketahui (server lama): server yang memutuskan. Teks yang
 * diisi tetap harus memenuhi batas bawah, berizin atau tidak (server menolaknya).
 */
export function galatAlasan(berizin, alasan) {
  const teks = String(alasan ?? '').trim();
  if (teks.length > MAKS_ALASAN) return `Alasan paling banyak ${MAKS_ALASAN} karakter.`;
  if (teks.length >= MIN_ALASAN) return '';
  if (berizin === false) return `Alasan wajib diisi, ${MIN_ALASAN} sampai ${MAKS_ALASAN} karakter.`;
  return teks ? `Alasan paling sedikit ${MIN_ALASAN} karakter, atau dikosongkan.` : '';
}

const hanyaGalat = (galat) => Object.fromEntries(Object.entries(galat).filter(([, pesan]) => pesan));

export const validasiTunjuk = (isian, hariIni) => hanyaGalat({
  tanggal: galatTanggalTunjuk(isian.tanggal, hariIni),
  guru: isian.guruId ? '' : 'Pilih guru yang digantikan.',
  sesi: (isian.sesi.length === 0 && 'Pilih minimal satu jam pelajaran.')
    || (isian.sesi.length > MAKS_SESI && `Paling banyak ${MAKS_SESI} jam pelajaran.`) || '',
  pengganti: isian.penggantiId ? '' : 'Pilih guru pengganti.',
  alasan: galatAlasan(isian.berizin, isian.alasan),
});

/** Badan POST penggantian; jenis alasan ditentukan server. Server menolak kunci tak dikenal, jadi `alasan` kosong tidak ikut. */
export function badanTunjuk(isian) {
  const alasan = isian.alasan.trim();
  return {
    tanggal: isian.tanggal,
    jadwal_pelajaran_ids: [...isian.sesi],
    pengganti_pegawai_id: Number(isian.penggantiId),
    ...(alasan && { alasan }),
  };
}

export const validasiPiket = (isian, hariIni) => hanyaGalat({
  pegawai: isian.pegawaiId ? '' : 'Pilih guru.',
  hari: isian.jenis === 'mingguan' && !isian.hari ? 'Pilih hari.' : '',
  tanggal: (isian.jenis === 'tanggal' && !adalahYMD(isian.tanggal) && 'Pilih tanggal.')
    || (isian.jenis === 'tanggal' && isian.tanggal < hariIni && 'Tanggal sudah lewat.') || '',
  catatan: isian.catatan.trim().length > MAKS_CATATAN ? `Catatan paling banyak ${MAKS_CATATAN} karakter.` : '',
});

/** Tepat satu dari `hari_iso` atau `tanggal`. */
export function badanPiket(isian) {
  const catatan = isian.catatan.trim();
  return {
    pegawai_id: Number(isian.pegawaiId),
    ...(isian.jenis === 'mingguan' ? { hari_iso: Number(isian.hari) } : { tanggal: isian.tanggal }),
    ...(catatan && { catatan }),
  };
}

export const teksJadwalPiket = (item) => {
  if (item?.tanggal) return formatTanggal(item.tanggal);
  const hari = HARI[item?.hari_iso];
  return hari ? `Setiap ${hari}` : '-';
};

/** Jadwal mingguan dulu (Senin sampai Minggu), lalu jadwal satu tanggal; dalam kelompok sama menurut nama. */
export const urutkanPiket = (daftar) => [...daftar].sort((a, b) => (
  Number(Boolean(a.tanggal)) - Number(Boolean(b.tanggal))
  || (a.tanggal ? bandingkanTeks(a.tanggal, b.tanggal) : (a.hari_iso ?? 0) - (b.hari_iso ?? 0))
  || bandingkanTeks(a.nama, b.nama)
));

// Tingkat di awal nama kelas ("VII A", "7-B", "IXC", "X TKJ 2"), lalu sisanya sebagai rombel.
const NAMA_KELAS = /^\s*(1[0-2]|[1-9]|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)(?=$|[\s._/-]|[A-Z]$)[\s._/-]*(.*)$/i;
const TANPA_TINGKAT = 99;

const uraiKelas = (nama) => {
  const cocok = NAMA_KELAS.exec(String(nama ?? ''));
  return cocok ? [nilaiTingkat(cocok[1]), cocok[2]] : [TANPA_TINGKAT, String(nama ?? '')];
};

/** Menurut tingkat (I sampai XII atau 1 sampai 12), lalu rombel; nama tanpa tingkat di belakang. */
export function bandingkanKelas(a, b) {
  const [tingkatA, rombelA] = uraiKelas(a);
  const [tingkatB, rombelB] = uraiKelas(b);
  return tingkatA - tingkatB || rombelA.localeCompare(rombelB, 'id', { numeric: true });
}

export const urutkanPenggantian = (daftar) => [...daftar].sort((a, b) => (
  bandingkanTeks(a.tanggal, b.tanggal) || bandingkanTeks(a.jam_mulai, b.jam_mulai) || bandingkanKelas(a.kelas, b.kelas)
));

export const jam = (nilai) => (typeof nilai === 'string' && nilai.length >= 5 ? nilai.slice(0, 5) : '-');
export const rentangJam = (p) => `${jam(p?.jam_mulai)} sampai ${jam(p?.jam_selesai)}`;

// Satu penggantian bisa mencakup dua kelas. Server baru merincinya di `jam` (urut waktu); tanpa itu dipakai `kelas`.
const rincianJam = (p) => (Array.isArray(p?.jam) ? p.jam : []);
const unik = (p, bidang) => [...new Set(rincianJam(p).map((j) => j[bidang]).filter(Boolean))];
export const kelasPenggantian = (p) => unik(p, 'kelas').join(', ') || p?.kelas || '-';
export const mapelPenggantian = (p) => unik(p, 'mata_pelajaran').join(', ') || p?.mata_pelajaran || '-';

/**
 * "VII A (07:15 sampai 07:55) dan IX A (08:35 sampai 09:55)": tiap kelas beserta jamnya, jam yang bersambung digabung.
 * `null` bila hanya satu kelas. `rentang`: penulisan jam milik layar pemanggil.
 */
export function kelasBesertaJam(p, rentang = rentangJam) {
  if (unik(p, 'kelas').length < 2) return null;
  const blok = [];
  rincianJam(p).forEach((j) => {
    const lalu = blok.at(-1);
    if (lalu && lalu.kelas === j.kelas && lalu.jam_selesai === j.jam_mulai) lalu.jam_selesai = j.jam_selesai;
    else blok.push({ ...j });
  });
  const teks = blok.map((b) => `${b.kelas || '-'} (${rentang(b)})`);
  return teks.length > 2 ? `${teks.slice(0, -1).join(', ')}, dan ${teks.at(-1)}` : teks.join(' dan ');
}

// Batas server untuk menunjuk dan mengganti (hitungJendela): yang lebih lambat antara pukul 19.00 dan jam selesai + 10 menit.
const BATAS_HARI_MENIT = 19 * 60;
const KELONGGARAN_MENIT = 10;

/** Benar bila server pasti menolak (`SESI_LEWAT_JENDELA`). Jam atau tanggal tak terbaca dianggap belum. */
export function lewatBatas(tanggal, jamSelesai, zona, sekarang) {
  const cocok = /^(\d\d):(\d\d)/.exec(jamSelesai ?? '');
  if (!tanggal || !cocok) return false;
  const hariKini = hariIniDiZona(zona, sekarang);
  if (hariKini !== tanggal) return hariKini > tanggal;
  const [j, m, d] = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(sekarang).split(':').map(Number);
  const selesai = Number(cocok[1]) * 60 + Number(cocok[2]);
  return j * 3600 + m * 60 + d > Math.max(BATAS_HARI_MENIT, selesai + KELONGGARAN_MENIT) * 60;
}

/** Ganti dan batalkan hanya ditawarkan selagi penggantian aktif, belum diisi, dan waktunya belum lewat. */
export const bisaDiubah = (p, hariIni) => (
  p?.status === 'DIKONFIRMASI' && !p.terisi && p.fase !== 'TERISI' && p.fase !== 'TIDAK_TERISI' && p.tanggal >= hariIni
);

const bilangan = (nilai) => typeof nilai === 'number' && Number.isFinite(nilai);

/** Keterangan di bawah nama kandidat; angka yang tidak dikirim server tidak ditampilkan. "Mapel sama" menjadi tanda. */
export const keteranganKandidat = (k) => [
  bilangan(k?.jam_hari_ini) && `${k.jam_hari_ini} jam mengajar`,
  bilangan(k?.beban_penggantian) && `${k.beban_penggantian} penggantian`,
].filter(Boolean).join(', ');

/**
 * Per guru pada satu tanggal dari `data[]` monitoring/sesi: jumlah jam pelajarannya dan, bila server menandainya
 * berhalangan, "Izin" atau "Sakit".
 */
export function guruHari(sesi) {
  const hasil = new Map();
  (sesi ?? []).forEach((s) => {
    if (!s?.guru) return;
    const id = Number(s.guru.pegawai_id);
    const lama = hasil.get(id) ?? { jam: 0, izin: '' };
    let { izin } = lama;
    if (s.guru.alasan) izin = s.guru.alasan === 'sakit' ? 'Sakit' : 'Izin';
    hasil.set(id, { jam: lama.jam + (s.jadwal_ids?.length ?? 0), izin });
  });
  return hasil;
}

/**
 * Hari sekolah (1 = Senin) dari GET /hari: baris mingguan yang aktif dan bukan libur. `null` bila tidak diketahui
 * (belum termuat, gagal, atau kosong): semua hari tetap dapat dipilih.
 */
export function hariSekolah(daftar) {
  const nomor = Object.fromEntries(Object.entries(HARI).map(([n, nama]) => [nama.toLowerCase(), Number(n)]));
  const hasil = (Array.isArray(daftar) ? daftar : [])
    .filter((h) => h?.is_aktif && !h.tanggal_khusus && h.kategori_hari !== 'Libur')
    .map((h) => nomor[String(h.nama_hari).toLowerCase()])
    .filter(Boolean);
  return hasil.length ? [...new Set(hasil)].sort((a, b) => a - b) : null;
}

/** Berlaku pada tanggal itu: satu tanggal yang sama, atau mingguan pada harinya. */
export const piketPada = (daftar, ymd) => daftar.filter((p) => (p.tanggal ? p.tanggal === ymd : p.hari_iso === hariIso(ymd)));

/**
 * Kolom papan: hari sekolah (bawaan Senin sampai Jumat) ditambah hari yang sudah punya piket. Tiap kolom memuat piket
 * mingguan hari itu dan piket satu tanggal minggu ini yang belum lewat.
 */
export function papanMinggu(daftar, sekolah, hariIni) {
  const awal = tambahHari(hariIni, 1 - hariIso(hariIni));
  const akhir = tambahHari(awal, 6);
  const mingguan = daftar.filter((p) => !p.tanggal);
  const mingguIni = daftar.filter((p) => p.tanggal && p.tanggal >= hariIni && p.tanggal <= akhir);
  const kolom = new Set([...(sekolah ?? [1, 2, 3, 4, 5]), ...mingguan.map((p) => p.hari_iso), ...mingguIni.map((p) => hariIso(p.tanggal))]);
  return [...kolom].filter((h) => HARI[h]).sort((a, b) => a - b).map((hari) => ({
    hari,
    tanggal: tambahHari(awal, hari - 1),
    baris: [
      ...urutkanPiket(mingguan.filter((p) => p.hari_iso === hari)),
      ...urutkanPiket(mingguIni.filter((p) => hariIso(p.tanggal) === hari)),
    ],
  }));
}

/**
 * Peringatan hari ini: guru piket yang sedang izin atau sakit (`berhalangan_hari_ini`, tidak ada pada server lama).
 * Hilang begitu ada piket tambahan hari ini dari guru yang tidak berhalangan.
 */
export function berhalanganHariIni(daftar, hariIni) {
  const bertugas = piketPada(daftar, hariIni).filter((p) => p.pegawai_nonaktif !== true);
  const izin = bertugas.filter((p) => p.berhalangan_hari_ini);
  if (!izin.length || bertugas.some((p) => p.tanggal === hariIni && !p.berhalangan_hari_ini)) return null;
  const nama = [...new Set(izin.map((p) => p.nama || '-'))];
  return { nama, sisa: new Set(bertugas.filter((p) => !p.berhalangan_hari_ini).map((p) => p.pegawai_id)).size };
}

/** Guru itu sudah ada di jadwal yang sama (hari itu setiap minggu, atau tanggal itu). */
export const sudahDiJadwal = (daftar, isian, pegawaiId) => daftar.some((p) => String(p.pegawai_id) === String(pegawaiId)
  && (isian.jenis === 'mingguan' ? !p.tanggal && String(p.hari_iso) === isian.hari : p.tanggal === isian.tanggal));

/**
 * Status kelas satu penggantian dengan kata yang sama dengan Sesi Mengajar. `fase` server dipakai bila ada; "Belum diisi"
 * dan keadaan pada server lama dihitung dari tanggal serta jam (menurut zona sekolah).
 */
export function statusKelas(p, zona, sekarang) {
  if (p.status === 'DIBATALKAN') return 'Dibatalkan';
  if (p.status !== 'DIKONFIRMASI') return '-';
  if (p.fase === 'TERISI' || p.terisi) return 'Sudah diisi';
  if (p.fase === 'TIDAK_TERISI') return 'Tidak diisi';
  if (p.fase === 'MENUNGGU_JAM') return 'Belum mulai';
  const hariKini = hariIniDiZona(zona, sekarang);
  if (p.tanggal > hariKini) return 'Belum mulai';
  if (p.tanggal < hariKini) return 'Tidak diisi';
  const jamKini = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(sekarang);
  if (jamKini > jam(p.jam_selesai)) return 'Belum diisi';
  return p.fase === 'BERJALAN' || jamKini >= jam(p.jam_mulai) ? 'Berlangsung' : 'Belum mulai';
}

/** "Perlu pengganti" per tanggal lalu per guru, urutan baris server dipertahankan. */
export function kelompokPerlu(baris) {
  const hari = new Map();
  urutkanPenggantian(baris).forEach((b) => {
    if (!hari.has(b.tanggal)) hari.set(b.tanggal, new Map());
    const guru = hari.get(b.tanggal);
    const kunci = b.guru_asal?.pegawai_id ?? b.guru_asal?.nama;
    if (!guru.has(kunci)) guru.set(kunci, []);
    guru.get(kunci).push(b);
  });
  return [...hari].map(([tanggal, guru]) => ({ tanggal, guru: [...guru.values()] }));
}

/** Daftar rentang: tanggal terbaru di atas, lalu urut jam dan kelas. */
export const urutkanDaftar = (daftar) => urutkanPenggantian(daftar).sort((a, b) => bandingkanTeks(b.tanggal, a.tanggal));
