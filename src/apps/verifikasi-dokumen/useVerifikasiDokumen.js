// Hook halaman verifikasi dokumen publik. Tanpa React Query: data ini tidak boleh masuk cache bersama.
//
// - Fragmen `#kode=...` dibaca SEKALI saat komponen dibuat (state, bukan redux atau penyimpanan), lalu dikosongkan dari
//   URL lewat `history.replaceState` (tidak memicu navigasi router).
// - Satu GET per tampilan: penjaga `sudahMulai` bertahan di antara pasang-lepas-pasang StrictMode. Pembatalan sungguhan
//   (AbortController) hanya bila komponen benar-benar dilepas, bukan pada lepas-pasang sesaat StrictMode.
// - Kode tidak disimpan setelah jawaban final (asli, tidak ditemukan); hanya bertahan untuk "Coba lagi" saat 429/503/galat.

import { useCallback, useEffect, useRef, useState } from 'react';
import { periksaDokumen } from './apiVerifikasiDokumen.js';
import { bacaKodeDariFragmen } from './aturanVerifikasi.js';
import { tenggatVerifikasi } from './tenggatVerifikasi.js';

const KOSONG = Object.freeze({ fase: 'form', dokumen: null, pesan: '', asal: 'fragmen' });

export function useVerifikasiDokumen({ nomor, klien } = {}) {
  const [kodeAwal] = useState(() => (typeof window === 'undefined' ? null : bacaKodeDariFragmen(window.location.hash)));
  const [keadaan, setKeadaan] = useState(() => (kodeAwal ? { ...KOSONG, fase: 'memuat' } : KOSONG));
  const [fokus, setFokus] = useState(0);
  const [kini, setKini] = useState(() => Date.now());
  const kodeRef = useRef(kodeAwal);
  const kendaliRef = useRef(null);
  const terpasang = useRef(false);
  const sudahMulai = useRef(false);

  const mulai = useCallback((kode, asal = 'fragmen') => {
    kodeRef.current = kode;
    if (tenggatVerifikasi.sisaDetik() > 0) {
      setKini(Date.now());
      setKeadaan({ ...KOSONG, fase: 'tunggu', asal });
      setFokus((n) => n + 1);
      return;
    }
    kendaliRef.current?.abort();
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
  }, [nomor, klien]);

  useEffect(() => {
    terpasang.current = true;
    // Fragmen dikosongkan apa pun isinya; kode yang sah sudah ada di state.
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    if (kodeAwal && !sudahMulai.current) {
      sudahMulai.current = true;
      mulai(kodeAwal);
    }
    return () => {
      terpasang.current = false;
      const kendali = kendaliRef.current;
      // StrictMode memasang ulang seketika: batalkan hanya bila tetap terlepas setelah giliran ini.
      setTimeout(() => { if (!terpasang.current) kendali?.abort(); }, 0);
    };
  }, [kodeAwal, mulai]);

  const sedangTunggu = keadaan.fase === 'tunggu';
  useEffect(() => {
    if (!sedangTunggu) return undefined;
    const jam = setInterval(() => {
      setKini(Date.now());
      if (tenggatVerifikasi.sisaDetik() === 0) clearInterval(jam);
    }, 1000);
    return () => clearInterval(jam);
  }, [sedangTunggu]);

  /** Dari formulir: kode sudah divalidasi pemanggil. */
  const periksa = useCallback((kode) => mulai(kode, 'formulir'), [mulai]);
  /** Ulangi dengan kode yang masih di memori (setelah 429, 503, atau galat jaringan). */
  const cobaLagi = useCallback(() => {
    if (kodeRef.current) mulai(kodeRef.current, 'ulang');
    else setKeadaan(KOSONG);
  }, [mulai]);

  return {
    ...keadaan,
    sisaDetik: keadaan.fase === 'tunggu' ? tenggatVerifikasi.sisaDetik(kini) : 0,
    fokus,
    periksa,
    cobaLagi,
  };
}
