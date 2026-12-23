// Pembentukan data Beranda Orang Tua. Tanpa React dan tanpa permintaan, supaya bisa dites dengan `node --test`.
// Bentuk respons: /api/v1/mobile/wali-siswa (profile/nama-anak, insight-kehadiran-anak/status, jadwal-mapel-anak,
// tugas-mapel-anak, perizinan/history) dan /api/v1/wali (anak, anak/:id/data, beranda).

/** Penanda backend: `siswa_id` pada rute pemantauan baru dihormati bila server menerbitkannya di `meta.fitur`. */
export const FITUR_PILIH_ANAK = 'wali-pilih-anak-v1';
export const BATAS_TUGAS = 50;
export const BARIS_TUGAS = 4;
export const BARIS_PELAJARAN = 3;

export const adaPilihAnak = (respons) => Boolean(respons?.meta?.fitur?.includes?.(FITUR_PILIH_ANAK));

const daftar = (nilai) => (Array.isArray(nilai) ? nilai : []);
const angkaBulat = (nilai) => (Number.isInteger(nilai) && nilai >= 0 ? nilai : null);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() && nilai.trim() !== '-' ? nilai.trim() : null);

// ─── Nama ────────────────────────────────────────────────────────────────────

/** Panggilan: kata pertama yang bukan singkatan ("M.", "H"); bila tidak ada, nama lengkap. */
export const namaPanggil = (nama) => {
  const kata = String(nama ?? '').trim().split(/\s+/).filter(Boolean);
  return kata.find((k) => k.length > 2 && !k.endsWith('.')) || kata.join(' ');
};

/** Panggilan tiap anak; dua anak berpanggilan sama memakai nama lengkap. */
export const panggilanAnak = (nama) => {
  const panggil = nama.map(namaPanggil);
  return nama.map((n, i) => (panggil.indexOf(panggil[i]) === panggil.lastIndexOf(panggil[i]) && panggil[i]) || n || 'Ananda');
};

/** "Ayah" atau "Ibu" dari data akun; selain itu (juga bila tautan anak berbeda-beda) "Bapak/Ibu". */
export const sapaan = (akun) => {
  const isi = akun?.data;
  const hubungan = (Array.isArray(isi) ? isi : [isi]).map((x) => String(x?.hubungan ?? '').trim().toLowerCase()).filter(Boolean);
  const jenis = new Set(hubungan.map((h) => {
    if (/^(ayah|bapak)( (kandung|tiri|angkat))?$/.test(h)) return 'Bapak';
    if (/^(ibu|bunda)( (kandung|tiri|angkat))?$/.test(h)) return 'Ibu';
    return 'Bapak/Ibu';
  }));
  return jenis.size === 1 ? [...jenis][0] : 'Bapak/Ibu';
};

export const judulSapa = (salam, akun, nama) => {
  const sebutan = sapaan(akun);
  // Nama akun sering diawali sapaan ("Bapak Slamet"): jangan sampai tertulis dua kali.
  const panggil = namaPanggil(String(nama ?? '').trim().replace(/^((bapak|ibu|bunda|pak|bpk\.?|bp\.?|bu)(\s+|$))+/i, ''));
  if (!panggil) return `${salam}, ${sebutan}`;
  return `${salam}, ${sebutan} ${panggil}`;
};

// ─── Waktu ───────────────────────────────────────────────────────────────────

const ZONA = 'Asia/Jakarta';
const bagianWaktu = (ms, timeZone) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: timeZone || ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));

export const menitSekarang = (ms, timeZone) => {
  const b = bagianWaktu(ms, timeZone);
  return Number(b.hour) * 60 + Number(b.minute);
};

export const tanggalZona = (ms, timeZone) => {
  const b = bagianWaktu(ms, timeZone);
  return `${b.year}-${b.month}-${b.day}`;
};

export const jamZona = (ms, timeZone) => {
  const b = bagianWaktu(ms, timeZone);
  return `${b.hour}.${b.minute}`;
};

