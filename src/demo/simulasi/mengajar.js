// Isian guru dari layar Isi absensi: absensi murid (`absensi-mapel/submit` dan `update`) serta jurnal mengajar
// (`jurnal-harian/submit` dan `PUT :id`). Yang ikut berubah: jadwal hari ini, daftar murid per jam, rincian dan riwayat
// jurnal. Kehadiran guru (presensi pegawai) tidak disimulasikan.
import { badanJson, jawab, larik, rekamanDi, ubahRekaman } from './bantu.js';

const ABSENSI = '/api/v1/guru/absensi-mapel';
const JURNAL = '/api/v1/guru/jurnal-harian';
const JADWAL = '/api/v1/guru/jadwal-hari-ini';
const RIWAYAT = `${JURNAL}/history`;
const PILIHAN = `${JURNAL}/pilihan`;
const UBAH_JURNAL = /^\/api\/v1\/guru\/jurnal-harian\/([^/]+)$/;
const PERAN_GURU = ['guru', 'guru-piket'];

const param = (query, nama) => new URLSearchParams(query).get(nama);
const kunciJam = (query) => `${param(query, 'jadwal_pelajaran_id')}|${param(query, 'tanggal')}`;

/** Rekaman per jam (`roster`, `id-list`, `pilihan`): yang bertanggal sama didahulukan. */
function rekamanJam(toko, jalur, jamIds, tanggal) {
  const cocok = rekamanDi(toko, jalur).filter((r) => jamIds.includes(param(r.query, 'jadwal_pelajaran_id')));
  return cocok.find((r) => param(r.query, 'tanggal') === tanggal) ?? cocok[0];
}

/** Blok jadwal hari ini yang memuat jam itu; null bila jadwal tidak terekam atau tanggalnya lain. */
function blokHari(toko, jamId, tanggal) {
  const jadwal = toko.ambil(JADWAL);
  if (jadwal?.meta?.tanggal && jadwal.meta.tanggal !== tanggal) return null;
  return larik(jadwal?.data).find((b) => (b.jadwal_ids ?? [b.id]).includes(jamId)) ?? null;
}

/** Menerapkan `ubahJam` pada jam yang ditulis dan `tanda` pada bloknya, yang dibaca dasbor dan layar isi. */
function ubahJadwal(toko, tanggal, jamIds, ubahJam, tanda) {
  ubahRekaman(toko, rekamanDi(toko, JADWAL), (isi) => {
    if (isi?.meta?.tanggal && isi.meta.tanggal !== tanggal) return undefined;
    let kena = false;
    const data = larik(isi?.data).map((b) => {
      const milik = (b.jadwal_ids ?? [b.id]).filter((id) => jamIds.includes(id));
      if (!milik.length) return b;
      kena = true;
      const jam = larik(b.jam).map((j) => (milik.includes(j.jadwal_id) ? ubahJam(j, j.jadwal_id) : j));
      const baru = { ...b, ...(b.jam ? { jam } : {}), ...tanda(b, milik) };
      if (baru.absensi_sudah_diisi && baru.jurnal_sudah_diisi && larik(baru.jam).every(tuntas)) baru.keadaan = 'selesai';
      return baru;
    });
    return kena ? { ...isi, data } : undefined;
  });
}

/** Jam yang sudah terisi lengkap, atau yang memang tidak diisi (bukan KBM). */
const tuntas = (j) => Boolean(j.absensi_sudah_diisi && j.jurnal_id)
  || (!j.absensi_sudah_diisi && !j.jurnal_id
    && (j.bisa_diisi_absensi ?? j.bisa_diisi) === false && (j.bisa_diisi_jurnal ?? j.bisa_diisi) === false);

const segarkanJam = (j) => ({
  ...j,
  jurnal_lengkap: Boolean(j.absensi_sudah_diisi && j.jurnal_id),
  bisa_diisi: Boolean(j.bisa_diisi_absensi || j.bisa_diisi_jurnal),
});

/* ---------- Absensi ---------- */

const barisId = (jamId, tanggal, siswaId) => `demo-abs-${jamId}-${tanggal}-${siswaId}`;

