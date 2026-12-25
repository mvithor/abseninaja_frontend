// Keadaan isian Nilai satu kelas: draf per kolom (penilaian), disimpan bersama lewat satu tombol tetapi dikirim SATU
// PERMINTAAN PER KOLOM, berurutan, dengan `sebelumnya`. Kolom yang gagal disebut dan drafnya tetap ada; 409
// NILAI_BERBEDA ditanyakan per kolom; murid yang dilewati server tetap tertunda; satu penahan pindah halaman untuk semua
// kolom. Aturannya sama dengan `useIsianNilai` (dipakai ulang dari aturanNilai). Data murid hanya di memori.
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
// Galat yang akan berulang pada kolom berikutnya: pengiriman dihentikan.
const HENTIKAN = ['jaringan', 'server', 'sibuk', 'akses'];

/**
 * @param {object} opsi
 * @param {Array} opsi.kolom `{ id, nama, maks, tugas?, versi? }`
 * @param {Array} opsi.baris baris gabungan `GET /nilai/roster`
 * @param {number} [opsi.versi] dipakai bila kolom tidak membawa `versi` sendiri; berubah tiap datanya dimuat ulang
 * @param {(kolomId: string, kiriman: object, konfig: object) => Promise<object>} opsi.kirim
 * @param {(kolomId: string[]) => Promise<unknown>} [opsi.muatUlang] muat ulang data kolom itu
 * @param {boolean} [opsi.ingatTugas] peringatan sebelum nilai pertama sebuah tugas, bila kolom tidak membawa `tugas`
 */
