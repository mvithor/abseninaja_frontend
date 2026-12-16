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

/** Satu baris per murid yang berbeda: jam ke berapa, nilai tersimpan pada jam pertama yang berbeda, dan isian guru. */
export function susunBeda({ konflik, jamIds, daftar, murid, draf, peta }) {
  const hasil = new Map();
  (Array.isArray(konflik) ? konflik : []).forEach((k) => {
    const m = murid.find((x) => kunciId(x.id) === kunciId(k.siswa_id));
    const urutan = jamIds.indexOf(k.jadwal_pelajaran_id);
    const baris = (daftar[urutan]?.data ?? []).find((r) => kunciId(r.siswa_id) === kunciId(k.siswa_id));
    let butir = hasil.get(kunciId(k.siswa_id));
    if (!butir) {
      const label = m ? pilihanMurid(m, draf, peta) : null;
      const simpan = baris?.status_kehadiran_id;
      butir = {
        id: m?.id ?? k.siswa_id,
        nama: m?.nama ?? baris?.nama ?? '-',
        harian: false,
        jam: [],
        tersimpan: NAMA_STATUS[labelId(simpan, peta)] ?? peta.nama[String(simpan)] ?? '-',
        isian: NAMA_STATUS[label] ?? peta.nama[String(m?.statusId)] ?? '-',
      };
      hasil.set(kunciId(k.siswa_id), butir);
    }
    if (k.sebab === 'harian') butir.harian = true;
    if (urutan >= 0) butir.jam.push(urutan + 1);
  });
  return [...hasil.values()];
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

/**
 * Entri `PUT update`: hanya murid yang disentuh, ke tiap jam yang nilainya berbeda dari pilihan akhir. Satu PUT untuk
 * semua jam. Baris terkunci absensi harian tidak dikirim.
 */
export function rencanaUbah(murid, draf, peta) {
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
      if (b.terkunci) terkunci += 1;
      else entries.push({ absensi_mapel_id: b.id, ...ubah });
    });
  });
  return { entries, terkunci, belumAda: [...belumAda] };
}

/** Murid pilihan guru yang barisnya berubah di server sejak dimuat dan kini tidak sama: mengirimnya akan menimpa. */
export function dikoreksiLain(lama, baru, draf, peta) {
  const sebelum = new Map(lama.flatMap((m) => m.baris).map((b) => [b.id, b]));
  return baru.filter((m) => {
    const d = draf[m.id];
    if (!d) return false;
    return m.baris.some((b) => {
      const dulu = sebelum.get(b.id);
      const statusBeda = Boolean(d.label) && (!dulu || String(dulu.statusId) !== String(b.statusId) || dulu.terkunci !== b.terkunci)
        && (b.terkunci || labelId(b.statusId, peta) !== d.label);
      const catatanBeda = d.catatan !== undefined && Boolean(dulu) && dulu.catatan !== b.catatan && b.catatan !== d.catatan.trim();
      return statusBeda || catatanBeda;
    });
  }).map((m) => m.id);
}

/** Sasaran jurnal dari jam yang absensinya barusan ditulis server (sama dengan aplikasi ponsel). */
export function sasaranJurnal(jamTertulis, jadwalId) {
  const jam = [...new Set(jamTertulis ?? [])];
  if (jam.length === 1) return { jadwal_pelajaran_id: jam[0], apply_block: false };
  return { jadwal_pelajaran_id: jam.length === 0 || jam.includes(jadwalId) ? jadwalId : jam[0], apply_block: true };
}
