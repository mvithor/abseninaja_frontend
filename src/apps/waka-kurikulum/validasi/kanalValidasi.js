import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

// Validasi perangkat ajar dibuka di tab browser baru (pratinjau PDF lebih besar). Setelah keputusan
// disimpan, tab validasi mengabarkan tab asal (detail guru / dashboard) lewat BroadcastChannel supaya
// datanya segar dan pesan sukses tampil di sana.

const NAMA_KANAL = 'abseninaja-validasi-perangkat-ajar';

/** Kunci query yang berubah setelah validasi. */
export const KUNCI_SETELAH_VALIDASI = [
  ['waka-perangkat-guru-detail'],
  ['waka-perangkat-guru-list'],
  ['waka-perangkat-ringkasan'],
  ['perangkat-ajar-riwayat'],
];

export const urlDetailGuru = (guruId, semesterId) =>
  `/dashboard/waka-kurikulum/perangkat-ajar/guru/${guruId}${semesterId ? `?semester=${semesterId}` : ''}`;

export const urlValidasi = (guruId, dokumenId, semesterId) =>
  `/dashboard/waka-kurikulum/perangkat-ajar/guru/${guruId}/validasi/${dokumenId}${semesterId ? `?semester=${semesterId}` : ''}`;

/** Panggil langsung dari handler klik agar tidak diblokir pemblokir pop-up. */
export const bukaTabValidasi = (guruId, dokumenId, semesterId) => {
  // Rute seasal, tetapi tab baru tetap tidak diberi pegangan ke tab asal; kabar hasilnya lewat BroadcastChannel.
  window.open(urlValidasi(guruId, dokumenId, semesterId), '_blank', 'noopener,noreferrer');
};

export const kabarkanValidasiSelesai = (pesan) => {
  if (typeof BroadcastChannel === 'undefined') return;
  const kanal = new BroadcastChannel(NAMA_KANAL);
  kanal.postMessage({ pesan });
  kanal.close();
};

/** Dipasang di tab asal: segarkan data dan jalankan `onSelesai(pesan)` saat validasi di tab lain selesai. */
export const useDengarValidasi = (onSelesai) => {
  const queryClient = useQueryClient();
  const onSelesaiRef = useRef(onSelesai);
  useEffect(() => {
    onSelesaiRef.current = onSelesai;
  });
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const kanal = new BroadcastChannel(NAMA_KANAL);
    kanal.onmessage = (e) => {
      KUNCI_SETELAH_VALIDASI.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
      onSelesaiRef.current?.(e.data?.pesan);
    };
    return () => kanal.close();
  }, [queryClient]);
};