const menitDari = (jam) => {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(jam ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const jamTitik = (jam) => {
  const menit = menitDari(jam);
  if (menit === null) return null;
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
};

const hariUtc = (tanggal) => Math.round(Date.parse(`${tanggal}T00:00:00Z`) / 86_400_000);
const formatHari = (ms, timeZone, opsi) => new Intl.DateTimeFormat('id-ID', { timeZone: timeZone || ZONA, ...opsi }).format(new Date(ms));

/** "Hari ini, 07.12", "Kemarin, 16.40", "15 Des, 09.05". */
export const waktuRingkas = (iso, sekarang, timeZone) => {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const selisih = hariUtc(tanggalZona(sekarang, timeZone)) - hariUtc(tanggalZona(ms, timeZone));
  let hari = formatHari(ms, timeZone, { day: 'numeric', month: 'short' });
  if (selisih === 0) hari = 'Hari ini';
  else if (selisih === 1) hari = 'Kemarin';
  return `${hari}, ${jamZona(ms, timeZone)}`;
};

// ─── Anak dan kehadiran ──────────────────────────────────────────────────────

export const STATUS_HARI = Object.freeze({
  HADIR: { label: 'Hadir', kelas: 'hadir', ikon: 'cek' },
  TERLAMBAT: { label: 'Terlambat', kelas: 'telat', ikon: 'jam' },
  IZIN: { label: 'Izin', kelas: 'izin', ikon: 'berkas' },
  SAKIT: { label: 'Sakit', kelas: 'sakit', ikon: 'berkas' },
  TANPA_KETERANGAN: { label: 'Tanpa keterangan', kelas: 'alpa', ikon: 'silang' },
  LIBUR: { label: 'Libur', kelas: '', ikon: null },
  BELUM_ABSEN: { label: 'Belum absen', kelas: '', ikon: null },
});

const TAG_PULANG = Object.freeze({ label: 'Pulang', kelas: '', ikon: 'keluar' });
const KODE_REKAP = Object.freeze({ H: 'HADIR', T: 'TERLAMBAT', I: 'IZIN', S: 'SAKIT', TK: 'TANPA_KETERANGAN' });

/** Kode status hari ini: dari `status_hari_ini` server; backend lama memakai rekaman `insight-kehadiran-anak/status`. */
export const kodeHariIni = (anak, rekam) => {
  const kode = anak?.status_hari_ini?.kode;
  if (kode && STATUS_HARI[kode]) return kode;
  if (!rekam) return null;
  if (KODE_REKAP[rekam.code]) return KODE_REKAP[rekam.code];
  if (rekam.label === 'Libur') return 'LIBUR';
  if (rekam.label === 'Belum Absen') return 'BELUM_ABSEN';
  return null;
};

/** Daftar anak dari `profile/nama-anak`, digabung jam masuk/pulang dan kelas dari `insight-kehadiran-anak/status`. */
export const susunAnak = (namaAnak, statusHari) => {
  const rekam = new Map(daftar(statusHari?.anak).map((r) => [r.siswa_id, r]));
  const sumber = daftar(namaAnak?.data).filter((a) => a?.siswa_id);
  const panggil = panggilanAnak(sumber.map((a) => a.nama_siswa));
  return sumber.map((a, i) => {
    const r = rekam.get(a.siswa_id);
    const kode = kodeHariIni(a, r);
    const pulang = jamTitik(r?.jam_pulang);
    return {
      id: a.siswa_id,
      nama: a.nama_siswa || 'Ananda',
      panggil: panggil[i],
      zona: a.timezone_sekolah || ZONA,
      kelas: teks(r?.kelas),
      kode,
      // Status buatan sekolah yang tidak tergolong tetap tampil dengan namanya.
      // Yang hadir tepat waktu berganti "Pulang" sesudah absen pulang; yang terlambat tetap ditandai terlambat.
      tag: (kode === 'HADIR' && pulang && TAG_PULANG) || STATUS_HARI[kode] || (teks(r?.label) ? { label: r.label, kelas: '', ikon: null } : null),
      masuk: jamTitik(r?.jam_masuk),
      pulang,
    };
  });
};

/** Kartu "Kehadiran hari ini". Anak yang sekolahnya libur tidak ikut dihitung. */
export const ringkasKehadiran = (anak) => {
  const libur = anak.filter((a) => a.kode === 'LIBUR').length;
  if (anak.length && libur === anak.length) return { nilai: 'Libur', satuan: '', sub: 'Tidak ada kegiatan belajar' };
  const dihitung = anak.filter((a) => a.kode !== 'LIBUR');
  if (!dihitung.some((a) => a.kode)) return { nilai: '–', satuan: '', sub: 'Data kehadiran belum tersedia' };
  const jumlah = (...kode) => dihitung.filter((a) => kode.includes(a.kode)).length;
  const hadir = jumlah('HADIR', 'TERLAMBAT');
  const rinci = [
    [jumlah('TERLAMBAT'), 'terlambat'], [jumlah('IZIN'), 'izin'], [jumlah('SAKIT'), 'sakit'],
    [jumlah('TANPA_KETERANGAN'), 'tanpa keterangan'], [jumlah('BELUM_ABSEN'), 'belum absen'],
    [dihitung.filter((a) => !a.kode).length, 'belum ada data'], [libur, 'libur'],
  ].filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`);
  return {
    nilai: `${hadir} dari ${dihitung.length}`,
    satuan: 'hadir',
    sub: rinci.length ? rinci.join(', ') : 'Semua tepat waktu',
  };
};

// ─── Pelajaran ───────────────────────────────────────────────────────────────

const KEHADIRAN_KELAS = Object.freeze({
  H: { label: 'Hadir di kelas ini', kelas: 'hadir', ikon: 'cek' },
  T: { label: 'Terlambat di kelas ini', kelas: 'telat', ikon: 'jam' },
  I: { label: 'Izin', kelas: 'izin', ikon: 'berkas' },
  S: { label: 'Sakit', kelas: 'sakit', ikon: 'berkas' },
  TK: { label: 'Tidak hadir di kelas ini', kelas: 'alpa', ikon: 'silang' },
});

// Server menggolongkan Terlambat sebagai kode H, sehingga terlambat hanya terbaca dari nama statusnya.
const kehadiranKelas = (j) => (String(j.status_kehadiran_siswa ?? '').replace(/\s+/g, ' ').trim().toLowerCase() === 'terlambat'
  ? KEHADIRAN_KELAS.T
  : KEHADIRAN_KELAS[j.status_kehadiran_siswa_code] || null);

export const sisaWaktu = (menit) => {
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return ['Sisa', jam ? `${jam} jam` : '', sisa || !jam ? `${sisa} menit` : ''].filter(Boolean).join(' ');
};

/**
 * Pelajaran hari ini untuk satu anak, menurut jam sekarang di zona sekolahnya. Hanya kegiatan KBM yang tidak diliburkan.
 * `jadwalAnak` null berarti jadwal anak itu tidak ada pada respons (belum tersedia).
 */
export const susunPelajaran = (jadwalAnak, sekarang) => {
  if (!jadwalAnak) return null;
  const menit = menitSekarang(sekarang, jadwalAnak.timezone);
  const semua = daftar(jadwalAnak.jadwal)
    .filter((j) => String(j.kategori || 'KBM').toUpperCase() === 'KBM' && j.badge?.code !== 'DILIBURKAN')
    .map((j) => ({ ...j, mulai: menitDari(j.jam_mulai), selesai: menitDari(j.jam_selesai) }))
    .filter((j) => j.mulai !== null && j.selesai !== null)
    .sort((a, b) => a.mulai - b.mulai)
    .map((j, i) => ({
      id: `${j.id ?? i}-${j.mulai}`,
      mapel: j.mata_pelajaran || 'Pelajaran',
      guru: teks(j.nama_guru),
      rentang: `${jamTitik(j.jam_mulai)} – ${jamTitik(j.jam_selesai)}`,
      mulai: j.mulai,
      selesai: j.selesai,
      tahap: (menit >= j.selesai && 'selesai') || (menit >= j.mulai && 'jalan') || 'nanti',
      kehadiran: kehadiranKelas(j),
      // Belum dikirim backend lama: baris pencatat hanya tampil bila ada.
      pencatat: teks(j.dicatat_oleh_nama)
        ? [`Dicatat ${j.dicatat_oleh_nama.trim()}`, Number.isNaN(Date.parse(j.dicatat_pada)) ? '' : jamZona(Date.parse(j.dicatat_pada), jadwalAnak.timezone)].filter(Boolean).join(', ')
        : null,
    }));

  const kini = semua.find((j) => j.tahap === 'jalan') || null;
  const berikutnya = semua.find((j) => j.tahap === 'nanti') || null;
  const selesai = semua.length > 0 && semua.every((j) => j.tahap === 'selesai');
  const sisa = semua.filter((j) => j !== kini && j.tahap !== 'selesai');
  const tampil = (sisa.length || kini ? sisa.slice(0, BARIS_PELAJARAN) : semua.slice(-BARIS_PELAJARAN))
    .map((j) => ({ ...j, berikutnya: j === berikutnya }));
  return {
    total: semua.length,
    selesai,
    kini: kini && {
      ...kini,
      persen: Math.min(100, Math.max(0, Math.round(((menit - kini.mulai) / Math.max(1, kini.selesai - kini.mulai)) * 100))),
      sisa: sisaWaktu(kini.selesai - menit),
    },
    daftar: tampil,
  };
};

/** Jam server dikurangi jam perangkat saat respons diterima; 0 bila server tidak mengirim waktunya. */
export const selisihServer = (serverTime, diterima) => {
  const server = Date.parse(serverTime);
  return Number.isNaN(server) || !diterima ? 0 : server - diterima;
};

// ─── Tugas ───────────────────────────────────────────────────────────────────

/**
 * Tugas tertunda satu anak dari `tugas-mapel-anak`. Server memberi status; `BELUM_KUMPUL` mencakup yang lewat tenggat
 * tetapi masih menerima kiriman terlambat. `harapId` null = backend tanpa pilih anak (tidak ada gema `siswa_id`).
 * Mengembalikan null bila respons bukan milik anak yang diminta.
 */
export const tugasDariDaftar = (respons, harapId) => {
  if (!Array.isArray(respons?.data) || (harapId && respons.siswa_id !== harapId)) return null;
  const tertunda = respons.data
    .filter((t) => t.status_pengumpulan === 'BELUM_KUMPUL')
    .map((t) => ({ id: t.id, judul: t.judul, mapel: teks(t.offering?.mata_pelajaran), tenggat: t.due_at }));
  return { tertunda: tertunda.length, daftar: tertunda, terpotong: (respons.meta?.total ?? 0) > respons.data.length, hariIni: null };
};

export const labelTenggat = (tenggat, sekarang, timeZone) => {
  const ms = Date.parse(tenggat);
  if (Number.isNaN(ms)) return null;
  const selisih = hariUtc(tanggalZona(ms, timeZone)) - hariUtc(tanggalZona(sekarang, timeZone));
  if (selisih === 0) return { teks: `Hari ini, ${jamZona(ms, timeZone)}`, mendesak: true };
  if (selisih < 0) return { teks: `Terlewat ${-selisih} hari`, mendesak: false };
  return { teks: formatHari(ms, timeZone, { weekday: 'long', day: 'numeric', month: 'short' }), mendesak: false };
};

/**
 * Gabungan tugas semua anak. `perAnak`: id anak -> hasil `tugasDariDaftar`, atau null bila belum diketahui.
 * `jumlah` null berarti ada anak yang datanya belum ada, jadi total tidak ditampilkan.
 */
export const ringkasTugas = (anak, perAnak, sekarang) => {
  const lengkap = anak.length > 0 && anak.every((a) => perAnak[a.id]);
  const baris = anak.flatMap((a) => daftar(perAnak[a.id]?.daftar).map((t) => ({
    ...t, anak: a.panggil, kunci: `${a.id}-${t.id}`, label: labelTenggat(t.tenggat, sekarang, a.zona),
  }))).sort((a, b) => (Date.parse(a.tenggat) || Infinity) - (Date.parse(b.tenggat) || Infinity));
  if (!lengkap) return { jumlah: null, baris: baris.slice(0, BARIS_TUGAS), sub: '' };
  const jumlah = anak.reduce((n, a) => n + perAnak[a.id].tertunda, 0);
  const terpotong = anak.some((a) => perAnak[a.id].terpotong);
  // Server ringkasan memberi angkanya sendiri; tanpa itu dihitung dari tenggat tiap baris.
  const hariIni = anak.reduce((n, a) => n + (perAnak[a.id].hariIni
    ?? perAnak[a.id].daftar.filter((t) => labelTenggat(t.tenggat, sekarang, a.zona)?.mendesak).length), 0);
  const terlewat = (t) => Date.parse(t.tenggat) < sekarang;
  const lewat = baris.filter(terlewat).length;
  // Daftar yang dipotong: angka lewat tenggat hanya batas bawah. Daftar ringkasan server urut tenggat, jadi cukup bila
  // semua butirnya lewat; daftar lama urut waktu dibuat (`terpotong`).
  const lewatLebih = anak.some((a) => {
    const p = perAnak[a.id];
    return p.terpotong || (p.tertunda > p.daftar.length && p.daftar.every(terlewat));
  });
  let sub = 'Tidak ada yang mendesak';
  if (hariIni) sub = `${hariIni} tenggat hari ini`;
  else if (lewat) sub = `${lewat}${lewatLebih ? '+' : ''} lewat tenggat`;
  return { jumlah, terpotong, baris: baris.slice(0, BARIS_TUGAS), sub };
};

// ─── Izin ────────────────────────────────────────────────────────────────────

/**
 * Jumlah pengajuan berstatus Menunggu dari `perizinan/history?termasuk=semua`. null bila respons tidak membawa status
 * (backend lama hanya mengirim yang disetujui), sehingga "0" tidak boleh disimpulkan dari daftar kosong.
 */
export const izinMenunggu = (respons, backendBaru) => {
  const isi = respons?.data;
  if (!Array.isArray(isi)) return null;
  if (isi.length === 0) return backendBaru ? 0 : null;
  if (isi.some((i) => typeof i?.status !== 'string')) return null;
  return isi.filter((i) => i.status === 'Menunggu').length;
};

// ─── Data anak ───────────────────────────────────────────────────────────────

const BAGIAN_URUT = ['ekonomi', 'geografis', 'kesehatan', 'kendaraan'];

/** Kode bagian pertama yang belum lengkap, hanya bila peta status berbentuk seperti milik isian data; selain itu null. */
export const bagianKurang = (status) => {
  if (!status || !BAGIAN_URUT.every((k) => status[k] === 'lengkap' || status[k] === 'kosong')) return null;
  return BAGIAN_URUT.find((k) => status[k] !== 'lengkap') || null;
};

/** Hitungan bagian hanya dipakai bila keduanya angka bulat dan totalnya lebih dari nol. */
export const hitunganSah = (a) => angkaBulat(a?.bagian_lengkap) !== null && angkaBulat(a?.total_bagian) > 0;
export const dataLengkap = (a) => hitunganSah(a) && a.bagian_lengkap >= a.total_bagian;

export const ringkasData = (anakData) => {
  const sah = daftar(anakData).filter(hitunganSah);
  if (!sah.length || sah.length !== anakData.length) return null;
  return sah.reduce((r, a) => ({ lengkap: r.lengkap + a.bagian_lengkap, total: r.total + a.total_bagian }), { lengkap: 0, total: 0 });
};

// ─── Ringkasan gabungan server (/api/v1/wali/beranda, belum di semua server) ────────────────────────

const bacaTugas = (t) => (angkaBulat(t?.tertunda) === null || !Array.isArray(t.daftar) ? null : {
  tertunda: t.tertunda,
  hariIni: angkaBulat(t.jatuh_tempo_hari_ini),
  terpotong: false,
  daftar: t.daftar.map((x) => ({ id: x.id, judul: x.judul, mapel: teks(x.mata_pelajaran), tenggat: x.due_at })),
});

/** Per anak, hanya bidang yang bentuknya dikenal; bidang lain null sehingga diambil dari jalur yang ada. */
export const bacaAgregat = (respons) => {
  const isi = daftar(respons?.data?.anak ?? respons?.anak);
  return Object.fromEntries(isi.filter((a) => a?.siswa_id).map((a) => [a.siswa_id, {
    waliKelas: teks(a.wali_kelas?.nama),
    tugas: bacaTugas(a.tugas),
    nilai: teks(a.nilai_terbaru?.mata_pelajaran) && Number.isFinite(Number(a.nilai_terbaru.nilai ?? NaN))
      ? `${a.nilai_terbaru.mata_pelajaran} ${Number(a.nilai_terbaru.nilai).toLocaleString('id-ID')}` : null,
    izin: angkaBulat(a.izin_menunggu),
    data: angkaBulat(a.data?.bagian_lengkap) === null || angkaBulat(a.data?.total_bagian) === null ? null
      : { bagian_lengkap: a.data.bagian_lengkap, total_bagian: a.data.total_bagian, status: a.data.status },
  }]));
};

/** Apakah ringkasan server memuat bidang ini untuk semua anak. */
export const agregatMemuat = (agregat, ids, bidang) => ids.length > 0 && ids.every((id) => (agregat?.[id]?.[bidang] ?? null) !== null);