const useIsianMatriks = ({ kolom, baris, versi = 0, kirim, muatUlang, kotorRef, ingatTugas = false }) => {
  const [draf, setDraf] = useState(KOSONG);
  // Nilai yang baru diterima server, ditampilkan sampai data kolom itu dimuat ulang (versinya berganti).
  const [terkirim, setTerkirim] = useState(KOSONG);
  const [bentrok, setBentrok] = useState(() => []);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const [perlu, setPerlu] = useState(null);
  const mengirimRef = useRef(false);

  const peta = new Map(kolom.map((k) => {
    const v = k.versi ?? versi;
    const lapis = terkirim[k.id]?.versi === v ? terkirim[k.id].nilai : KOSONG;
    const dasar = muridKolom(baris, k.id).map((m) => (lapis[m.id] ? { ...m, ...lapis[m.id] } : m));
    const berlaku = drafBerlaku(draf[k.id] ?? KOSONG, dasar);
    const { salah, berubah } = susunKiriman(berlaku, BIDANG_MATRIKS, k.maks);
    return [k.id, {
      kolom: k, versi: v, dasar, draf: berlaku, salah: new Set(salah), berubah: new Set(berubah), murid: new Map(dasar.map((m) => [m.id, m])),
    }];
  }));
  const tertunda = [...peta.values()].filter((p) => p.berubah.size > 0)
    .map((p) => ({ id: p.kolom.id, nama: p.kolom.nama, jumlah: p.berubah.size }));
  const kotor = tertunda.length > 0;
  if (kotorRef) kotorRef.current = kotor;
  const tahan = useTahanPergi(kotor);

  const sel = (kolomId, muridId) => {
    const p = peta.get(kolomId);
    const m = p?.murid.get(muridId);
    if (!m) return { teks: '', terkunci: true, berubah: false, salah: false };
    return {
      teks: p.draf[muridId]?.angka ?? teksAngka(m.angka),
      terkunci: m.terkunci,
      berubah: p.berubah.has(String(muridId)),
      salah: p.salah.has(String(muridId)),
    };
  };

  const ubah = (kolomId, muridId, teks) => {
    const m = peta.get(kolomId)?.murid.get(muridId);
    if (!m || m.terkunci || mengirimRef.current) return;
    setDraf((lama) => ({ ...lama, [kolomId]: tulisDraf(lama[kolomId] ?? KOSONG, m, 'angka', teks) }));
    setHasil(null);
  };

  const gantiDraf = (kolomId, fn) => setDraf((lama) => ({ ...lama, [kolomId]: fn(lama[kolomId] ?? KOSONG) }));
  /** Nilai yang sudah ada di server ditampilkan di atas muatan kolom itu sampai dimuat ulang. */
  const lapisi = (p, entri) => setTerkirim((lama) => ({
    ...lama,
    [p.kolom.id]: {
      versi: p.versi,
      nilai: { ...(lama[p.kolom.id]?.versi === p.versi ? lama[p.kolom.id].nilai : {}), ...nilaiTerkirim(entri, BIDANG_MATRIKS) },
    },
  }));
  const namaDari = (id) => (baris ?? []).find((m) => String(m.siswa_id) === String(id))?.nama ?? 'Murid';

  /** Kirim satu kolom. Hasilnya `{ jenis, pesan?, konflik?, muat?, henti? }`, atau `null` bila sesi berganti. */
  const kirimSatu = async (p, dipakai, masihSah) => {
    const k = p.kolom;
    const susun = susunKiriman(drafBerlaku(dipakai, p.dasar), BIDANG_MATRIKS, k.maks);
    if (susun.entries.length === 0) { gantiDraf(k.id, () => KOSONG); return { jenis: 'tetap' }; }
    try {
      const jawaban = await kirim(k.id, { entries: susun.entries, sebelumnya: susun.sebelumnya }, { sesiMasihSama: masihSah });
      if (!masihSah()) return null;
      const lewat = dilewati(jawaban);
      const tersimpan = susun.entries.filter((en) => !lewat.ids.includes(String(en.siswa_id)));
      // Tanpa daftar id, murid yang dilewati tidak dapat ditunjuk: isian dipertahankan seluruhnya.
      if (lewat.jumlah === 0 || lewat.ids.length >= lewat.jumlah) {
        gantiDraf(k.id, (lama) => buangDraf(lama, tersimpan.map((en) => en.siswa_id)));
        lapisi(p, tersimpan);
      }
      if (lewat.jumlah > 0) {
        const nama = lewat.ids.map((id) => (baris ?? []).find((m) => String(m.siswa_id) === id)?.nama).filter(Boolean);
        return { jenis: 'gagal', muat: true, pesan: `${lewat.jumlah} murid tidak tersimpan${nama.length ? `: ${nama.join(', ')}` : ''}. Periksa lagi daftarnya.` };
      }
      return { jenis: 'tersimpan', muat: true, jumlah: susun.entries.length, sisa: susun.sisa };
    } catch (galat) {
      if (!masihSah()) return null;
      const u = uraiGalatNilai(galat);
      if (u.jenis === 'berbeda') return { jenis: 'bentrok', konflik: u.konflik };
      return {
        jenis: 'gagal', pesan: pesanLayar(u), muat: PERLU_MUAT.includes(u.kode) || u.jenis === 'hilang', henti: HENTIKAN.includes(u.jenis),
      };
    }
  };

  const ringkas = ({ tersimpan, gagal, belum, sisa, tetap }) => {
    if (gagal.length === 0 && belum.length === 0) {
      if (tersimpan.length === 0) return tetap > 0 ? { jenis: 'info', pesan: 'Tidak ada perubahan nilai.' } : null;
      const lanjut = sisa > 0 ? ` Tekan Simpan nilai lagi untuk ${sisa} nilai berikutnya.` : '';
      return { jenis: sisa > 0 ? 'info' : 'berhasil', pesan: `Tersimpan: ${tersimpan.join(', ')}.${lanjut}` };
    }
    const bagian = [
      ...(tersimpan.length ? [`Tersimpan: ${tersimpan.join(', ')}. Belum tersimpan:`] : []),
      ...gagal,
      ...(belum.length ? [`Belum dikirim: ${belum.join(', ')}.`] : []),
    ];
    return { jenis: 'galat', pesan: bagian.join(' ') };
  };

  const jalankan = async (ids, sumber) => {
    if (mengirimRef.current) return;
    const daftar = ids.map((id) => peta.get(id)).filter(Boolean);
    if (daftar.length === 0) return;
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    const masihSah = rekamSesi();
    const catatan = { tersimpan: [], gagal: [], belum: [], sisa: 0, tetap: 0 };
    const baru = [];
    const muat = [];
    try {
      for (let i = 0; i < daftar.length; i += 1) {
        const p = daftar[i];
        // Satu per satu dan berurutan: kegagalan harus bisa disebut per kolom.
        const r = await kirimSatu(p, sumber[p.kolom.id] ?? KOSONG, masihSah);
        if (!r) return;
        if (r.muat) muat.push(p.kolom.id);
        if (r.jenis === 'tersimpan') { catatan.tersimpan.push(p.kolom.nama); catatan.sisa += r.sisa; }
        if (r.jenis === 'tetap') catatan.tetap += 1;
        if (r.jenis === 'gagal') catatan.gagal.push(`${p.kolom.nama}: ${r.pesan}`);
        if (r.jenis === 'bentrok') {
          baru.push({ kolomId: p.kolom.id, daftar: r.konflik });
          catatan.gagal.push(`${p.kolom.nama}: nilai sudah diubah di tempat lain.`);
        }
        if (r.henti) {
          catatan.belum = daftar.slice(i + 1).map((x) => x.kolom.nama);
          break;
        }
      }
      const dikirim = new Set(ids);
      setBentrok((lama) => [...lama.filter((b) => !dikirim.has(b.kolomId)), ...baru]);
      setHasil(ringkas(catatan));
      if (muat.length) await muatUlang?.(muat);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  /** Simpan satu kolom, atau semua kolom yang berubah bila `kolomId` kosong. */
  const simpan = (kolomId) => {
    if (mengirimRef.current) return undefined;
    const ids = kolomId ? [kolomId] : tertunda.map((t) => t.id);
    const sasaran = ids.map((id) => peta.get(id)).filter(Boolean);
    const salah = sasaran.filter((p) => p.salah.size > 0);
    if (salah.length > 0) {
      // Tampilan per murid: muridnya disebut supaya tidak dicari satu per satu.
      const nama = [...new Set(salah.flatMap((p) => [...p.salah]))].map(namaDari);
      const murid = `${nama.slice(0, 5).join(', ')}${nama.length > 5 ? `, dan ${nama.length - 5} lainnya` : ''}`;
      setHasil({
        jenis: 'galat',
        pesan: `${salah.map((p) => p.kolom.nama).join(', ')}: ada angka yang belum sah pada ${murid}. Perbaiki lalu simpan lagi.`,
      });
      return undefined;
    }
    const pertama = sasaran.filter((p) => (p.kolom.tugas ?? ingatTugas) && p.berubah.size > 0 && p.dasar.every((m) => m.angka === null));
    if (pertama.length > 0) { setPerlu({ ids, pertama: pertama[0].kolom.id }); return undefined; }
    return jalankan(ids, draf);
  };

  const konflik = bentrok[0];

  return {
    sel,
    ubah,
    simpan,
    tertunda,
    kotor,
    jumlah: tertunda.reduce((n, t) => n + t.jumlah, 0),
    adaSalah: [...peta.values()].some((p) => p.salah.size > 0),
    mengirim,
    hasil,
    umumkan: (pesan) => setHasil({ jenis: 'info', pesan }),
    tahan,
    /** Buang isian satu kolom, atau semuanya. */
    batalkan: (kolomId) => {
      if (kolomId) gantiDraf(kolomId, () => KOSONG);
      else setDraf(KOSONG);
      setBentrok((lama) => (kolomId ? lama.filter((b) => b.kolomId !== kolomId) : []));
      setHasil(null);
    },
    tanya: perlu?.pertama ?? null,
    batalTanya: () => setPerlu(null),
    lanjutSimpan: () => { const { ids } = perlu; setPerlu(null); return jalankan(ids, draf); },
    /** Daftar beda sesudah 409 untuk satu kolom: nilai tersimpan dan isian guru. */
    konflik: konflik ? {
      nama: peta.get(konflik.kolomId)?.kolom.nama ?? '',
      daftar: konflik.daftar.map((k) => ({
        id: String(k.siswa_id),
        nama: namaDari(k.siswa_id),
        tersimpan: k.nilai ?? null,
        isian: draf[konflik.kolomId]?.[k.siswa_id]?.angka,
      })),
    } : null,
    pakaiIsianSaya: async () => {
      const { kolomId, daftar } = konflik;
      const p = peta.get(kolomId);
      setBentrok((lama) => lama.filter((b) => b.kolomId !== kolomId));
      if (!p) return;
      // Angka tersimpan menurut server langsung tampil, supaya isian yang sama dengannya tidak kembali ke angka lama.
      lapisi(p, daftar);
      const baru = pakaiDasarKonflik(draf[kolomId] ?? KOSONG, daftar, BIDANG_MATRIKS, p.kolom.maks);
      if (susunKiriman(drafBerlaku(baru, p.dasar), BIDANG_MATRIKS, p.kolom.maks).berubah.length > 0) {
        gantiDraf(kolomId, () => baru);
        await jalankan([kolomId], { ...draf, [kolomId]: baru });
        return;
      }
      // Isian sama dengan yang sudah tersimpan: tidak ada yang dikirim.
      gantiDraf(kolomId, () => KOSONG);
      setHasil({ jenis: 'info', pesan: 'Nilai itu sudah tersimpan.' });
      await muatUlang?.([kolomId]);
    },
    /** Tutup tanpa memilih: isian tetap di layar, simpan berikutnya menampilkan bedanya lagi. */
    tutupKonflik: () => setBentrok([]),
    pakaiTersimpan: async () => {
      const { kolomId, daftar } = konflik;
      gantiDraf(kolomId, (lama) => buangDraf(lama, daftar.map((k) => k.siswa_id)));
      // Angka tersimpan langsung tampil: kotaknya difokus lagi sebelum muat ulang selesai.
      const p = peta.get(kolomId);
      if (p) lapisi(p, daftar);
      setBentrok((lama) => lama.filter((b) => b.kolomId !== kolomId));
      await muatUlang?.([kolomId]);
    },
  };
};

export default useIsianMatriks;
