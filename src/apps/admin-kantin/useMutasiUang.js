import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { galatSesiBerganti, rekamSesi } from '../../utils/cacheSesi.js';
import { OPSI_MUTASI_TANPA_JEDA } from '../../utils/hasilTidakPasti.js';
import {
  LABEL_KIRIM_BARU, PESAN_BELUM_PASTI, ambilBerhasil, catatJawabanKirim, denganKunci, kunciTersimpan, lupakanBerhasil,
  mulaiKirim, pesanBuktiLain, pesanSudahBerhasil, pesanTidakBerjalan, ringkasBerhasil,
} from './kunciKirim.js';

/**
 * Mutasi uang kantin: satu permintaan pada satu waktu, dan kunci idempoten yang disimpan sejak sebelum POST serta bertahan
 * sesudah hasil belum pasti. Isi yang sama tidak dikirim lagi selama jawabannya ditunggu, juga dari halaman yang dipasang ulang;
 * peringatannya tampil lewat entri penyimpan (`pesan`).
 * `sasaranDari(isi)` menyatakan isi kiriman; `kirim(isi, konfigurasi)` menerima isi yang kuncinya sudah diselaraskan dan
 * WAJIB meneruskan `konfigurasi` ke axios: di dalamnya ada pemeriksaan sesi yang dijalankan interceptor tepat sebelum token
 * ditempel, sehingga kiriman akun lama tidak pernah membawa token akun baru.
 * `penandaDari(isi)` (opsional) menyatakan `{ kunci, nilai }` untuk peringatan yang bertahan sesudah pindah halaman.
 * `buktiDari(isi)` (opsional) menyatakan nomor bukti yang disimpan server tetapi tidak ikut dibandingkan pada kunci yang sama.
 * `onTidakBerjalan(pesan)` dipanggil, bukan `onBerhasil`, bila isi yang baru dikirim tidak tercatat: kiriman ulang dijawab
 * dengan baris yang batal, ditolak, atau gagal, atau dengan baris lama yang nomor buktinya lain. Kuncinya sudah dilepas, jadi
 * kiriman berikutnya wajib membawa kunci baru.
 * `pilihan` terisi bila isi yang sama ternyata sudah berhasil saat halaman ditinggalkan: tidak ada yang terkirim sampai
 * `kirimBaru()` dipanggil; `tutupPilihan()` membatalkannya.
 */
const useMutasiUang = ({
  jenis, kunciMutasi, kirim, sasaranDari, penandaDari, buktiDari, belumPasti: aturanBelumPasti,
  onBerhasil, onTidakBerjalan, onGagal,
}) => {
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Panggilan mutasi tetap berjalan sesudah halaman ditinggalkan, tetapi pesannya tidak lagi terbaca siapa pun.
  const terpasangRef = useRef(true);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);
  const [ditahan, setDitahan] = useState(null); // { isi, pesan, sesiMasihSama }

  // Variabel mutasi: `{ isi, sasaran, penanda, sesiMasihSama }`, semuanya dicatat saat diklik. Jawaban wajib mengenai entri
  // yang sama walau prop halaman sudah berganti, dan jawaban dari sesi sebelumnya tidak boleh menyentuh layar atau kunci ini.
  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: kunciMutasi,
    mutationFn: ({ isi, sesiMasihSama }) => {
      if (!sesiMasihSama()) throw galatSesiBerganti();
      return kirim(isi, { sesiMasihSama });
    },
    onSuccess: (res, { isi: variabel, sasaran, penanda, sesiMasihSama }) => {
      if (!sesiMasihSama()) return;
      const bukti = buktiDari?.(variabel);
      const pesanBatal = pesanTidakBerjalan(res, jenis);
      catatJawabanKirim({
        sasaran,
        variabel,
        penanda,
        berhasilTanpaDibaca: !pesanBatal && !terpasangRef.current ? ringkasBerhasil(res, bukti) : null,
      });
      const pesanTidakTercatat = pesanBatal || (buktiDari ? pesanBuktiLain(res, bukti) : '');
      if (pesanTidakTercatat) {
        onTidakBerjalan(pesanTidakTercatat, { variabel });
        return;
      }
      onBerhasil(res, { variabel, sudahTercatat: res?.data?.idempotent_replay === true });
    },
    onError: (galat, { isi: variabel, sasaran, penanda, sesiMasihSama }) => {
      if (!sesiMasihSama()) return;
      const pesan = PESAN_BELUM_PASTI[jenis];
      const belumPasti = catatJawabanKirim({ sasaran, variabel, galat, pesan, penanda, belumPasti: aturanBelumPasti });
      onGagal(galat, { variabel, belumPasti, pesan });
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  const kirimkan = (isiBaru, sesiMasihSama) => {
    if (mengirimRef.current) return;
    const sasaran = sasaranDari(isiBaru);
    const isi = denganKunci(isiBaru, kunciTersimpan(sasaran));
    const penanda = penandaDari?.(isi);
    if (!mulaiKirim({ sasaran, variabel: isi, penanda })) return;
    mengirimRef.current = true;
    mutation.mutate({ isi, sasaran, penanda, sesiMasihSama });
  };

  const ajukan = (isi) => {
    if (mengirimRef.current) return;
    const sesiMasihSama = rekamSesi();
    const berhasil = ambilBerhasil(sasaranDari(isi), buktiDari?.(isi));
    if (berhasil) {
      setDitahan({ isi, pesan: pesanSudahBerhasil(jenis, berhasil), sesiMasihSama });
      return;
    }
    kirimkan(isi, sesiMasihSama);
  };

  const tutupPilihan = () => setDitahan(null);
  const kirimBaru = () => {
    if (!ditahan) return;
    const { isi, sesiMasihSama } = ditahan;
    setDitahan(null);
    if (!sesiMasihSama()) return;
    lupakanBerhasil(sasaranDari(isi));
    kirimkan(isi, sesiMasihSama);
  };

  return {
    ajukan,
    isPending: mutation.isPending,
    pilihan: ditahan ? { pesan: ditahan.pesan, labelBaru: LABEL_KIRIM_BARU[jenis] } : null,
    tutupPilihan,
    kirimBaru,
  };
};

export default useMutasiUang;
