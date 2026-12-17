// Aturan murni absensi murid per sesi di portal guru. Logikanya mengikuti aplikasi ponsel: empat status H, I, S, TK;
// yang tidak disentuh tetap membawa nilai tersimpan; hanya pilihan guru yang boleh mengubah. Kontrak: operasional.MD
// backend bagian 71. Semua hitungan di sini tidak meminta apa pun ke server.

export const STATUS_PILIH = Object.freeze(['H', 'I', 'S', 'TK']);
export const NAMA_STATUS = Object.freeze({ H: 'Hadir', I: 'Izin', S: 'Sakit', TK: 'Tanpa keterangan' });
const LABEL_NAMA = {
  hadir: 'H', terlambat: 'H', izin: 'I', ijin: 'I', sakit: 'S', 'tanpa keterangan': 'TK', alpa: 'TK', alpha: 'TK', tk: 'TK',
};

const namaKecil = (nama) => String(nama ?? '').trim().toLowerCase();
export const labelStatus = (nama) => LABEL_NAMA[namaKecil(nama)] ?? null;

/**
 * Id tulis tiap label: nama yang persis (Hadir, bukan Terlambat) didahulukan, lalu status global, lalu id terkecil.
 * Label dan nama tiap id dipakai untuk tampilan.
 */
export function petaStatus(rows) {
  const daftar = Array.isArray(rows) ? rows : [];
  const bukanPersis = (r) => namaKecil(r.nama_status) !== namaKecil(NAMA_STATUS[labelStatus(r.nama_status)]);
  const urut = [...daftar].sort((a, b) => (bukanPersis(a) - bukanPersis(b))
    || ((a.is_global === false) - (b.is_global === false)) || (Number(a.id) - Number(b.id)));
  const id = { H: null, I: null, S: null, TK: null };
  const label = {};
  const nama = {};
  urut.forEach((r) => {
    nama[String(r.id)] = r.nama_status;
    const l = labelStatus(r.nama_status);
    if (!l) return;
    label[String(r.id)] = l;
    id[l] ??= r.id;
  });
  return { id, label, nama, lengkap: STATUS_PILIH.every((l) => id[l] !== null) };
}

const kunciId = (id) => String(id).toLowerCase();

/** Baris roster tanpa murid ganda (server menolak kiriman yang memuat satu murid dua kali). */
export function muridRoster(rows) {
  const unik = new Map();
  (Array.isArray(rows) ? rows : []).forEach((r) => {
    if (r?.siswa_id == null || unik.has(kunciId(r.siswa_id))) return;
    unik.set(kunciId(r.siswa_id), {
      id: r.siswa_id, nama: r.nama || '-', statusId: r.status_kehadiran_id ?? null, catatan: r.catatan ?? '', terkunci: Boolean(r.is_locked),
    });
  });
  return [...unik.values()];
}

const drafMurid = (m, draf) => (m.terkunci ? undefined : draf[m.id]);
const labelId = (statusId, peta) => (statusId == null ? null : peta.label[String(statusId)] ?? null);

/** Label yang tampil: pilihan guru, selain itu label nilai tersimpan. */
export const pilihanMurid = (m, draf, peta) => {
  const d = drafMurid(m, draf);
  return d?.label !== undefined ? d.label : labelId(m.statusId, peta);
};

export const catatanMurid = (m, draf) => drafMurid(m, draf)?.catatan ?? m.catatan ?? '';

/** Murid yang belum punya status: tidak disentuh tanpa nilai tersimpan, atau pilihannya dilepas. */
export const belumDipilih = (m, draf) => {
  if (m.terkunci) return false;
  const d = draf[m.id];
  return d?.label !== undefined ? !d.label : m.statusId == null;
};

export function ringkasan(murid, draf, peta) {
  const hasil = { total: murid.length, H: 0, I: 0, S: 0, TK: 0, belum: 0, tidakHadir: [] };
  murid.forEach((m) => {
    if (belumDipilih(m, draf)) hasil.belum += 1;
    const label = pilihanMurid(m, draf, peta);
    if (!label) return;
    hasil[label] += 1;
    if (label !== 'H') hasil.tidakHadir.push({ id: m.id, nama: m.nama, status: label });
  });
  return hasil;
}

