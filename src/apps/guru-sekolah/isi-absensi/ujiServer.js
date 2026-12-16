// Alat uji layar isi absensi: server tiruan bagian 71 (lewat klien HTTP tiruan) dan pemasang komponen dengan kueri tiruan
// yang menjalankan queryFn sungguhan. Semua nama karangan. Hanya diimpor berkas uji.
import { renderDangkal } from '../../../utils/ujiKomponen.js';

export const STATUS = [
  { id: 1, nama_status: 'Hadir', is_global: true }, { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
  { id: 4, nama_status: 'Terlambat', is_global: true },
];

export const galat = (status, data = {}) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });

/** Jam dari server yang hanya mengirim `bisa_diisi` (belum menerima `jadwal_ids`). */
export const jamKe = (n, lain = {}) => ({
  jadwal_id: `j${n}`, jam_ke: n, jam_mulai: '07:10', jam_selesai: '07:55', absensi_sudah_diisi: false, jurnal_id: null, jurnal_lengkap: false,
  bisa_diisi: true, ...lain,
});
/** Jam dari server baru: kelayakan absensi dan jurnal terpisah, `jadwal_ids` diterima. */
export const jamBaruKe = (n, lain = {}) => jamKe(n, { bisa_diisi_absensi: true, bisa_diisi_jurnal: true, ...lain });

export const blok = (lain = {}) => ({
  id: 'j1', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10', jam_selesai: '08:40', mapel: 'Matematika', kelas: 'X Contoh',
  keadaan: 'dapat_diisi', izin_guru: false, absensi_sudah_diisi: false, jurnal_sudah_diisi: false, jurnal_id: null, ...lain,
});

export const jurnalTersimpan = ({ materi = 'Lama', catatan = null, tp = [], kegiatan = [], jam = 'j1' } = {}) => ({
  materi, catatan, dapat_ubah_pilihan: true, jadwal_pelajaran_id: jam,
  pilihan: { tp: tp.map((n) => ({ lad_tp_ref: n, tp_kode: `TP ${n}`, tp_rumusan: 'r' })), kegiatan, kegiatan_lainnya: null },
});

/**
 * `isi`: baris absensi mapel per jam; `harian`: status izin atau sakit harian per murid (terkunci). `saat[rute]` dipanggil
 * sebelum rute dijawab (perubahan di sela operasi); `tolak[rute]` mengembalikan galat untuk dilempar.
 */
