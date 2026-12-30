import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { galatSesiBerganti, rekamSesi } from '../../utils/cacheSesi.js';
import { OPSI_MUTASI_TANPA_JEDA } from '../../utils/hasilTidakPasti.js';
import { buatKunciIdempotensi } from './kantin.js';
import {
  LABEL_KIRIM_BARU, PESAN_BELUM_PASTI, ambilBerhasil, catatJawabanKirim, denganKunci, kunciTersimpan, lepasKunci,
  lupakanBerhasil, mulaiKirim, pesanSudahBerhasil, pesanTidakBerjalan, tambahBerhasil,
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
 * `onTidakBerjalan(pesan)` dipanggil, bukan `onBerhasil`, bila kiriman ulang dijawab dengan baris yang batal, ditolak, atau
 * gagal. Kuncinya sudah dilepas, jadi kiriman berikutnya wajib membawa kunci baru.
 * `pilihan` terisi bila isi berlingkup sama sudah tercatat: berhasil saat halaman ditinggalkan, atau dijawab kiriman ulang
 * dengan nomor bukti yang tidak persis sama (`onDitahan`). Kunci baru hanya dibuat oleh `kirimBaru()`; `tutupPilihan()` tidak
 * mengirim apa pun, dan isi yang sama akan ditanyakan lagi.
 */
const useMutasiUang = ({
  jenis, kunciMutasi, kirim, sasaranDari, penandaDari, buktiDari, belumPasti: aturanBelumPasti,
  onBerhasil, onTidakBerjalan, onDitahan, onGagal,
}) => {
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Panggilan mutasi tetap berjalan sesudah halaman ditinggalkan, tetapi pesannya tidak lagi terbaca siapa pun.
  const terpasangRef = useRef(true);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);
  const [ditahan, setDitahan] = useState(null); // { isi, sasaran, penanda, pesan, sesiMasihSama }

  const tanyakan = (kiriman) => setDitahan({ ...kiriman, pesan: pesanSudahBerhasil(jenis, ambilBerhasil(kiriman.sasaran)) });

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
      const sudahTercatat = res?.data?.idempotent_replay === true;
      const pesanBatal = pesanTidakBerjalan(res, jenis);
      const tahan = !pesanBatal && terpasangRef.current && sudahTercatat && Boolean(buktiDari)
        && (res.data.pencairan?.referensi_eksternal || '') !== (buktiDari(variabel) || '');
      catatJawabanKirim({ sasaran, variabel, penanda, tahan });
      if (pesanBatal) {
        onTidakBerjalan(pesanBatal, { variabel });
        return;
      }
      if (tahan || !terpasangRef.current) tambahBerhasil(sasaran, res);
      else lupakanBerhasil(sasaran);
      if (tahan) {
        tanyakan({ isi: variabel, sasaran, penanda, sesiMasihSama });
        onDitahan?.();
        return;
      }
      onBerhasil(res, { variabel, sudahTercatat });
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
    const sasaran = sasaranDari(isi);
    // Percobaan yang masih berjalan atau belum pasti didahulukan: kirim ulangnya memakai kunci lama.
    if (!kunciTersimpan(sasaran) && ambilBerhasil(sasaran).length > 0) {
      tanyakan({ isi, sasaran, penanda: penandaDari?.(isi), sesiMasihSama });
      return;
    }
    kirimkan(isi, sesiMasihSama);
  };

  // Kedua pilihan melepas kunci lama; catatannya tetap tersimpan sampai ada jawaban berhasil yang terbaca.
  const putuskan = (sebagaiBaru) => {
    if (!ditahan || mengirimRef.current) return;
    setDitahan(null);
    if (!ditahan.sesiMasihSama()) return;
    lepasKunci(ditahan);
    if (sebagaiBaru) kirimkan(denganKunci(ditahan.isi, buatKunciIdempotensi('baru')), ditahan.sesiMasihSama);
  };

  return {
    ajukan,
    isPending: mutation.isPending,
    pilihan: ditahan ? { pesan: ditahan.pesan, labelBaru: LABEL_KIRIM_BARU[jenis] } : null,
    tutupPilihan: () => putuskan(false),
    kirimBaru: () => putuskan(true),
  };
};

export default useMutasiUang;