/** Entri `POST submit`. Catatan hanya dikirim bila diubah, sehingga catatan tersimpan tidak terhapus. */
export function entriKirim(murid, draf, peta) {
  return murid.flatMap((m) => {
    const d = drafMurid(m, draf);
    let status = m.statusId;
    if (d?.label !== undefined) status = d.label ? peta.id[d.label] : null;
    if (status == null) return [];
    const entri = { siswa_id: m.id, status_kehadiran_id: status };
    if (d?.catatan !== undefined && d.catatan.trim() !== String(m.catatan ?? '').trim()) entri.catatan = d.catatan.trim();
    return [entri];
  });
}

/** Menambahkan pasangan (jam, murid) dari `konflik` ke daftar yang tidak dikirim. */
export function kecualikanKonflik(lama, konflik) {
  const hasil = { ...lama };
  (Array.isArray(konflik) ? konflik : []).forEach((k) => {
    if (k?.jadwal_pelajaran_id == null || k.siswa_id == null) return;
    const daftar = hasil[k.jadwal_pelajaran_id] ?? [];
    if (!daftar.includes(kunciId(k.siswa_id))) hasil[k.jadwal_pelajaran_id] = [...daftar, kunciId(k.siswa_id)];
  });
  return hasil;
}

export const saringEntri = (kecuali, jamId, entri) => entri.filter((e) => !kecuali[jamId]?.includes(kunciId(e.siswa_id)));

const teksNilai = (status, catatan) => (catatan ? `${status}, catatan: ${catatan}` : status);
// Nama asli master: Terlambat tidak disamarkan menjadi Hadir.
const namaStatusId = (id, peta) => peta.nama[String(id)] ?? NAMA_STATUS[labelId(id, peta)] ?? '-';

/** Satu baris per murid yang berbeda: nilai tersimpan tiap jam yang berbeda, dan isian guru. */
export function susunBeda({ konflik, jamIds, daftar, murid, draf, peta, keJam = (id) => jamIds.indexOf(id) + 1 }) {
  const hasil = new Map();
  (Array.isArray(konflik) ? konflik : []).forEach((k) => {
    const m = murid.find((x) => kunciId(x.id) === kunciId(k.siswa_id));
    const urutan = jamIds.indexOf(k.jadwal_pelajaran_id);
    const baris = (daftar[urutan]?.data ?? []).find((r) => kunciId(r.siswa_id) === kunciId(k.siswa_id));
    let butir = hasil.get(kunciId(k.siswa_id));
    if (!butir) {
      const label = m ? pilihanMurid(m, draf, peta) : null;
      const isian = NAMA_STATUS[label] ?? peta.nama[String(m?.statusId)] ?? '-';
      butir = {
        id: m?.id ?? k.siswa_id,
        nama: m?.nama ?? baris?.nama ?? '-',
        harian: false,
        jam: [],
        isian: teksNilai(isian, draf[m?.id]?.catatan?.trim()),
      };
      hasil.set(kunciId(k.siswa_id), butir);
    }
    if (k.sebab === 'harian') butir.harian = true;
    if (urutan >= 0) butir.jam.push({ ke: keJam(k.jadwal_pelajaran_id), nilai: teksNilai(namaStatusId(baris?.status_kehadiran_id, peta), baris?.catatan) });
  });
  return [...hasil.values()];
}

/** Jam yang akan ditulis `PUT update` per murid yang disentuh, supaya cakupannya terbaca sebelum disimpan. */
export function akanDiubah(murid, draf, peta, keJam) {
  const ditulis = new Set(rencanaUbah(murid, draf, peta).entries.map((e) => e.absensi_mapel_id));
  return murid.flatMap((m) => {
    const ke = (m.baris ?? []).filter((b) => ditulis.has(b.id)).map((b) => keJam(b.jam)).sort((x, y) => x - y);
    return ke.length ? [{ id: m.id, ke }] : [];
  });
}

/** Ringkasan tiap jam bila angkanya tidak sama antarjam; null bila satu ringkasan cukup. */
export function ringkasanJam(murid, draf, peta, jamIds) {
  const hasil = jamIds.flatMap((jam) => {
    const angka = { H: 0, I: 0, S: 0, TK: 0 };
    let berbaris = 0;
    murid.forEach((m) => {
      const b = m.baris?.find((x) => x.jam === jam);
      if (!b) return;
      berbaris += 1;
      const pilih = drafMurid(m, draf)?.label;
      const label = !b.terkunci && pilih ? pilih : labelId(b.statusId, peta);
      if (label) angka[label] += 1;
    });
    return berbaris ? [{ jam, ...angka }] : [];
  });
  return new Set(hasil.map((r) => STATUS_PILIH.map((l) => r[l]).join())).size > 1 ? hasil : null;
}