export function serverTiruan({ murid = ['a', 'b'], isi = {} } = {}) {
  const s = {
    murid: [...murid], blokIds: ['j1', 'j2'], baris: { j1: {}, j2: {}, j3: {} }, harian: {}, tulis: [], saat: {}, tolak: {}, jurnalRinci: {},
    jurnalAda: false,
    tp: [{ id: 1, urutan: 1, kode: 'TP 1', rumusan: 'r' }, { id: 2, urutan: 2, kode: 'TP 2', rumusan: 'r' }],
  };
  Object.entries(isi).forEach(([jam, nilai]) => {
    Object.entries(nilai).forEach(([id, v]) => { s.baris[jam][id] = typeof v === 'object' ? v : { status: v, catatan: null }; });
  });
  const baris = (id, r) => {
    const harian = s.harian[id];
    return {
      siswa_id: id, nama: `Murid ${id.toUpperCase()}`, status_kehadiran_id: harian ?? r?.status ?? null, catatan: r?.catatan ?? null,
      is_locked: Boolean(harian),
    };
  };
  const jawab = {
    status: () => ({ data: STATUS }),
    roster: () => ({ meta: { tanggal: '2026-12-16', block_ids: s.blokIds }, data: s.murid.map((id) => baris(id, s.baris.j1[id])) }),
    idList: ({ params }) => {
      const jam = params.jadwal_pelajaran_id;
      return {
        data: s.murid.map((id) => ({ ...baris(id, s.baris[jam][id]), absensi_mapel_id: s.baris[jam][id] ? `${jam}:${id}` : null })),
      };
    },
    submit: ({ badan }) => {
      const jam = badan.apply_block ? s.blokIds : [badan.jadwal_pelajaran_id];
      jam.forEach((j) => badan.entries.forEach((e) => { s.baris[j][e.siswa_id] ??= { status: e.status_kehadiran_id, catatan: e.catatan ?? null }; }));
      return { applied_to: jam };
    },
    pilihan: () => ({
      meta: { maks_tp: 3, jurnal_ada: s.jurnalAda, blok_jadwal_ids: s.blokIds },
      data: { bab: [{ id: 1, urutan: 1, nama: 'Bab', tp: s.tp }], kegiatan: [{ kode: 'diskusi', label: 'Diskusi' }] },
    }),
    kirimJurnal: ({ badan }) => {
      const jam = badan.apply_block ? s.blokIds : [badan.jadwal_pelajaran_id];
      s.jurnalAda = true;
      jam.forEach((j) => { s.jurnalRinci[`u-${j}`] = jurnalTersimpan({ materi: badan.materi, jam: j }); });
      return { data: jam.map((j) => ({ id: `u-${j}`, jadwal_pelajaran_id: j })) };
    },
    jurnal: ({ id }) => ({ data: structuredClone(s.jurnalRinci[id]) }),
  };
  const jalur = (url) => {
    const j = url.replace('/api/v1/guru/', '');
    return {
      'absensi-mapel/status-kehadiran': ['status'],
      'absensi-mapel/roster': ['roster'],
      'absensi-mapel/id-list': ['idList'],
      'absensi-mapel/submit': ['submit'],
      'jurnal-harian/pilihan': ['pilihan'],
      'jurnal-harian/submit': ['kirimJurnal'],
    }[j] ?? ['jurnal', j.split('/')[1]];
  };
  const layani = async (metode, url, badan, konfig) => {
    // Sama dengan interceptor permintaan aplikasi: permintaan dari sesi yang sudah berganti tidak dikirim.
    if (konfig?.sesiMasihSama?.() === false) throw Object.assign(new Error('batal'), { code: 'ERR_CANCELED', tanpaKirim: true });
    const [rute, id] = jalur(url);
    if (metode !== 'get') s.tulis.push([metode === 'put' ? 'put' : rute, structuredClone(badan)]);
    await s.saat[rute]?.({ badan, params: konfig?.params });
    const g = s.tolak[rute]?.({ badan, params: konfig?.params });
    if (g) throw g;
    return { data: jawab[rute]({ badan, params: konfig?.params, id }) };
  };
  s.klien = {
    get: (url, konfig) => layani('get', url, undefined, konfig),
    post: (url, badan, konfig) => layani('post', url, badan, konfig),
    put: (url, badan, konfig) => layani('put', url, badan, konfig),
  };
  return s;
}

/**
 * Memasang satu hook atau komponen. Kueri tiruan menyimpan data per kunci; `tunggu()` menjalankan queryFn kueri aktif
 * yang belum berisi lalu menggambar ulang.
 */
export function pasang(fungsi, props) {
  const toko = new Map();
  const galatToko = new Map();
  const aktif = new Map();
  const kunciTeks = (k) => JSON.stringify(k);
  const ambil = async (opsi) => {
    const k = kunciTeks(opsi.queryKey);
    try {
      toko.set(k, await opsi.queryFn());
      galatToko.delete(k);
      return { data: toko.get(k), isError: false };
    } catch (error) {
      galatToko.set(k, error);
      return { data: toko.get(k), isError: true, error };
    }
  };
  globalThis.__uji = {
    queryClient: { setQueryData: (k, v) => toko.set(kunciTeks(k), v) },
    useQuery: (opsi) => {
      const k = kunciTeks(opsi.queryKey);
      if (opsi.enabled !== false) aktif.set(k, opsi);
      return { data: toko.get(k), error: galatToko.get(k) ?? null, isError: galatToko.has(k), refetch: () => ambil(opsi) };
    },
  };
  let propsKini = props;
  let nilai;
  const layar = renderDangkal(() => { nilai = fungsi(propsKini); return null; });
  const tunggu = async () => {
    for (let i = 0; i < 5; i += 1) {
      for (const [k, opsi] of aktif) if (!toko.has(k) && !galatToko.has(k)) await ambil(opsi);
      layar.render();
    }
  };
  return {
    nilai: () => nilai, tunggu, gambar: () => layar.render(), bongkar: () => layar.bongkar(),
    ganti: (baru) => { propsKini = { ...propsKini, ...baru }; layar.render(); },
  };
}