/** Jam yang ditulis: seluruh blok (tanpa jam bukan KBM) atau satu jam. */
function jamAbsensi(isian, blok, roster) {
  const id = isian.jadwal_pelajaran_id;
  if (!isian.apply_block) return [id];
  const semua = [isian.jadwal_ids, roster?.meta?.block_ids, blok?.jadwal_ids].find((x) => x?.length) ?? [id];
  const bukanKbm = new Set(larik(blok?.jam)
    .filter((j) => !j.absensi_sudah_diisi && (j.bisa_diisi_absensi ?? j.bisa_diisi) === false)
    .map((j) => j.jadwal_id));
  return semua.filter((jam) => !bukanKbm.has(jam));
}

function kirimAbsensi(isian, toko) {
  const { jadwal_pelajaran_id: jamId, tanggal, entries } = isian;
  if (!jamId || !tanggal || !Array.isArray(entries) || !entries.length) return null;
  const blok = blokHari(toko, jamId, tanggal);
  const roster = (rekamanJam(toko, `${ABSENSI}/roster`, [jamId], tanggal)
    ?? rekamanJam(toko, `${ABSENSI}/roster`, blok?.jadwal_ids ?? [], tanggal))?.data;
  // Tanpa daftar murid terekam, nama murid tidak diketahui.
  if (!Array.isArray(roster?.data)) return null;
  const sasaran = jamAbsensi(isian, blok, roster);
  if (!sasaran.length) return null;
  const entri = new Map(entries.map((e) => [String(e.siswa_id), e]));

  const isiBaris = (baris) => {
    const e = entri.get(String(baris.siswa_id));
    if (!e || baris.is_locked) return baris;
    return { ...baris, status_kehadiran_id: e.status_kehadiran_id, ...(e.catatan !== undefined ? { catatan: e.catatan } : {}) };
  };

  // Untuk melengkapi jam lain hanya rekaman bertanggal sama yang dihitung ada.
  const rekamanSetanggal = (jalur, jam) => {
    const r = rekamanJam(toko, jalur, [jam], tanggal);
    return r && param(r.query, 'tanggal') === tanggal ? r : null;
  };
  const rekamanDaftar = (jam) => rekamanSetanggal(`${ABSENSI}/id-list`, jam);
  const tulisDaftarJam = (jam, lama, data) => {
    const { penggantian, fitur, diblokir_kalender: kalender, guru_berizin: berizin } = roster.meta ?? {};
    const meta = lama?.data?.meta ?? {
      tanggal,
      kelas: roster.meta?.kelas ?? blok?.kelas ?? '-',
      mata_pelajaran: blok?.mapel ?? '-',
      total_siswa: data.length,
      diblokir_kalender: kalender ?? false,
      guru_berizin: berizin ?? false,
      ...(fitur ? { fitur } : {}),
      ...(penggantian ? { penggantian } : {}),
    };
    toko.ganti(`${ABSENSI}/id-list`, lama?.query ?? `jadwal_pelajaran_id=${jam}&tanggal=${tanggal}`, {
      meta: { ...meta, existing_records: data.filter((r) => r.absensi_mapel_id).length },
      data,
    });
  };

  sasaran.forEach((jam) => {
    const lama = rekamanDaftar(jam);
    const sebelum = new Map(larik(lama?.data?.data).map((r) => [String(r.siswa_id), r]));
    tulisDaftarJam(jam, lama, roster.data.map((murid) => {
      const dasar = isiBaris(sebelum.get(String(murid.siswa_id)) ?? { ...murid, absensi_mapel_id: null });
      return {
        ...dasar,
        absensi_mapel_id: dasar.absensi_mapel_id
          ?? (dasar.status_kehadiran_id == null ? null : barisId(jam, tanggal, murid.siswa_id)),
      };
    }));
  });

  // Sesudah tersimpan, layar membaca daftar SEMUA jam blok dan dapat meminta daftar murid jam yang masih kosong.
  const terisi = new Set(larik(blok?.jam).filter((j) => j.absensi_sudah_diisi).map((j) => j.jadwal_id));
  const kosong = [...new Set([...larik(blok?.jadwal_ids), ...larik(roster.meta?.block_ids)])]
    .filter((jam) => !sasaran.includes(jam) && !terisi.has(jam));
  kosong.forEach((jam) => {
    if (!rekamanDaftar(jam)) tulisDaftarJam(jam, null, roster.data.map((murid) => ({ ...murid, absensi_mapel_id: null })));
    if (!rekamanSetanggal(`${ABSENSI}/roster`, jam)) {
      toko.ganti(`${ABSENSI}/roster`, `jadwal_pelajaran_id=${jam}&tanggal=${tanggal}`, roster);
    }
  });
  const rosterSasaran = rekamanDi(toko, `${ABSENSI}/roster`)
    .filter((r) => sasaran.includes(param(r.query, 'jadwal_pelajaran_id')) && param(r.query, 'tanggal') === tanggal);
  ubahRekaman(toko, rosterSasaran, (isi) => ({ ...isi, data: larik(isi?.data).map(isiBaris) }));

  ubahJadwal(
    toko, tanggal, sasaran,
    (j) => segarkanJam({ ...j, absensi_sudah_diisi: true, bisa_diisi_absensi: false }),
    () => ({ absensi_sudah_diisi: true }),
  );

  return jawab(201, {
    message: 'Absensi mapel tersimpan', updated: entries.length * sasaran.length,
    applied_to: sasaran, block_size: sasaran.length, absensi_guru: null,
  });
}

