// Validasi perangkat ajar oleh Waka Kurikulum: `POST .../perangkat-ajar/dokumen/:id/validasi` (setujui atau minta
// revisi). Yang ikut berubah: rincian dan daftar guru, ringkasan dasbor (Waka dan kepala sekolah), riwayat versi, dan
// daftar dokumen di portal guru. Daftar arsip tidak disimulasikan.
import { badanJson, jawab, larik, rekamanDi, ubahRekaman } from './bantu.js';

const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';
const GURU = '/api/v1/guru/perangkat-ajar';
const KEPSEK = '/api/v1/kepala-sekolah/perangkat-ajar';
const JALUR_VALIDASI = /^\/api\/v1\/waka-kurikulum\/perangkat-ajar\/dokumen\/([^/]+)\/validasi$/;
const JALUR_DETAIL = /^\/api\/v1\/waka-kurikulum\/perangkat-ajar\/guru\/[^/]+$/;
const MENUNGGU = 'menunggu_validasi';
const KEPUTUSAN = ['disetujui', 'perlu_revisi'];
const MIN_CATATAN_REVISI = 10;
// Nama akun tidak diteruskan ke sini, jadi validator ditulis menurut perannya.
const VALIDATOR = 'Waka Kurikulum';

const semesterDari = (query) => new URLSearchParams(query).get('semester_ajaran_id');

/** Memindahkan satu dokumen dari "menunggu" ke keputusan pada objek ringkasan. */
const geser = (ringkasan, keputusan) => (ringkasan ? {
  ...ringkasan,
  [MENUNGGU]: Math.max((ringkasan[MENUNGGU] ?? 0) - 1, 0),
  [keputusan]: (ringkasan[keputusan] ?? 0) + 1,
} : ringkasan);

const cariDokumen = (isi, id) => larik(isi?.data?.penugasan).flatMap((p) => larik(p.dokumen)).find((d) => String(d.id) === id);

/** Bentuk `{ data: { penugasan, ringkasan } }`, dipakai rincian Waka dan daftar dokumen guru. */
function ubahPenugasan(toko, rekaman, id, keputusan, feedback) {
  ubahRekaman(toko, rekaman, (isi) => {
    if (cariDokumen(isi, id)?.status !== MENUNGGU) return undefined;
    const penugasan = isi.data.penugasan.map((p) => ({
      ...p,
      dokumen: larik(p.dokumen).map((d) => (
        String(d.id) === id ? { ...d, status: keputusan, feedback_terakhir: feedback } : d
      )),
    }));
    return {
      ...isi,
      data: { ...isi.data, penugasan, ...(isi.data.ringkasan ? { ringkasan: geser(isi.data.ringkasan, keputusan) } : {}) },
    };
  });
}

const jumlahStatus = (baris, status) => Object.values(baris.ringkasan_jenis ?? {})
  .reduce((n, r) => n + (r[status] ?? 0), 0);

/** Guru yang tidak lagi cocok dengan saringan daftar itu. */
function keluarDariSaringan(baris, query) {
  const p = new URLSearchParams(query);
  if (p.get('status') === MENUNGGU && jumlahStatus(baris, MENUNGGU) === 0) return true;
  return p.get('verifikasi') === 'belum' && jumlahStatus(baris, 'disetujui') === jumlahStatus(baris, 'total');
}

function ubahDaftarGuru(toko, rekaman, guruId, jenis, keputusan) {
  ubahRekaman(toko, rekaman, (isi, query) => {
    let keluar = false;
    let kena = false;
    const data = larik(isi?.data).flatMap((g) => {
      const ringkasan = g.ringkasan_jenis?.[jenis];
      if (String(g.guru_id) !== guruId || !ringkasan) return [g];
      kena = true;
      const baru = { ...g, ringkasan_jenis: { ...g.ringkasan_jenis, [jenis]: geser(ringkasan, keputusan) } };
      keluar = keluarDariSaringan(baru, query);
      return keluar ? [] : [baru];
    });
    if (!kena) return undefined;
    const meta = keluar && isi.meta?.total ? { ...isi.meta, total: isi.meta.total - 1 } : isi.meta;
    return { ...isi, data, ...(meta ? { meta } : {}) };
  });
}

