// Keadaan isian nilai satu daftar murid: draf, simpan dengan `sebelumnya`, 409 NILAI_BERBEDA, murid yang dilewati
// server, dan penahan pindah halaman. Data murid hanya di memori. Tombol Simpan, tanpa simpan otomatis (kontrak 10.9).
import { useRef, useState } from 'react';
import useTahanPergi from '../isi-absensi/useTahanPergi.js';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import {
  buangDraf, dilewati, drafBerlaku, nilaiTerkirim, pakaiDasarKonflik, susunKiriman, teksAngka, tulisDraf,
} from './aturanNilai.js';
import { uraiGalatNilai } from './galatPenilaian.js';

const KOSONG = Object.freeze({});

/**
 * Draf tidak mengenal sasaran: pemanggil memasang `key` per tugas atau sesi agar isian tidak terbawa.
 * @param {object} opsi
 * @param {Array} opsi.murid `{ id, nama, angka, catatan, terkunci? }` menurut server
 * @param {number} [opsi.versi] berubah tiap data server dimuat ulang (mis. `dataUpdatedAt`)
 * @param {{angka:string, catatan:?string}} opsi.bidang nama bidang kiriman rute yang dipakai
 * @param {(kiriman:{entries:Array, sebelumnya:Array}, konfig:object)=>Promise<object>} opsi.kirim
 * @param {()=>unknown} [opsi.muatUlang]
 * @param {{current:boolean}} [opsi.kotorRef] diisi status "ada isian", untuk menahan muat ulang saat tab aktif lagi
 * @param {string} [opsi.ingatPertama] peringatan yang harus disetujui sebelum simpan (kontrak 10.8)
 * @param {boolean} [opsi.muatSesudahSimpan] `false`: simpanan yang diterima penuh tidak memanggil `muatUlang` (angkanya
 *   sudah tampil dari kiriman); bentrok, murid dilewati, dan galat tetap memuat ulang.
 */