function ubahAbsensi(isian, toko) {
  const entri = new Map(larik(isian.entries).map((e) => [String(e.absensi_mapel_id), e]));
  if (!entri.size) return null;
  const hasil = new Map();
  const tertulis = new Map(); // "jam|tanggal|murid" -> entri, untuk daftar murid jam itu

  ubahRekaman(toko, rekamanDi(toko, `${ABSENSI}/id-list`), (isi, query) => {
    let kena = false;
    const data = larik(isi?.data).map((r) => {
      const e = r.absensi_mapel_id == null ? null : entri.get(String(r.absensi_mapel_id));
      if (!e) return r;
      if (r.is_locked) {
        hasil.set(String(r.absensi_mapel_id), 'locked');
        return r;
      }
      hasil.set(String(r.absensi_mapel_id), 'updated');
      kena = true;
      tertulis.set(`${kunciJam(query)}|${r.siswa_id}`, e);
      return {
        ...r,
        ...(e.status_kehadiran_id !== undefined ? { status_kehadiran_id: e.status_kehadiran_id } : {}),
        ...(e.catatan !== undefined ? { catatan: e.catatan } : {}),
      };
    });
    return kena ? { ...isi, data } : undefined;
  });
  if (!hasil.size) return null;

  ubahRekaman(toko, rekamanDi(toko, `${ABSENSI}/roster`), (isi, query) => {
    let kena = false;
    const data = larik(isi?.data).map((r) => {
      const e = tertulis.get(`${kunciJam(query)}|${r.siswa_id}`);
      if (!e) return r;
      kena = true;
      return {
        ...r,
        ...(e.status_kehadiran_id !== undefined ? { status_kehadiran_id: e.status_kehadiran_id } : {}),
        ...(e.catatan !== undefined ? { catatan: e.catatan } : {}),
      };
    });
    return kena ? { ...isi, data } : undefined;
  });

  const results = [...entri.keys()].map((id) => ({ id, status: hasil.get(id) ?? 'invalid' }));
  const hitung = (status) => results.filter((r) => r.status === status).length;
  return jawab(200, {
    message: 'Absensi Mapel Berhasil Diperbarui',
    summary: { updated: hitung('updated'), locked: hitung('locked'), invalid: hitung('invalid') },
    results,
  });
}

/* ---------- Jurnal ---------- */

const jurnalBaruId = (jamId, tanggal) => `demo-jurnal-${jamId}-${tanggal}`;

