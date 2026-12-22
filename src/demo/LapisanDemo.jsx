// Elemen tambahan mode demo yang dirender di atas aplikasi.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PanduanDemo from './PanduanDemo.jsx';
import SpandukDemo, { PesanDemo } from './SpandukDemo.jsx';
import { pasangBukaDiSini } from './bukaDiSini.js';
import { dengarkan } from './pemberitahuan.js';
import { useLebarSidebar } from './lebarSidebar.js';

export default function LapisanDemo() {
  const navigate = useNavigate();
  const lebarSidebar = useLebarSidebar();
  // Objek baru tiap penolakan, supaya hitungan waktunya mulai lagi.
  const [pesan, setPesan] = useState(null);
  useEffect(() => pasangBukaDiSini(window, navigate, (teks) => setPesan({ teks })), [navigate]);
  useEffect(() => dengarkan((teks) => setPesan({ teks })), []);
  useEffect(() => {
    if (!pesan) return undefined;
    const pewaktu = setTimeout(() => setPesan(null), 4000);
    return () => clearTimeout(pewaktu);
  }, [pesan]);
  return (
    <>
      <div style={{ marginLeft: lebarSidebar }}>
        <SpandukDemo />
        <PanduanDemo />
      </div>
      {pesan && <PesanDemo teks={pesan.teks} />}
    </>
  );
}