const useIsianNilai = ({
  murid, versi = 0, maks = 100, bidang, kirim, muatUlang, kotorRef, ingatPertama = '', muatSesudahSimpan = true,
}) => {
  const [draf, setDraf] = useState(KOSONG);
  const [terkirim, setTerkirim] = useState({ versi, nilai: KOSONG });
  const [konflik, setKonflik] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const [tanya, setTanya] = useState(false);
  const mengirimRef = useRef(false);

  if (terkirim.versi !== versi) setTerkirim({ versi, nilai: KOSONG });
  const lapis = terkirim.versi === versi ? terkirim.nilai : KOSONG;
  const dasar = murid.map((m) => (lapis[m.id] ? { ...m, ...lapis[m.id] } : m));

  const { salah, berubah } = susunKiriman(drafBerlaku(draf, dasar), bidang, maks);
  const kotor = berubah.length > 0;
  if (kotorRef) kotorRef.current = kotor;
  // Muat ulang yang gagal tidak mengubah hasil simpan; kueri pemanggil menampilkan galatnya sendiri.
  const segarkan = async () => {
    try { await muatUlang?.(); } catch { /* ditampilkan oleh kueri */ }
  };
  const tahan = useTahanPergi(kotor);
  const setBerubah = new Set(berubah);
  const setSalah = new Set(salah);

  const tampil = dasar.map((m) => {
    const entri = draf[m.id];
    return {
      ...m,
      isiAngka: entri?.angka ?? teksAngka(m.angka),
      isiCatatan: entri?.catatan ?? m.catatan ?? '',
      berubah: setBerubah.has(String(m.id)),
      salah: setSalah.has(String(m.id)),
    };
  });

  // Digabung per murid: simpan catatan sesudah angka tidak boleh memundurkan angkanya.
  const lapisi = (entri) => setTerkirim((lama) => {
    const nilai = { ...lama.nilai };
    Object.entries(nilaiTerkirim(entri, bidang)).forEach(([id, baru]) => { nilai[id] = { ...nilai[id], ...baru }; });
    return { versi: lama.versi, nilai };
  });

  const ubah = (id, kunci, teks) => {
    const m = dasar.find((x) => x.id === id);
    if (!m || m.terkunci || mengirimRef.current) return;
    setDraf((lama) => tulisDraf(lama, m, kunci, teks));
    setHasil(null);
  };

  const kirimDraf = async (dipakai) => {
    if (mengirimRef.current) return;
    const k = susunKiriman(drafBerlaku(dipakai, dasar), bidang, maks);
    if (k.salah.length > 0) {
      setHasil({ jenis: 'galat', pesan: 'Ada angka yang belum sah. Perbaiki lalu simpan lagi.' });
      return;
    }
    if (k.entries.length === 0) {
      setDraf(KOSONG);
      setHasil({ jenis: 'info', pesan: 'Tidak ada perubahan nilai.' });
      return;
    }
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    const masihSah = rekamSesi();
    try {
      const jawaban = await kirim({ entries: k.entries, sebelumnya: k.sebelumnya }, { sesiMasihSama: masihSah });
      if (!masihSah()) return;
      const lewat = dilewati(jawaban);
      const tersimpan = k.entries.filter((en) => !lewat.ids.includes(String(en.siswa_id)));
      // Tanpa daftar id, murid yang dilewati tidak dapat ditunjuk: isian dipertahankan seluruhnya.
      const pasti = lewat.jumlah === 0 || lewat.ids.length >= lewat.jumlah;
      if (pasti) {
        setDraf((lama) => buangDraf(lama, tersimpan.map((en) => en.siswa_id)));
        lapisi(tersimpan);
      }
      setKonflik(null);
      if (lewat.jumlah > 0) {
        const nama = murid.filter((m) => lewat.ids.includes(String(m.id))).map((m) => m.nama);
        setHasil({
          jenis: 'galat',
          pesan: `${lewat.jumlah} murid tidak tersimpan${nama.length ? `: ${nama.join(', ')}` : ''}. Muat ulang daftar lalu periksa lagi.`,
        });
      } else {
        setHasil(k.sisa > 0
          ? { jenis: 'info', pesan: `${k.entries.length} murid tersimpan. Tekan Simpan lagi untuk ${k.sisa} murid berikutnya.` }
          : { jenis: 'berhasil', pesan: 'Nilai tersimpan.' });
      }
      if (muatSesudahSimpan || lewat.jumlah > 0) await segarkan();
    } catch (galat) {
      if (!masihSah()) return;
      const u = uraiGalatNilai(galat);
      if (u.jenis === 'berbeda') setKonflik(u.konflik);
      else {
        setHasil({ jenis: 'galat', pesan: u.pesan });
        // Daftar murid atau keadaan penilaian berubah di server: muat ulang supaya layar mengikuti.
        if (['SISWA_TIDAK_AKTIF', 'TANPA_ENTRI_SAH', 'SEMESTER_TERKUNCI', 'TUGAS_DIARSIPKAN', 'TUGAS_BELUM_TERBIT'].includes(u.kode)) await segarkan();
      }
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  const simpan = () => {
    // Bukan nilai pertama lagi bila sejak muatan terakhir sudah diketahui ada angka tersimpan (mis. dari bentrok), walau
    // daftarnya belum dimuat ulang.
    if (ingatPertama && kotor && salah.length === 0 && !Object.values(lapis).some((n) => (n.angka ?? null) !== null)) {
      setTanya(true);
      return undefined;
    }
    return kirimDraf(draf);
  };

  const namaDari = (id) => murid.find((m) => String(m.id) === String(id))?.nama ?? 'Murid';

  return {
    murid: tampil,
    maks,
    bidang,
    kotor,
    jumlahBerubah: berubah.length,
    mengirim,
    hasil,
    tahan,
    ubahAngka: (id, teks) => ubah(id, 'angka', teks),
    ubahCatatan: (id, teks) => ubah(id, 'catatan', teks),
    batalkan: () => { setDraf(KOSONG); setKonflik(null); setHasil(null); },
    simpan,
    ingatPertama,
    tanya,
    batalTanya: () => setTanya(false),
    lanjutSimpan: () => { setTanya(false); return kirimDraf(draf); },
    /** Daftar beda sesudah 409: nilai tersimpan dan isian guru per murid. */
    konflik: konflik && konflik.map((k) => ({
      id: String(k.siswa_id),
      nama: namaDari(k.siswa_id),
      tersimpan: { angka: k[bidang.angka] ?? null, catatan: bidang.catatan ? k[bidang.catatan] ?? null : null },
      isian: { angka: draf[k.siswa_id]?.angka, catatan: draf[k.siswa_id]?.catatan },
    })),
    pakaiIsianSaya: async () => {
      const baru = pakaiDasarKonflik(draf, konflik ?? [], bidang, maks);
      setKonflik(null);
      // Nilai tersimpan menurut server langsung tampil, juga bila masih ada bidang atau murid lain yang dikirim.
      lapisi(konflik ?? []);
      if (susunKiriman(drafBerlaku(baru, dasar), bidang, maks).berubah.length > 0) {
        setDraf(baru);
        await kirimDraf(baru);
        return;
      }
      // Isian sama dengan yang sudah tersimpan: tidak ada yang dikirim; daftarnya dimuat ulang.
      setDraf(KOSONG);
      setHasil({ jenis: 'info', pesan: 'Nilai itu sudah tersimpan.', sudahSama: true });
      await segarkan();
    },
    /** Tutup tanpa memilih: isian tetap di layar, simpan berikutnya menampilkan bedanya lagi. */
    tutupKonflik: () => setKonflik(null),
    pakaiTersimpan: async () => {
      setDraf(buangDraf(draf, (konflik ?? []).map((k) => k.siswa_id)));
      // Angka tersimpan langsung tampil: kotaknya difokus lagi sebelum muat ulang selesai.
      lapisi(konflik ?? []);
      setKonflik(null);
      await segarkan();
    },
  };
};

export default useIsianNilai;