/** `pilihan` pada rincian jurnal dari kode yang dipilih dan daftar TP yang ditawarkan; null bila ada TP tak dikenal. */
function susunPilihan(isian, lama, tawaran) {
  const dikenal = new Map([
    ...larik(tawaran?.data?.bab).flatMap((b) => larik(b.tp))
      .map((t) => [String(t.id), { lad_tp_ref: t.id, tp_kode: t.kode, tp_rumusan: t.rumusan }]),
    ...larik(lama?.tp).map((t) => [String(t.lad_tp_ref), t]),
  ]);
  if (larik(isian.tp_ref).some((id) => !dikenal.has(String(id)))) return null;
  const tp = isian.tp_ref
    ? isian.tp_ref.map((id, i) => ({ ...dikenal.get(String(id)), urutan: i + 1 }))
    : larik(lama?.tp);
  const kegiatan = isian.kegiatan ?? larik(lama?.kegiatan);
  return {
    sumber_isian: lama?.sumber_isian ?? null,
    kegiatan,
    kegiatan_lainnya: kegiatan.includes('lainnya') ? (isian.kegiatan_lainnya ?? lama?.kegiatan_lainnya ?? null) : null,
    tp,
  };
}

/** Riwayat yang pasti memuat jurnal tanggal itu: halaman pertama tanpa saringan semester. */
function riwayatMemuat(query, tanggal) {
  const p = new URLSearchParams(query);
  if ([...p.keys()].some((k) => !['highlight', 'date', 'month', 'year'].includes(k))) return false;
  if (p.has('date') && p.get('date') !== tanggal) return false;
  if (p.has('year') && Number(p.get('year')) !== Number(tanggal.slice(0, 4))) return false;
  return !p.has('month') || Number(p.get('month')) === Number(tanggal.slice(5, 7));
}

function kirimJurnal(isian, toko) {
  const { jadwal_pelajaran_id: jamId, tanggal } = isian;
  if (!jamId || !tanggal) return null;
  const blok = blokHari(toko, jamId, tanggal);
  // Kelas, mapel, dan jam jurnal dibaca dari jadwal hari ini.
  if (!blok) return null;
  const diminta = isian.apply_block ? (isian.jadwal_ids ?? blok.jadwal_ids ?? [jamId]) : [jamId];
  const sudah = new Set(larik(blok.jam).filter((j) => j.jurnal_id).map((j) => j.jadwal_id));
  const sasaran = diminta.filter((id) => !sudah.has(id));
  if (!sasaran.length || (!blok.jam && blok.jurnal_sudah_diisi)) {
    return jawab(409, { message: 'Jurnal jam ini sudah diisi.' });
  }
  const tawaran = rekamanJam(toko, PILIHAN, [jamId, ...larik(blok.jadwal_ids)], tanggal)?.data;
  const pilihan = susunPilihan(isian, null, tawaran);
  if (!pilihan) return null;

  const materi = isian.materi ?? '';
  const catatan = isian.catatan ?? null;
  const baris = sasaran.map((jam) => ({
    id: jurnalBaruId(jam, tanggal), jadwal_pelajaran_id: jam, tanggal, materi, catatan,
  }));
  baris.forEach((b) => {
    const jam = larik(blok.jam).find((j) => j.jadwal_id === b.jadwal_pelajaran_id) ?? blok;
    toko.ganti(`${JURNAL}/${b.id}`, '', {
      data: {
        ...b,
        durasi_jam: 1,
        kelas: blok.kelas ?? '-',
        mapel: blok.mapel ?? '-',
        jam_mulai: jam.jam_mulai,
        jam_selesai: jam.jam_selesai,
        pilihan,
        dapat_ubah_pilihan: true,
        dapat_ubah_jurnal: true,
        dapat_ubah_absensi: true,
        versi: `demo-${Date.now()}`,
      },
    });
    if (tawaran) {
      toko.ganti(PILIHAN, `jurnal_id=${b.id}`, {
        ...tawaran, meta: { ...tawaran.meta, jadwal_pelajaran_id: b.jadwal_pelajaran_id, jurnal_ada: true },
      });
    }
  });

  ubahJadwal(
    toko, tanggal, sasaran,
    (j, id) => segarkanJam({ ...j, jurnal_id: jurnalBaruId(id, tanggal), bisa_diisi_jurnal: false }),
    (b, milik) => ({ jurnal_sudah_diisi: true, jurnal_id: b.jurnal_id ?? jurnalBaruId(milik[0], tanggal) }),
  );

  const butir = {
    tanggal,
    mapel: blok.mapel ?? '-',
    kelas: blok.kelas ?? '-',
    jam_mulai: blok.jam_mulai,
    jam_selesai: blok.jam_selesai,
    block_id: blok.id,
    slot_count: baris.length,
    materi,
    jurnal_ids: baris.map((b) => b.id),
  };
  const riwayat = rekamanDi(toko, RIWAYAT).filter((r) => riwayatMemuat(r.query, tanggal));
  ubahRekaman(toko, riwayat, (isi) => (Array.isArray(isi?.data) ? { ...isi, data: [butir, ...isi.data] } : undefined));

  return jawab(201, {
    message: 'Jurnal harian tersimpan', data: baris, applied_to: sasaran, block_size: sasaran.length, absensi_guru: [],
  });
}

