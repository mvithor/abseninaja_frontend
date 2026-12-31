import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { galatSesiBerganti, rekamSesi } from '../../utils/cacheSesi.js';
import { OPSI_MUTASI_TANPA_JEDA } from '../../utils/hasilTidakPasti.js';
import { buatKunciIdempotensi } from './kantin.js';
import {
  PESAN_BELUM_PASTI, ambilBerhasil, catatBerhasil, catatJawabanKirim, denganKunci, kunciTersimpan, labelKirimBaru,
  labelKirimUlang, lepasKunci, mulaiKirim, percobaanLain, pesanPilihan, pesanTidakBerjalan, rincianPilihan,
} from './kunciKirim.js';

/**
 * Mutasi uang kantin: satu permintaan pada satu waktu, dan kunci idempoten yang disimpan sejak sebelum POST serta bertahan
 * sesudah hasil belum pasti. Isi yang sama tidak dikirim lagi selama jawabannya ditunggu, juga dari halaman yang dipasang ulang;
 * peringatannya tampil lewat entri penyimpan (`pesan`).
 * `sasaranDari(isi)` menyatakan isi kiriman yang memakai satu kunci; `lingkupDari(isi)` (opsional) kelompoknya yang lebih luas
 * bila ada isian yang disimpan server tanpa dibandingkan (wajib disertai `penandaDari` dengan `nilai: { lingkup, isi }`).
 * `kirim(isi, konfigurasi)` menerima isi yang kuncinya sudah diselaraskan dan WAJIB meneruskan `konfigurasi` ke axios: di
 * dalamnya ada pemeriksaan sesi yang dijalankan interceptor tepat sebelum token ditempel, sehingga kiriman akun lama tidak
 * pernah membawa token akun baru.
 * `penandaDari(isi)` (opsional) menyatakan `{ kunci, nilai }` untuk peringatan yang bertahan sesudah pindah halaman.
 * `buktiDari(isi)` (opsional) menyatakan nomor bukti yang disimpan server tetapi tidak ikut dibandingkan pada kunci yang sama.
 * `onTidakBerjalan(pesan)` dipanggil, bukan `onBerhasil`, bila kiriman ulang dijawab dengan baris yang batal, ditolak, atau
 * gagal. Kuncinya sudah dilepas, jadi kiriman berikutnya wajib membawa kunci baru.
 * `onDikirim()` (opsional) dipanggil tepat sebelum satu permintaan benar-benar dikirim: tempat halaman membersihkan
 * peringatan milik kiriman terdahulu.
 * `pilihan` terisi bila di lingkup yang sama ada baris tercatat yang belum terbaca atau percobaan belum pasti dengan isian lain,
 * atau bila kiriman ulang dijawab dengan nomor bukti yang tidak persis sama (`onDitahan`). `kirimBaru()` mengirim isian di layar
 * dengan kunci baru; `kirimUlang[]` mengirim percobaan lama dengan isian dan kuncinya sendiri, lalu isian di layar ditanyakan
 * lagi; `tutupPilihan()` tidak mengirim apa pun.
 */
