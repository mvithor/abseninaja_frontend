// Aturan murni halaman Beban Mengajar Waka: saringan daftar guru, ringkasan satu baris, dan kisi jadwal seminggu. Tidak ada
// angka yang dijumlah ulang untuk ditampilkan sebagai angka sekolah; JP tiap guru berasal dari server.
import { normalisasiNama } from '../../../utils/normalisasiNama.js';
import { susunNonKbmHari } from '../../admin-sekolah/jadwal-mapel/barisNonKbm.js';

export const PESAN_TANPA_RIWAYAT = 'Semester tidak aktif: penugasan ditampilkan menurut data yang tersimpan sekarang, tanpa riwayat perubahan.';

export const SEMUA = '';
/** Pilihan saringan tugas tambahan; cocok bila label tugas diawali nilainya. */
export const OPSI_TUGAS = Object.freeze([
  { nilai: SEMUA, teks: 'Semua tugas tambahan' },
  ...['Wali kelas', 'Pembina ekskul', 'Guru piket', 'Kepala jurusan'].map((t) => ({ nilai: t, teks: t })),
]);

const unik = (daftar) => [...new Set(daftar)];
export const banding = new Intl.Collator('id', { numeric: true, sensitivity: 'base' }).compare;

export const mapelGuru = (guru) => unik(guru.rincian.map((r) => r.mapel));
export const kelasGuru = (guru) => unik(guru.rincian.map((r) => r.kelas));

export const opsiMapel = (guru) => [
  { nilai: SEMUA, teks: 'Semua mata pelajaran' },
  ...unik(guru.flatMap(mapelGuru)).sort(banding).map((m) => ({ nilai: m, teks: m })),
];

/** Urutan server (nama) dipertahankan. */
export function saringDaftar(guru, { cari = '', tugas = SEMUA, mapel = SEMUA } = {}) {
  const kata = normalisasiNama(cari);
  return guru.filter((g) => (!kata || normalisasiNama(g.nama).includes(kata))
    && (!tugas || g.tugas.some((t) => t.label.startsWith(tugas)))
    && (!mapel || g.rincian.some((r) => r.mapel === mapel)));
}

export const teksMapel = (guru) => {
  const m = mapelGuru(guru);
  if (!m.length) return 'Tidak mengajar';
  return m.length > 1 ? `${m.length} mapel` : m[0];
};
export const teksKelas = (guru) => {
  const k = kelasGuru(guru);
  if (!k.length) return '-';
  return k.length > 1 ? `${k.length} kelas` : k[0];
};

/** Keterangan baris di daftar pilih pengampu: mapel pertama dan jumlah sisanya. */
export const ringkasMapel = (guru) => {
  const m = guru ? mapelGuru(guru) : [];
  if (!m.length) return 'Belum mengajar';
  return m.length > 1 ? `${m[0]} +${m.length - 1}` : m[0];
};

/** Daftar guru aktif (dropdown server) digabung dengan beban yang sudah diterima, urut nama. */
export function calonPengampu(dropdown, guru, cari = '') {
  const kata = normalisasiNama(cari);
  const perId = new Map(guru.map((g) => [String(g.id), g]));
  return dropdown
    .filter((d) => !kata || normalisasiNama(d.nama).includes(kata))
    .map((d) => {
      const beban = perId.get(String(d.id));
      // Guru tanpa baris beban: belum punya penugasan, jadi 0 JP.
      return { id: d.id, nama: d.nama, mapel: ringkasMapel(beban), jp: beban ? beban.jp : 0 };
    })
    .sort((a, b) => banding(a.nama, b.nama));
}

// ---------- kisi jadwal ----------
const URUTAN_HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', "jum'at", 'sabtu', 'minggu'];
const posisiHari = (nama) => {
  const i = URUTAN_HARI.indexOf(String(nama).toLowerCase());
  return i < 0 ? URUTAN_HARI.length : i;
};

export const jam = (t) => {
  const [h = '', m = ''] = String(t ?? '').trim().split(':');
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
};
export const jamTitik = (t) => jam(t).replace(':', '.');
const kunciJam = (mulai, selesai) => `${jam(mulai)}|${jam(selesai)}`;

/** Baris `GET /jadwal-mapel` menjadi peta `hari|mulai|selesai` -> { mapel, kelas }. Jawaban itu tidak membawa id waktu. */
export function petaTerisi(baris) {
  const peta = new Map();
  for (const b of baris) {
    const [mulai, selesai] = String(b?.waktu ?? '').split(' - ');
    if (!b?.hari || !selesai) continue;
    peta.set(`${String(b.hari).toLowerCase()}|${kunciJam(mulai, selesai)}`, { mapel: b.mata_pelajaran ?? '-', kelas: b.kelas ?? '-' });
  }
  return peta;
}