function ubahRingkasan(toko, rekaman, id, jenis, keputusan) {
  ubahRekaman(toko, rekaman, (isi) => {
    const d = isi?.data;
    if (!d?.ringkasan) return undefined;
    return {
      ...isi,
      data: {
        ...d,
        ringkasan: geser(d.ringkasan, keputusan),
        ...(d.per_jenis ? {
          per_jenis: d.per_jenis.map((p) => (
            p.jenis?.kode === jenis ? { ...p, ringkasan: geser(p.ringkasan, keputusan) } : p
          )),
        } : {}),
        ...(d.antrean_terbaru ? { antrean_terbaru: d.antrean_terbaru.filter((a) => String(a.dokumen_id) !== id) } : {}),
      },
    };
  });
}

export function tanganiPerangkat({ metode, jalur, badan, peran, toko }) {
  if (metode !== 'POST' || peran !== 'waka-kurikulum') return null;
  const cocok = JALUR_VALIDASI.exec(jalur);
  const isian = badanJson(badan);
  if (!cocok || !isian) return null;
  const id = decodeURIComponent(cocok[1]);
  const detail = toko.semua(`${WAKA}/guru/`)
    .filter((r) => JALUR_DETAIL.test(r.jalur) && cariDokumen(r.data, id));
  if (!detail.length) return null;
  const dokumen = cariDokumen(detail[0].data, id);

  if (dokumen.status !== MENUNGGU) return jawab(409, { msg: 'Dokumen ini tidak sedang menunggu validasi' });
  const { keputusan } = isian;
  if (!KEPUTUSAN.includes(keputusan)) return jawab(422, { msg: 'Keputusan validasi tidak valid' });
  const catatan = typeof isian.catatan === 'string' ? isian.catatan.trim() : '';
  if (keputusan === 'perlu_revisi' && catatan.length < MIN_CATATAN_REVISI) {
    return jawab(422, { msg: `Catatan revisi wajib diisi minimal ${MIN_CATATAN_REVISI} karakter` });
  }

  const feedback = { status: keputusan, catatan: catatan || null, oleh: VALIDATOR, pada: new Date().toISOString() };
  const guruId = decodeURIComponent(detail[0].jalur.split('/').pop());
  const semester = semesterDari(detail[0].query);
  // Rekaman tanpa parameter semester berarti semester aktif, satu-satunya yang menerima keputusan.
  const sesemester = (r) => !semester || [null, semester].includes(semesterDari(r.query));
  const jenis = dokumen.jenis?.kode;

  ubahPenugasan(toko, detail, id, keputusan, feedback);
  ubahPenugasan(toko, rekamanDi(toko, GURU), id, keputusan, feedback);
  ubahDaftarGuru(toko, rekamanDi(toko, `${WAKA}/guru`).filter(sesemester), guruId, jenis, keputusan);
  [WAKA, KEPSEK].forEach((akar) => {
    ubahRingkasan(toko, rekamanDi(toko, `${akar}/ringkasan`).filter(sesemester), id, jenis, keputusan);
  });
  [WAKA, GURU].forEach((akar) => {
    ubahRekaman(toko, rekamanDi(toko, `${akar}/dokumen/${encodeURIComponent(id)}/riwayat`), (isi) => {
      if (!larik(isi?.data).length) return undefined;
      const terakhir = dokumen.versi_terakhir ?? Math.max(...isi.data.map((v) => v.versi));
      return { ...isi, data: isi.data.map((v) => (v.versi === terakhir ? { ...v, keputusan: feedback } : v)) };
    });
  });

  const label = dokumen.jenis?.label ?? 'Dokumen';
  return jawab(200, {
    msg: keputusan === 'disetujui'
      ? `${label} berhasil disetujui`
      : `Permintaan revisi ${label} berhasil dikirim ke guru`,
  });
}