/**
 * Murid yang isiannya berbeda dari yang tersimpan: pasangan dari jawaban 409 (`kecuali`) ditambah yang baru muncul di
 * daftar terbaru. Bentuknya sama dengan `susunBeda`.
 */
export function susunSisaBeda({ kecuali, beda, jamIds, daftar, murid, draf, peta, keJam }) {
  const blok = susunBlok(jamIds, daftar);
  const tulis = new Set(rencanaUbah(blok, draf, peta).entries.map((e) => e.absensi_mapel_id));
  const harian = new Set((beda ?? []).filter((b) => b.harian).map((b) => kunciId(b.id)));
  const pasangan = new Map();
  const tambah = (jam, siswa) => pasangan.set(`${jam} ${kunciId(siswa)}`, {
    jadwal_pelajaran_id: jam, siswa_id: siswa, ...(harian.has(kunciId(siswa)) ? { sebab: 'harian' } : {}),
  });
  Object.entries(kecuali).forEach(([jam, ids]) => ids.forEach((id) => tambah(jam, id)));
  blok.forEach((m) => m.baris.forEach((b) => { if (tulis.has(b.id)) tambah(b.jam, m.id); }));
  return susunBeda({ konflik: [...pasangan.values()], jamIds, daftar, murid, draf, peta, keJam });
}

/** Nilai tiap jam bila status atau catatan murid tidak sama di semua jam; '' bila sama. */
export function rincianJam(m, peta, keJam) {
  const baris = m.baris ?? [];
  const nilai = baris.map((b) => teksNilai(namaStatusId(b.statusId, peta), b.catatan));
  if (new Set(nilai).size < 2) return '';
  return baris.map((b, i) => `jam ke ${keJam(b.jam)}: ${nilai[i]}`).join('; ');
}

/**
 * Murid tidak hadir pada jam sasaran jurnal, menurut baris absensi jam itu (bukan jam pertama blok). null bila jam itu
 * belum punya baris sama sekali.
 */
export function tidakHadirJam(murid, jamIds, peta, keJam) {
  if (!murid.some((m) => m.baris?.some((b) => jamIds.includes(b.jam)))) return null;
  return murid.flatMap((m) => {
    const baris = (m.baris ?? []).filter((b) => jamIds.includes(b.jam));
    const lain = baris.flatMap((b) => {
      const l = labelId(b.statusId, peta);
      return l && l !== 'H' ? [{ l, ke: keJam(b.jam) }] : [];
    });
    if (!lain.length) return [];
    const seragam = lain.length === baris.length && new Set(lain.map((x) => x.l)).size === 1;
    const status = seragam ? NAMA_STATUS[lain[0].l] : lain.map((x) => `${NAMA_STATUS[x.l]} jam ke ${x.ke}`).join(', ');
    return [{ id: m.id, nama: m.nama, status }];
  });
}

/** Menyatukan jawaban `id-list` semua jam satu blok. Nilai yang tampil dari jam pertama yang berisi baris murid itu. */
export function susunBlok(jamIds, daftar) {
  const hasil = new Map();
  jamIds.forEach((jam, i) => {
    (daftar[i]?.data ?? []).forEach((r) => {
      let m = hasil.get(kunciId(r.siswa_id));
      if (!m) {
        m = { id: r.siswa_id, nama: r.nama || '-', statusId: null, catatan: '', terkunci: false, berbedaAntarJam: false, baris: [] };
        hasil.set(kunciId(r.siswa_id), m);
      }
      if (r.is_locked) m.terkunci = true;
      if (!r.absensi_mapel_id) return;
      const statusId = r.status_kehadiran_id ?? null;
      if (m.baris.length === 0) { m.statusId = statusId; m.catatan = r.catatan ?? ''; } else if (String(statusId) !== String(m.statusId)) {
        m.berbedaAntarJam = true;
      }
      m.baris.push({ jam, id: r.absensi_mapel_id, statusId, catatan: r.catatan ?? '', terkunci: Boolean(r.is_locked) });
    });
  });
  return [...hasil.values()];
}

/** Daftar `susunBlok` menurut satu jam saja (koreksi satu jam, seperti ponsel); `jam` null = seluruh blok. */
export const saringJam = (murid, jam) => (jam ? murid.flatMap((m) => {
  const baris = m.baris.filter((b) => b.jam === jam);
  return baris.length ? [{ ...m, statusId: baris[0].statusId, catatan: baris[0].catatan, berbedaAntarJam: false, baris }] : [];
}) : murid);

