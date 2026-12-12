// Hook halaman verifikasi dokumen publik. Tanpa React Query: data ini tidak boleh masuk cache bersama.
//
// - Kode cek TIDAK dibaca dari URL di sini: `penangkapKode` sudah mengosongkan fragmen sebelum router membaca lokasi dan
//   menitipkan kodenya sekali. Hook mengambil titipan itu untuk nomornya (saat dipasang dan setiap kali ada tautan baru, termasuk
//   untuk nomor yang SAMA), lalu memulai pemeriksaan baru; pemeriksaan sebelumnya dibatalkan dan responsnya diabaikan.
// - Satu GET per tautan: titipan diambil sekali pakai, jadi pasang-lepas-pasang StrictMode tidak menggandakan GET. Pembatalan
//   sungguhan (AbortController) hanya bila komponen benar-benar dilepas.
// - Kode hanya ada di `kodeRef` selama permintaan atau percobaan ulang yang sah (429, 503, galat jaringan); dibuang setelah
//   hasil final (asli, dicabut, tidak ditemukan), saat fragmen rusak, dan saat dilepas. Tidak ada salinan di state React.
// - Tenggat 429 per endpoint (`tenggatVerifikasi`) mengunci formulir dan tombol ulang sejak pemasangan; pembaruan dijadwalkan
//   terhadap batas absolut (timer satu kali) selain tick satu detik untuk hitung mundur.

import { useCallback, useEffect, useRef, useState } from 'react';
import { periksaDokumen } from './apiVerifikasiDokumen.js';
import { nomorSah } from './aturanVerifikasi.js';
import { penangkapKode } from './penangkapKode.js';
import { tenggatVerifikasi } from './tenggatVerifikasi.js';

const KOSONG = Object.freeze({ fase: 'form', dokumen: null, pesan: '', asal: 'fragmen' });
const TIDAK_DITEMUKAN = Object.freeze({ ...KOSONG, fase: 'tidak-ditemukan' });

export function useVerifikasiDokumen({ nomor, klien, penangkap = penangkapKode } = {}) {
  const nomorBenar = nomorSah(nomor);
  const [keadaan, setKeadaan] = useState(() => {
    if (!nomorBenar) return TIDAK_DITEMUKAN;
    const tertunda = penangkap.adaTertunda(nomor);
    if (tertunda === 'sah') return { ...KOSONG, fase: 'memuat' };
    return tertunda === 'rusak' ? TIDAK_DITEMUKAN : KOSONG;
  });
  // Nomor tak sah: penolakan sudah final saat dipasang, jadi fokus langsung ke pesannya.
  const [fokus, setFokus] = useState(() => (nomorBenar ? 0 : 1));
  const [kini, setKini] = useState(() => Date.now());
  const kodeRef = useRef(null);
  const kendaliRef = useRef(null);
  const terpasang = useRef(false);

  const mulai = useCallback((kode, asal = 'fragmen') => {
    if (!nomorBenar) {
      kodeRef.current = null;
      setKeadaan(TIDAK_DITEMUKAN);
      return;
    }
    kodeRef.current = kode;
    // Pemeriksaan sebelumnya (kode lama) dibatalkan; responsnya diabaikan lewat pembanding `kendaliRef` di bawah.
    kendaliRef.current?.abort();
    if (tenggatVerifikasi.sisaDetik() > 0) {
      kendaliRef.current = null;
      setKini(Date.now());
      setKeadaan({ ...KOSONG, fase: 'tunggu', asal });
      setFokus((n) => n + 1);
      return;
    }
    const kendali = new AbortController();
    kendaliRef.current = kendali;
    setKeadaan({ ...KOSONG, fase: 'memuat', asal });
    periksaDokumen(nomor, kode, { signal: kendali.signal, klien }).then((hasil) => {
      if (kendaliRef.current !== kendali || !terpasang.current || hasil.jenis === 'batal') return;
      if (hasil.jenis === 'ok') {
        kodeRef.current = null;
        setKeadaan({ ...KOSONG, fase: 'ok', dokumen: hasil.dokumen, asal });
      } else if (hasil.jenis === 'tidak-ditemukan') {
        kodeRef.current = null;
        setKeadaan({ ...KOSONG, fase: 'tidak-ditemukan', asal });
      } else if (hasil.jenis === 'tunggu') {
        tenggatVerifikasi.catat(hasil.detik);
        setKini(Date.now());
        setKeadaan({ ...KOSONG, fase: 'tunggu', asal });
      } else if (hasil.jenis === 'sibuk') {
        setKeadaan({ ...KOSONG, fase: 'sibuk', asal });
      } else {
        setKeadaan({ ...KOSONG, fase: 'galat', pesan: hasil.pesan ?? '', asal });
      }
      setFokus((n) => n + 1);
    });
  }, [nomor, nomorBenar, klien]);

  useEffect(() => {
    terpasang.current = true;
    const sambut = () => {
      const titipan = penangkap.ambil(nomor);
      if (!titipan) return;
      if (titipan.kode) {
        mulai(titipan.kode, 'fragmen');
      } else {
        // Parameter `kode=` ada tetapi rusak: batalkan yang berjalan, kosongkan hasil lama, tampilkan penolakan seragam.
        kendaliRef.current?.abort();
        kendaliRef.current = null;
        kodeRef.current = null;
        setKeadaan(TIDAK_DITEMUKAN);
        setFokus((n) => n + 1);
      }
    };
    penangkap.tangkapSekarang();
    sambut();
    const lepasLangganan = penangkap.langgan(sambut);
    return () => {
      terpasang.current = false;
      lepasLangganan();
      const kendali = kendaliRef.current;
      // StrictMode memasang ulang seketika: batalkan hanya bila tetap terlepas setelah giliran ini.
      setTimeout(() => {
        if (!terpasang.current) {
          kendali?.abort();
          kodeRef.current = null;
        }
      }, 0);
    };
  }, [mulai, nomor, nomorBenar, penangkap]);

  // Hitung mundur: tick satu detik untuk tampilan, ditambah SATU timer ke batas absolut tenggat agar pembukaan kunci tidak
  // bergantung pada ketepatan interval. Tenggat yang diperpanjang (429 baru) menjadwalkan ulang lewat `sampai`.
  const sampai = tenggatVerifikasi.sampai();
  const terkunci = tenggatVerifikasi.sisaMs(kini) > 0;
  useEffect(() => {
    if (!terkunci) return undefined;
    const jam = setInterval(() => setKini(Date.now()), 1000);
    const batas = setTimeout(() => setKini(Date.now()), tenggatVerifikasi.sisaMs() + 5);
    return () => { clearInterval(jam); clearTimeout(batas); };
  }, [terkunci, sampai]);

  /** Dari formulir: kode sudah divalidasi pemanggil. */
  const periksa = useCallback((kode) => mulai(kode, 'formulir'), [mulai]);
  /** Ulangi dengan kode yang masih di memori (setelah 429, 503, atau galat jaringan). */
  const cobaLagi = useCallback(() => {
    if (kodeRef.current) mulai(kodeRef.current, 'ulang');
    else setKeadaan(KOSONG);
  }, [mulai]);

  return {
    ...keadaan,
    nomorBenar,
    terkunci,
    sisaDetik: terkunci ? tenggatVerifikasi.sisaDetik(kini) : 0,
    fokus,
    periksa,
    cobaLagi,
  };
}