/**
 * Kisi seminggu: `hari` = hari yang punya jam pelajaran (KBM); `baris` = rentang jam, berurut. Baris `jeda` adalah rentang
 * yang di semua harinya bukan KBM dengan nama yang sama (misalnya Istirahat); baris `jam` diberi nomor urut. Sel:
 * `kosong` (bisa dipilih), `kelas`, `guru`, `non` (jam bukan pelajaran), atau `tidak_ada`.
 */
export function susunKisi({ waktu, hari, kelas, guru }) {
  const terisiKelas = petaTerisi(kelas);
  const terisiGuru = petaTerisi(guru);
  const berKbm = new Set(waktu.filter((w) => w.kategori_waktu === 'KBM' && w.hari_id !== null).map((w) => String(w.hari_id)));
  const kolom = hari.filter((h) => berKbm.has(String(h.id)))
    .sort((a, b) => posisiHari(a.nama_hari) - posisiHari(b.nama_hari))
    .map((h) => ({ id: h.id, nama: h.nama_hari }));
  const slot = new Map(); // "mulai|selesai" -> Map(hari_id -> waktu)
  for (const w of waktu) {
    if (!kolom.some((h) => String(h.id) === String(w.hari_id))) continue;
    const k = kunciJam(w.jam_mulai, w.jam_selesai);
    if (!slot.has(k)) slot.set(k, new Map());
    slot.get(k).set(String(w.hari_id), w);
  }
  let nomor = 0;
  const baris = [...slot.keys()].sort().map((k) => {
    const [mulai, selesai] = k.split('|');
    const isi = slot.get(k);
    const rentang = `${jamTitik(mulai)}-${jamTitik(selesai)}`;
    const nama = unik([...isi.values()].map((w) => w.kategori_waktu ?? ''));
    // Satu hari saja yang bukan KBM (misalnya Upacara hari Senin) bukan jeda sekolah.
    if (nama.length === 1 && nama[0] !== 'KBM' && isi.size === kolom.length) {
      return { kunci: k, jeda: true, teks: `${nama[0] || 'Bukan jam pelajaran'} ${rentang}` };
    }
    nomor += 1;
    const sel = kolom.map((h) => {
      const w = isi.get(String(h.id));
      const dasar = { kunci: `${h.id}.${k}`, hariId: h.id };
      if (!w) return { ...dasar, jenis: 'tidak_ada' };
      if (w.kategori_waktu !== 'KBM') return { ...dasar, jenis: 'non', teks: w.kategori_waktu || 'Bukan jam pelajaran' };
      const kunci = `${String(h.nama).toLowerCase()}|${k}`;
      const diKelas = terisiKelas.get(kunci);
      if (diKelas) return { ...dasar, jenis: 'kelas', teks: 'Kelas terisi', rinci: `Kelas sudah ada pelajaran ${diKelas.mapel}` };
      const diGuru = terisiGuru.get(kunci);
      if (diGuru) return { ...dasar, jenis: 'guru', teks: `Guru di ${diGuru.kelas}`, rinci: `Guru mengajar ${diGuru.mapel} di ${diGuru.kelas}` };
      return { ...dasar, jenis: 'kosong', waktuId: w.id };
    });
    return { kunci: k, jeda: false, nomor, rentang, sel };
  });
  return { hari: kolom, baris };
}

/** Isi `POST /jadwal-mapel` untuk sel yang dipilih; `guruMapelId` = id pengampu, bukan id pegawai. */
export const susunKiriman = (kisi, dipilih, { offeringId, guruMapelId }) => ({
  jadwal: kisi.baris.filter((b) => !b.jeda).flatMap((b) => b.sel)
    .filter((s) => s.jenis === 'kosong' && dipilih.has(s.kunci))
    .map((s) => ({ hari_id: s.hariId, waktu_id: s.waktuId, offering_id: offeringId, guru_id: guruMapelId })),
});

/** Jam bukan pelajaran yang ikut disimpan: hari yang belum punya jadwal di kelas ini, seperti form Jadwal Pelajaran. */
export const barisNonKbm = ({ tersedia, waktu, terpakai }) => tersedia.flatMap((hari) => susunNonKbmHari({
  hari, waktu, terpakai: terpakai.get(String(hari.id)),
}));

/**
 * Id pengampu dari `dropdown/guru-mapel`: dicocokkan lewat id pegawai; server lama yang tidak mengirim `pegawai_id` dicocokkan
 * lewat nama. null bila tidak ada atau lebih dari satu yang cocok.
 */
export function cariPengampu(daftar, { offeringId, guruId, nama }) {
  const diOffering = daftar.filter((g) => String(g.offering_id) === String(offeringId));
  const punyaId = diOffering.some((g) => g.pegawai_id !== undefined);
  const cocok = diOffering.filter((g) => (punyaId
    ? String(g.pegawai_id) === String(guruId)
    : normalisasiNama(g.nama_guru) === normalisasiNama(nama)));
  return cocok.length === 1 ? cocok[0].id : null;
}