/**
 * Entri `PUT update`: hanya murid yang disentuh, ke tiap jam yang nilainya berbeda dari pilihan akhir. Satu PUT untuk
 * semua jam. Baris terkunci absensi harian tidak dikirim.
 */
export function rencanaUbah(murid, draf, peta, idTerkunci = []) {
  const entries = [];
  const belumAda = new Set();
  let terkunci = 0;
  murid.forEach((m) => {
    const d = draf[m.id];
    if (!d) return;
    m.baris.forEach((b) => {
      const ubah = {};
      // Pilihan guru dibandingkan menurut id: baris Terlambat tampil H, tetapi ketukan H menggantinya dengan Hadir.
      if (d.label) {
        if (peta.id[d.label] == null) belumAda.add(d.label);
        else if (String(b.statusId) !== String(peta.id[d.label])) ubah.status_kehadiran_id = peta.id[d.label];
      }
      if (d.catatan !== undefined && d.catatan.trim() !== String(b.catatan).trim()) ubah.catatan = d.catatan.trim();
      if (Object.keys(ubah).length === 0) return;
      if (b.terkunci) { terkunci += 1; idTerkunci.push(b.id); }
      else entries.push({ absensi_mapel_id: b.id, ...ubah });
    });
  });
  return { entries, terkunci, belumAda: [...belumAda] };
}

/**
 * Nilai yang berubah di server sejak dimuat pada bidang yang akan diganti guru dan belum sama dengan pilihannya.
 * Mengirimnya akan menimpa isian orang lain, jadi harus disetujui dulu. `lama` dan `baru` hasil `susunBlok`.
 */
export function selisihServer(lama, baru, draf, peta, keJam) {
  const hasil = [];
  Object.keys(draf).forEach((id) => {
    const d = draf[id];
    const dulu = lama.find((m) => String(m.id) === id);
    const kini = baru.find((m) => String(m.id) === id);
    const m = kini ?? dulu;
    if (!m) return;
    const jam = [];
    const barisLama = new Map((dulu?.baris ?? []).map((b) => [b.jam, b]));
    const barisBaru = new Map((kini?.baris ?? []).map((b) => [b.jam, b]));
    new Set([...barisLama.keys(), ...barisBaru.keys()]).forEach((idJam) => {
      const a = barisLama.get(idJam);
      const b = barisBaru.get(idJam);
      const statusBeda = Boolean(d.label)
        && (!a || !b || a.id !== b.id || String(a.statusId) !== String(b.statusId) || a.terkunci !== b.terkunci)
        && (!b || b.terkunci || String(b.statusId) !== String(peta.id[d.label]));
      const catatanBeda = d.catatan !== undefined && Boolean(b) && (!a || a.catatan !== b.catatan)
        && String(b.catatan).trim() !== d.catatan.trim();
      if (!statusBeda && !catatanBeda) return;
      const tulis = (x) => (x ? teksNilai(namaStatusId(x.statusId, peta), catatanBeda ? x.catatan : '') : '-');
      jam.push({ ke: keJam(idJam), dulu: tulis(a), kini: b?.terkunci ? 'Terkunci absensi harian' : tulis(b) });
    });
    if (jam.length) hasil.push({ id: m.id, nama: m.nama, jam: jam.sort((x, y) => x.ke - y.ke) });
  });
  return hasil;
}

/**
 * Entri PUT beserta `sebelumnya` (nilai yang dilihat guru, per murid): status, dan catatan bagi murid yang catatannya
 * ditulis. `sebelumnya` hanya memuat satu nilai per murid, jadi bila nilai antar jam berbeda, kiriman dipecah per jam.
 * Jumlahnya mengikuti jumlah jam, bukan jumlah murid.
 */
export function kelompokKirim(entries, murid) {
  const asal = new Map(murid.flatMap((m) => m.baris.map((b) => [b.id, { siswa: m.id, jam: b.jam, status: b.statusId, catatan: b.catatan }])));
  const bercatatan = new Set(entries.filter((e) => e.catatan !== undefined).map((e) => asal.get(e.absensi_mapel_id)?.siswa));
  const susun = (daftar) => {
    const sebelum = new Map();
    daftar.forEach((e) => {
      const a = asal.get(e.absensi_mapel_id);
      if (!a) return;
      const catat = bercatatan.has(a.siswa);
      if (a.status == null && !catat) return;
      sebelum.set(a.siswa, { siswa_id: a.siswa, status_kehadiran_id: a.status, ...(catat ? { catatan: a.catatan } : {}) });
    });
    return { entries: daftar, sebelumnya: [...sebelum.values()] };
  };
  const nilai = new Map();
  const bentrok = entries.some((e) => {
    const a = asal.get(e.absensi_mapel_id);
    if (!a) return false;
    const kini = JSON.stringify([String(a.status), bercatatan.has(a.siswa) ? a.catatan : '']);
    if (nilai.has(a.siswa)) return nilai.get(a.siswa) !== kini;
    nilai.set(a.siswa, kini);
    return false;
  });
  if (!bentrok) return [susun(entries)];
  const perJam = new Map();
  entries.forEach((e) => {
    const jam = asal.get(e.absensi_mapel_id)?.jam;
    perJam.set(jam, [...(perJam.get(jam) ?? []), e]);
  });
  return [...perJam.values()].map(susun);
}

