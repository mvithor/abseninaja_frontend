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

const teksNilai = (status, catatan) => (catatan ? `${status}, catatan: ${catatan}` : status);
/** Nama status asli dari master (Terlambat tidak disamarkan menjadi Hadir). */
const namaStatusId = (id, peta) => peta.nama[String(id)] ?? '-';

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

/** Daftar terbaru sama dengan yang diperlihatkan: murid, status, dan kunci izin atau sakit harian. */
export function daftarSama(tampil, kini) {
  const sidik = (daftar) => daftar.map((m) => `${kunciId(m.id)}:${m.statusId ?? ''}:${m.terkunci}`).sort().join('|');
  return sidik(tampil) === sidik(kini);
}

/** Pilihan guru yang masih berlaku: muridnya masih ada dan kunci hariannya tidak berubah. */
export function drafBerlaku(draf, tampil, kini) {
  const kunci = new Map(tampil.map((m) => [String(m.id), m.terkunci]));
  return Object.fromEntries(Object.entries(draf).filter(([id]) => kini.some((m) => String(m.id) === id && m.terkunci === kunci.get(id))));
}
