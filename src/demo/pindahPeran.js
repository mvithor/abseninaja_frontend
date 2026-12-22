// Pindah peran dari Panduan alur. Perubahan sesi di Redux dirender lebih dulu daripada perpindahan rute, sehingga halaman
// peran lama sempat menilai dirinya dengan peran baru lalu melempar ke /forbidden. Karena itu: pergi dulu ke rute kosong
// tanpa penjaga, ganti sesi di sana, baru ke halaman tujuan.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/** Terdaftar di `routes/Router.jsx` hanya pada mode demo. */
export const JALUR_PINDAH = '/demo/pindah';

export function usePindahPeran() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [antre, setAntre] = useState(null);
  useEffect(() => {
    if (!antre || pathname !== JALUR_PINDAH) return;
    setAntre(null);
    antre.terapkan();
    navigate(antre.jalur, { replace: true });
  }, [antre, pathname, navigate]);
  return (terapkan, jalur) => {
    setAntre({ terapkan, jalur });
    navigate(JALUR_PINDAH);
  };
}