const useMutasiUang = ({
  jenis, kunciMutasi, kirim, sasaranDari, lingkupDari = sasaranDari, penandaDari, buktiDari, belumPasti: aturanBelumPasti,
  onDikirim, onBerhasil, onTidakBerjalan, onDitahan, onGagal,
}) => {
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Panggilan mutasi tetap berjalan sesudah halaman ditinggalkan, tetapi pesannya tidak lagi terbaca siapa pun.
  const terpasangRef = useRef(true);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);
  const [ditahan, setDitahan] = useState(null); // kiriman yang menunggu pilihan, beserta `pesan` dan `percobaan`

  const tanyakan = (kiriman) => {
    const percobaan = percobaanLain(kiriman);
    setDitahan({ ...kiriman, percobaan, pesan: pesanPilihan(jenis, ambilBerhasil(kiriman.lingkup), percobaan) });
  };

  // Kiriman, sekaligus variabel mutasi: semuanya dicatat saat diklik. Jawaban wajib mengenai entri yang sama walau prop halaman
  // sudah berganti, dan jawaban dari sesi sebelumnya tidak boleh menyentuh layar atau kunci ini.
  const susun = (isiBaru, sesiMasihSama) => {
    const sasaran = sasaranDari(isiBaru);
    const isi = denganKunci(isiBaru, kunciTersimpan(sasaran));
    return { isi, sasaran, lingkup: lingkupDari(isi), penanda: penandaDari?.(isi), sesiMasihSama };
  };

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: kunciMutasi,
    mutationFn: ({ isi, sesiMasihSama }) => {
      if (!sesiMasihSama()) throw galatSesiBerganti();
      return kirim(isi, { sesiMasihSama });
    },
    onSuccess: (res, kiriman) => {
      const { isi: variabel, sasaran, lingkup, penanda, sesiMasihSama, asal } = kiriman;
      if (!sesiMasihSama()) return;
      const sudahTercatat = res?.data?.idempotent_replay === true;
      const pesanBatal = pesanTidakBerjalan(res, jenis);
      const tahan = !pesanBatal && terpasangRef.current && !asal && sudahTercatat && Boolean(buktiDari)
        && (res.data.pencairan?.referensi_eksternal || '') !== (buktiDari(variabel) || '');
      // `asal`: isian di layar yang belum dikirim ketika pengguna memilih mengirim ulang percobaan lain.
      const tanyakanLagi = terpasangRef.current && (asal || (tahan && kiriman));
      catatJawabanKirim({ sasaran, variabel, penanda, tahan });
      if (pesanBatal) {
        onTidakBerjalan(pesanBatal, { variabel });
        return;
      }
      catatBerhasil(lingkup, res, { terbaca: terpasangRef.current && !tanyakanLagi });
      if (tanyakanLagi) {
        tanyakan(tanyakanLagi);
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

  const kirimkan = (kiriman) => {
    if (!mulaiKirim({ sasaran: kiriman.sasaran, variabel: kiriman.isi, penanda: kiriman.penanda })) return;
    mengirimRef.current = true;
    onDikirim?.();
    mutation.mutate(kiriman);
  };

  const ajukan = (isi) => {
    if (mengirimRef.current) return;
    const kiriman = susun(isi, rekamSesi());
    // Percobaan dengan isian yang persis sama didahulukan: kirim ulangnya memakai kunci lama.
    if (!kunciTersimpan(kiriman.sasaran)
      && (ambilBerhasil(kiriman.lingkup).length > 0 || percobaanLain(kiriman).length > 0)) {
      tanyakan(kiriman);
      return;
    }
    kirimkan(kiriman);
  };

  // Setiap pilihan melepas kunci isian di layar bila barisnya sudah diketahui; kunci percobaan lain dan catatannya bertahan.
  const putuskan = (isi, asal) => {
    if (!ditahan || mengirimRef.current) return;
    setDitahan(null);
    if (!ditahan.sesiMasihSama()) return;
    lepasKunci(ditahan);
    if (isi) kirimkan({ ...susun(isi, ditahan.sesiMasihSama), asal });
  };

  return {
    ajukan,
    isPending: mutation.isPending,
    pilihan: ditahan ? {
      pesan: ditahan.pesan,
      labelBaru: labelKirimBaru(jenis),
      rincian: rincianPilihan(jenis, ditahan.isi, ditahan.percobaan),
      kirimUlang: ditahan.percobaan.map(({ nilai: { isi } }, i) => ({
        label: labelKirimUlang(i + 1), onPilih: () => putuskan(isi, ditahan),
      })),
    } : null,
    tutupPilihan: () => putuskan(),
    kirimBaru: () => ditahan && putuskan(denganKunci(ditahan.isi, buatKunciIdempotensi('baru'))),
  };
};

export default useMutasiUang;
