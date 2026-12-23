// Alat uji layar isi absensi: server tiruan bagian 71 dan pemasang hook dengan kueri tiruan yang menjalankan queryFn
// sungguhan. Semua nama karangan. Hanya diimpor berkas uji.
import { renderDangkal } from '../../../utils/ujiKomponen.js';

export const STATUS = [
  { id: 1, nama_status: 'Hadir', is_global: true }, { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
];

export const galat = (status, data = {}) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });

export const jamKe = (n, lain = {}) => ({
  jadwal_id: `j${n}`, jam_ke: n, jam_mulai: '07:10', jam_selesai: '07:55', absensi_sudah_diisi: false, jurnal_id: null, jurnal_lengkap: false,
  bisa_diisi: true, ...lain,
});

export const blok = (lain = {}) => ({
  id: 'j1', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10', jam_selesai: '08:40', mapel: 'Matematika', kelas: 'X Contoh',
  keadaan: 'dapat_diisi', izin_guru: false, absensi_sudah_diisi: false, jurnal_sudah_diisi: false, jurnal_id: null, ...lain,
});

export function serverTiruan({ murid = ['a', 'b'], isi = {}, status = STATUS } = {}) {
  const s = {
    murid: [...murid], baris: { j1: {}, j2: {}, j3: {} }, tulis: [], tolak: {}, jurnalRinci: {}, pilihanData: {
      meta: { maks_tp: 3 }, data: { bab: [{ id: 1, urutan: 1, nama: 'Bab', tp: [{ id: 1, urutan: 1, kode: 'TP 1', rumusan: 'r' }, { id: 2, urutan: 2, kode: 'TP 2', rumusan: 'r' }] }], kegiatan: [{ kode: 'diskusi', label: 'Diskusi' }, { kode: 'praktik', label: 'Praktik' }] },
    },
  };
  Object.entries(isi).forEach(([jam, nilai]) => {
    Object.entries(nilai).forEach(([id, v]) => { s.baris[jam][id] = typeof v === 'object' ? v : { status: v, catatan: null }; });
  });
  const nama = (id) => `Murid ${id.toUpperCase()}`;
  s.harian = {}; // izin atau sakit harian per murid: { id: statusId }
  s.blokIds = ['j1', 'j2'];
  s.saat = {};
  const baris = (id, r) => ({
    siswa_id: id, nama: nama(id), status_kehadiran_id: s.harian[id] ?? r?.status ?? null, catatan: r?.catatan ?? null,
    is_locked: Boolean(s.harian[id]),
  });
  const coba = (rute, badan) => {
    const g = s.tolak[rute]?.(badan);
    if (g) throw g;
  };
  s.api = {
    status: async () => status,
    roster: async (jam = 'j1') => ({
      meta: { tanggal: '2026-12-16', block_ids: s.blokIds },
      data: s.murid.map((id) => baris(id, s.baris[jam][id])),
    }),
    idList: async (jam) => {
      coba('idList', jam);
      return {
        data: s.murid.map((id) => ({ ...baris(id, s.baris[jam][id]), absensi_mapel_id: s.baris[jam][id] ? `${jam}:${id}` : null })),
      };
    },
    submit: async (badan) => {
      s.tulis.push(['submit', badan]);
      coba('submit', badan);
      const jam = badan.apply_block ? s.blokIds : [badan.jadwal_pelajaran_id];
      jam.forEach((j) => badan.entries.forEach((e) => { s.baris[j][e.siswa_id] ??= { status: e.status_kehadiran_id, catatan: e.catatan ?? null }; }));
      return { applied_to: jam };
    },
    update: async (entries, sebelumnya) => {
      s.tulis.push(['update', { entries, sebelumnya }]);
      coba('update', { entries, sebelumnya });
      entries.forEach((e) => {
        const [jam, id] = e.absensi_mapel_id.split(':');
        if (e.status_kehadiran_id !== undefined) s.baris[jam][id].status = e.status_kehadiran_id;
        if (e.catatan !== undefined) s.baris[jam][id].catatan = e.catatan;
      });
      return { summary: { updated: entries.length, locked: 0, invalid: 0 }, results: [] };
    },
    pilihan: async () => s.pilihanData,
    jurnal: async (id) => structuredClone(s.jurnalRinci[id]),
    kirimJurnal: async (badan) => {
      s.tulis.push(['kirimJurnal', badan]);
      coba('kirimJurnal', badan);
      const jam = badan.apply_block ? ['j1', 'j2'] : [badan.jadwal_pelajaran_id];
      return { data: jam.map((j) => ({ id: `u-${j}`, jadwal_pelajaran_id: j })) };
    },
    ubahJurnal: async (id, badan) => { s.tulis.push(['ubahJurnal', { id, ...badan }]); coba('ubahJurnal', badan); return {}; },
  };
  s.klien = klienDari(s);
  return s;
}

/** Klien HTTP tiruan di atas `s.api`, untuk layar yang memakai `apiIsi` sungguhan. Tulisan dicatat di `s.tulis`. */
function klienDari(s) {
  const layani = async (metode, url, badan, konfig) => {
    // Sama dengan interceptor permintaan aplikasi: permintaan dari sesi yang sudah berganti tidak dikirim.
    if (konfig?.sesiMasihSama?.() === false) throw Object.assign(new Error('batal'), { code: 'ERR_CANCELED', tanpaKirim: true });
    const j = url.replace('/api/v1/guru/', '');
    const q = konfig?.params ?? {};
    await s.saat[j]?.(badan);
    const tolak = s.tolak[j]?.(badan);
    if (tolak) throw tolak;
    if (j === 'absensi-mapel/status-kehadiran') return { data: { data: await s.api.status() } };
    if (j === 'absensi-mapel/roster') return { data: await s.api.roster(q.jadwal_pelajaran_id) };
    if (j === 'absensi-mapel/id-list') return { data: await s.api.idList(q.jadwal_pelajaran_id) };
    if (j === 'absensi-mapel/submit') return { data: await s.api.submit(badan) };
    if (j === 'absensi-mapel/update') return { data: await s.api.update(badan.entries, badan.sebelumnya) };
    if (j === 'jurnal-harian/pilihan') return { data: await s.api.pilihan() };
    if (j === 'jurnal-harian/submit') return { data: await s.api.kirimJurnal(badan) };
    const id = j.split('/')[1];
    if (metode === 'put') return { data: await s.api.ubahJurnal(id, badan) };
    return { data: { data: await s.api.jurnal(id) } };
  };
  return {
    get: (url, konfig) => layani('get', url, undefined, konfig),
    post: (url, badan, konfig) => layani('post', url, badan, konfig),
    put: (url, badan, konfig) => layani('put', url, badan, konfig),
  };
}

export const jurnalTersimpan = ({ materi = 'Lama', catatan = null, tp = [], kegiatan = [] } = {}) => ({
  materi, catatan, dapat_ubah_pilihan: true,
  pilihan: { tp: tp.map((n) => ({ lad_tp_ref: n, tp_kode: `TP ${n}`, tp_rumusan: 'r' })), kegiatan, kegiatan_lainnya: null },
});

/**
 * Memasang satu hook atau komponen. Kueri tiruan menyimpan data per kunci; `tunggu()` menjalankan queryFn kueri aktif
 * yang belum berisi lalu menggambar ulang.
 */
export function pasang(fungsi, props, uji = {}) {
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
    ...uji,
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
