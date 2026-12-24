// Keadaan isian tabel Nilai: draf per kolom, simpan satu kolom dengan `sebelumnya`, 409 NILAI_BERBEDA, murid yang
// dilewati server, dan satu penahan pindah halaman untuk semua kolom. Aturannya sama dengan `useIsianNilai` (dipakai
// ulang dari aturanNilai); bedanya banyak kolom berbagi satu layar. Data murid hanya di memori.
import { useRef, useState } from 'react';
import useTahanPergi from '../isi-absensi/useTahanPergi.js';
import {
  buangDraf, dilewati, drafBerlaku, nilaiTerkirim, pakaiDasarKonflik, susunKiriman, teksAngka, tulisDraf,
} from '../penilaian-bersama/aturanNilai.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { pesanLayar } from '../penilaian/aturanSesi.js';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import { BIDANG_MATRIKS, muridKolom } from './aturanMatriks.js';

const KOSONG = Object.freeze({});
const PERLU_MUAT = ['SISWA_TIDAK_AKTIF', 'TANPA_ENTRI_SAH', 'SEMESTER_TERKUNCI', 'TUGAS_DIARSIPKAN', 'TUGAS_BELUM_TERBIT', 'SESI_TIDAK_DITEMUKAN'];

/**
 * @param {object} opsi
 * @param {Array} opsi.kolom `{ id, nama, maks }`
 * @param {Array} opsi.baris baris `GET /nilai/roster`
 * @param {number} opsi.versi berubah tiap data server dimuat ulang
 * @param {(kolomId: string, kiriman: object, konfig: object) => Promise<object>} opsi.kirim
 * @param {boolean} [opsi.ingatTugas] peringatan sebelum nilai pertama sebuah tugas (kontrak 10.8)
 */