/**
 * Daftar murid menurut `id-list` terbaru: murid baru ditambahkan dan yang tidak lagi ada di kelas dibuang. Kunci dan
 * status harian selalu dari server: izin yang batal tidak terbawa, murid itu harus dipilih ulang.
 */
export function gabungDaftar(murid, daftar) {
  const terbaru = new Map();
  daftar.forEach((d) => (d?.data ?? []).forEach((r) => {
    const k = kunciId(r.siswa_id);
    const lama = terbaru.get(k);
    if (!lama || (!lama.absensi_mapel_id && r.absensi_mapel_id)) terbaru.set(k, { ...r, is_locked: Boolean(r.is_locked || lama?.is_locked) });
  }));
  const ada = new Set(murid.map((m) => kunciId(m.id)));
  const baru = [...terbaru].filter(([k]) => !ada.has(k)).map(([, r]) => ({
    id: r.siswa_id, nama: r.nama || '-', statusId: r.status_kehadiran_id ?? null, catatan: r.catatan ?? '', terkunci: Boolean(r.is_locked),
  }));
  const lama = murid.filter((m) => terbaru.has(kunciId(m.id))).map((m) => {
    const r = terbaru.get(kunciId(m.id));
    if (r.is_locked) return { ...m, terkunci: true, statusId: r.status_kehadiran_id ?? null, catatan: r.catatan ?? '' };
    return m.terkunci ? { ...m, terkunci: false, statusId: null, catatan: '' } : m;
  });
  return [...lama, ...baru];
}

/** Pengecualian (jam, murid) hanya berlaku selama jam itu punya baris murid tersebut. */
export function saringPengecualian(kecuali, jamIds, daftar) {
  return Object.fromEntries(Object.entries(kecuali).map(([jam, ids]) => {
    const berisi = new Set((daftar[jamIds.indexOf(jam)]?.data ?? []).filter((r) => r.absensi_mapel_id).map((r) => kunciId(r.siswa_id)));
    return [jam, ids.filter((id) => berisi.has(id))];
  }).filter(([, ids]) => ids.length));
}

/** Menambah ke `kecuali` murid yang sudah berbaris di jam itu, sehingga sisa dihitung per pasangan murid dan jam. */
export function kecualikanBerbaris(kecuali, jamIds, daftar) {
  return Object.fromEntries(jamIds.map((jam, i) => [jam, [...new Set([
    ...(kecuali[jam] ?? []), ...(daftar[i]?.data ?? []).filter((r) => r.absensi_mapel_id).map((r) => kunciId(r.siswa_id)),
  ])]]));
}

/** Murid yang belum punya status pada jam yang akan ditulis dan belum berisi baris di jam itu. */
export function belumLengkap({ murid, entri, jamIds, daftar, kecuali }) {
  const punya = new Set(entri.map((e) => kunciId(e.siswa_id)));
  return murid.filter((m) => !m.terkunci && !punya.has(kunciId(m.id)) && jamIds.some((jam, i) => (
    !kecuali[jam]?.includes(kunciId(m.id))
    && !(daftar[i]?.data ?? []).some((r) => kunciId(r.siswa_id) === kunciId(m.id) && r.absensi_mapel_id)
  )));
}

/** Sasaran jurnal dari jam yang absensinya barusan ditulis server (sama dengan aplikasi ponsel). */
export function sasaranJurnal(jamTertulis, jadwalId) {
  const jam = [...new Set(jamTertulis ?? [])];
  if (jam.length === 1) return { jadwal_pelajaran_id: jam[0], apply_block: false };
  return { jadwal_pelajaran_id: jam.length === 0 || jam.includes(jadwalId) ? jadwalId : jam[0], apply_block: true };
}
