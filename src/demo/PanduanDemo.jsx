// Memasang panel "Panduan alur" (`panduan/PanduanAlur.jsx`, ditulis terpisah) bila panel dan `cerita.json` ada.
// Tanpa salah satunya, atau tanpa cerita untuk peran yang punya rekaman, tidak ada yang tampil.
import { Suspense, lazy, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { peranDariHeader } from './token.js';
import { ceritaUntukPeran } from './peran.js';
import { siapkanMasuk } from './masukDemo.js';
import { usePindahPeran } from './pindahPeran.js';
import { TOMBOL_PERAN } from './sumber.js';

const PANEL = import.meta.glob('./panduan/PanduanAlur.jsx');
const CERITA = import.meta.glob('./cerita.json', { import: 'default' });
const muatPanel = PANEL['./panduan/PanduanAlur.jsx'];
const muatCerita = CERITA['./cerita.json'];
const PanduanAlur = muatPanel ? lazy(muatPanel) : null;

export default function PanduanDemo() {
  const [cerita, setCerita] = useState([]);
  const token = useSelector((state) => state.user.accessToken);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pindahPeran = usePindahPeran();

  useEffect(() => {
    if (!PanduanAlur || !muatCerita) return;
    muatCerita().then((isi) => {
      const berekaman = new Set(TOMBOL_PERAN.map((baris) => baris.peran));
      setCerita(ceritaUntukPeran(isi, [...berekaman]).filter((c) => berekaman.has(c.peran)));
    }).catch(() => setCerita([]));
  }, []);

  if (!PanduanAlur || cerita.length === 0) return null;
  const peranAktif = token ? peranDariHeader(token) : null;

  const pilih = async (dipilih) => {
    if (dipilih.peran === peranAktif) navigate(dipilih.jalur);
    else pindahPeran(await siapkanMasuk(dipilih.peran, { dispatch, queryClient }), dipilih.jalur);
  };

  return (
    <Suspense fallback={null}>
      <PanduanAlur cerita={cerita} peranAktif={peranAktif} daftarPeran={TOMBOL_PERAN} onPilih={pilih} />
    </Suspense>
  );
}