const useIsianMatriks = ({ kolom, baris, versi = 0, kirim, muatUlang, kotorRef, ingatTugas = false }) => {
  const [draf, setDraf] = useState(KOSONG);
  const [terkirim, setTerkirim] = useState({ versi, nilai: KOSONG });
  const [konflik, setKonflik] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(null);
  const [tanya, setTanya] = useState(null);
  const mengirimRef = useRef(false);

  if (terkirim.versi !== versi) setTerkirim({ versi, nilai: KOSONG });
  const lapis = terkirim.versi === versi ? terkirim.nilai : KOSONG;

  const peta = new Map(kolom.map((k) => {
    const dasar = muridKolom(baris, k.id).map((m) => (lapis[k.id]?.[m.id] ? { ...m, ...lapis[k.id][m.id] } : m));
    const berlaku = drafBerlaku(draf[k.id] ?? KOSONG, dasar);
    const { salah, berubah } = susunKiriman(berlaku, BIDANG_MATRIKS, k.maks);
    return [k.id, {
      kolom: k, dasar, draf: berlaku, salah: new Set(salah), berubah: new Set(berubah), murid: new Map(dasar.map((m) => [m.id, m])),
    }];
  }));
  const tertunda = [...peta.values()].filter((p) => p.berubah.size > 0)
    .map((p) => ({ id: p.kolom.id, nama: p.kolom.nama, jumlah: p.berubah.size }));
  const kotor = tertunda.length > 0;
  if (kotorRef) kotorRef.current = kotor;
  const tahan = useTahanPergi(kotor);

  const sel = (kolomId, muridId) => {
    const p = peta.get(kolomId);
    const m = p.murid.get(muridId);
    const teks = p.draf[muridId]?.angka ?? teksAngka(m.angka);
    return {
      teks, terkunci: m.terkunci, berubah: p.berubah.has(String(muridId)), salah: p.salah.has(String(muridId)),
    };
  };

  const ubah = (kolomId, muridId, teks) => {
    const m = peta.get(kolomId)?.murid.get(muridId);
    if (!m || m.terkunci || mengirimRef.current) return;
    setDraf((lama) => ({ ...lama, [kolomId]: tulisDraf(lama[kolomId] ?? KOSONG, m, 'angka', teks) }));
    setHasil(null);
  };

  const gantiDraf = (kolomId, fn) => setDraf((lama) => ({ ...lama, [kolomId]: fn(lama[kolomId] ?? KOSONG) }));

  const kirimKolom = async (kolomId, dipakai) => {
    if (mengirimRef.current) return;
    const p = peta.get(kolomId);
    if (!p) return;
    const k = p.kolom;
    const susun = susunKiriman(drafBerlaku(dipakai, p.dasar), BIDANG_MATRIKS, k.maks);
    const catat = (jenis, pesan) => setHasil({ jenis, pesan: `${k.nama}: ${pesan}` });
    if (susun.salah.length > 0) { catat('galat', 'ada angka yang belum sah. Perbaiki lalu simpan lagi.'); return; }
    if (susun.entries.length === 0) { gantiDraf(kolomId, () => KOSONG); catat('info', 'tidak ada perubahan nilai.'); return; }
    mengirimRef.current = true;
    setMengirim(kolomId);
    setHasil(null);
    const masihSah = rekamSesi();
    try {
      const jawaban = await kirim(kolomId, { entries: susun.entries, sebelumnya: susun.sebelumnya }, { sesiMasihSama: masihSah });
      if (!masihSah()) return;
      const lewat = dilewati(jawaban);
      const tersimpan = susun.entries.filter((en) => !lewat.ids.includes(String(en.siswa_id)));
      // Tanpa daftar id, murid yang dilewati tidak dapat ditunjuk: isian dipertahankan seluruhnya.
      if (lewat.jumlah === 0 || lewat.ids.length >= lewat.jumlah) {
        gantiDraf(kolomId, (lama) => buangDraf(lama, tersimpan.map((en) => en.siswa_id)));
        setTerkirim((lama) => ({
          versi: lama.versi,
          nilai: { ...lama.nilai, [kolomId]: { ...lama.nilai[kolomId], ...nilaiTerkirim(tersimpan, BIDANG_MATRIKS) } },
        }));
      }
      setKonflik(null);
      if (lewat.jumlah > 0) {
        const nama = (baris ?? []).filter((m) => lewat.ids.includes(String(m.siswa_id))).map((m) => m.nama);
        catat('galat', `${lewat.jumlah} murid tidak tersimpan${nama.length ? `: ${nama.join(', ')}` : ''}. Periksa lagi daftarnya.`);
      } else {
        catat(susun.sisa > 0 ? 'info' : 'berhasil', susun.sisa > 0
          ? `${susun.entries.length} murid tersimpan. Tekan Simpan lagi untuk ${susun.sisa} murid berikutnya.`
          : 'nilai tersimpan.');
      }
      await muatUlang?.();
    } catch (galat) {
      if (!masihSah()) return;
      const u = uraiGalatNilai(galat);
      if (u.jenis === 'berbeda') setKonflik({ kolomId, daftar: u.konflik });
      else {
        catat('galat', pesanLayar(u));
        if (PERLU_MUAT.includes(u.kode) || u.jenis === 'hilang') await muatUlang?.();
      }
    } finally {
      mengirimRef.current = false;
      setMengirim(null);
    }
  };

  const simpan = (kolomId) => {
    const p = peta.get(kolomId);
    const belumBernilai = p.dasar.every((m) => m.angka === null);
    if (ingatTugas && belumBernilai && p.salah.size === 0) { setTanya(kolomId); return undefined; }
    return kirimKolom(kolomId, draf[kolomId] ?? KOSONG);
  };

  const namaDari = (id) => (baris ?? []).find((m) => String(m.siswa_id) === String(id))?.nama ?? 'Murid';

  return {
    sel,
    ubah,
    simpan,
    tertunda,
    kotor,
    mengirim,
    hasil,
    tahan,
    batalkan: (kolomId) => { gantiDraf(kolomId, () => KOSONG); setHasil(null); },
    tanya,
    batalTanya: () => setTanya(null),
    lanjutSimpan: () => { setTanya(null); return kirimKolom(tanya, draf[tanya] ?? KOSONG); },
    /** Daftar beda sesudah 409 untuk satu kolom: nilai tersimpan dan isian guru. */
    konflik: konflik && {
      nama: peta.get(konflik.kolomId)?.kolom.nama ?? '',
      daftar: konflik.daftar.map((k) => ({
        id: String(k.siswa_id),
        nama: namaDari(k.siswa_id),
        tersimpan: k.nilai ?? null,
        isian: draf[konflik.kolomId]?.[k.siswa_id]?.angka,
      })),
    },
    pakaiIsianSaya: () => {
      const { kolomId, daftar } = konflik;
      const baru = pakaiDasarKonflik(draf[kolomId] ?? KOSONG, daftar, BIDANG_MATRIKS, peta.get(kolomId).kolom.maks);
      gantiDraf(kolomId, () => baru);
      setKonflik(null);
      return kirimKolom(kolomId, baru);
    },
    /** Tutup tanpa memilih: isian tetap di layar, simpan berikutnya menampilkan bedanya lagi. */
    tutupKonflik: () => setKonflik(null),
    pakaiTersimpan: async () => {
      const { kolomId, daftar } = konflik;
      gantiDraf(kolomId, (lama) => buangDraf(lama, daftar.map((k) => k.siswa_id)));
      setKonflik(null);
      await muatUlang?.();
    },
  };
};

export default useIsianMatriks;