function ubahJurnal(id, isian, toko) {
  const jalur = `${JURNAL}/${encodeURIComponent(id)}`;
  const rinci = toko.ambil(jalur)?.data;
  if (!rinci) return null;
  const tawaran = (rekamanDi(toko, PILIHAN).find((r) => param(r.query, 'jurnal_id') === id)
    ?? rekamanJam(toko, PILIHAN, [rinci.jadwal_pelajaran_id], rinci.tanggal))?.data;
  const adaPilihan = ['tp_ref', 'kegiatan', 'kegiatan_lainnya'].some((k) => isian[k] !== undefined);
  const pilihan = adaPilihan ? susunPilihan(isian, rinci.pilihan, tawaran) : rinci.pilihan;
  if (adaPilihan && !pilihan) return null;
  const ubahan = {
    ...(isian.materi !== undefined ? { materi: isian.materi } : {}),
    ...(isian.catatan !== undefined ? { catatan: isian.catatan } : {}),
  };

  // Server menulis ke semua jurnal satu blok pada tanggal yang sama (jadwal hari ini, atau satu butir riwayat).
  const blok = blokHari(toko, rinci.jadwal_pelajaran_id, rinci.tanggal);
  const seButir = rekamanDi(toko, RIWAYAT).flatMap((r) => larik(r.data?.data))
    .filter((b) => larik(b.jurnal_ids).map(String).includes(id)).flatMap((b) => b.jurnal_ids);
  const sekelompok = [...new Set([id, ...larik(blok?.jam).map((j) => j.jurnal_id), ...seButir].filter(Boolean).map(String))];
  const versi = `demo-${Date.now()}`;
  sekelompok.forEach((jurnalId) => {
    ubahRekaman(toko, rekamanDi(toko, `${JURNAL}/${encodeURIComponent(jurnalId)}`), (isi) => (
      isi?.data && isi.data.tanggal === rinci.tanggal
        ? { ...isi, data: { ...isi.data, ...ubahan, ...(adaPilihan ? { pilihan } : {}), versi } }
        : undefined
    ));
  });

  if (ubahan.materi !== undefined) {
    ubahRekaman(toko, rekamanDi(toko, RIWAYAT), (isi) => {
      const kena = (b) => larik(b.jurnal_ids).some((x) => sekelompok.includes(String(x)));
      if (!larik(isi?.data).some(kena)) return undefined;
      return { ...isi, data: isi.data.map((b) => (kena(b) ? { ...b, materi: ubahan.materi } : b)) };
    });
  }
  return jawab(200, { message: 'Jurnal harian diperbarui' });
}

export function tanganiMengajar({ metode, jalur, badan, peran, toko }) {
  const isian = badanJson(badan);
  if (!PERAN_GURU.includes(peran) || !isian) return null;
  if (metode === 'POST' && jalur === `${ABSENSI}/submit`) return kirimAbsensi(isian, toko);
  if (metode === 'PUT' && jalur === `${ABSENSI}/update`) return ubahAbsensi(isian, toko);
  if (metode === 'POST' && jalur === `${JURNAL}/submit`) return kirimJurnal(isian, toko);
  const jurnal = metode === 'PUT' && UBAH_JURNAL.exec(jalur);
  return jurnal ? ubahJurnal(decodeURIComponent(jurnal[1]), isian, toko) : null;
}
