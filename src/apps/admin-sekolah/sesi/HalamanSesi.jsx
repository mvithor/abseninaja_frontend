// Halaman "Sesi Mengajar" admin sekolah. Memegang tanggal (`?tanggal=`) dan sesi yang dibuka; satu permintaan daftar
// untuk seluruh halaman. Saringan dipegang DaftarSesi.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { pilihNamaSekolah } from '../../../utils/sekolahSesi.js';
import { PONSEL } from '../dasbor/umum/layar.js';
import { tanggalSah } from './aturan.js';
import { pesanGalatSesi } from './api.js';
import { useDaftarSesi, useHariSekolah } from './kueri.js';
import { PenyediaToastSesi } from './ToastSesi.jsx';
import KepalaSesi from './KepalaSesi.jsx';
import NavigasiTanggal from './NavigasiTanggal.jsx';
import DaftarSesi from './DaftarSesi.jsx';
import PanelRincian from './PanelRincian.jsx';

const HalamanSesi = () => {
  const [sp, setSp] = useSearchParams();
  const tanggalUrl = tanggalSah(sp.get('tanggal'));
  const hariSekolah = useHariSekolah();
  const namaSekolah = useSelector(pilihNamaSekolah);
  const kueri = useDaftarSesi(tanggalUrl);
  const galat = kueri.isError ? pesanGalatSesi(kueri.error) : null;
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint tidak ada atau aksesnya dicabut.
  const data = galat && (galat.belumTersedia || galat.status === 403) ? undefined : kueri.data;
  const meta = data?.meta ?? null;
  const hariIni = meta?.hariIni ?? hariSekolah;
  const tanggal = tanggalUrl ?? meta?.tanggal ?? hariSekolah;

  const [dibuka, setDibuka] = useState(null);
  // Berpindah tanggal (tombol, kalender, atau tombol kembali) menutup panel.
  if (dibuka && dibuka.tanggal !== tanggal) setDibuka(null);
  const terbuka = dibuka?.tanggal === tanggal ? dibuka : null;

  /** null, tanggal tidak sah, atau hari ini menghapus parameter. */
  const ubahTanggal = (baru) => setSp((lama) => {
    const isian = new URLSearchParams(lama);
    if (tanggalSah(baru) && baru !== hariIni) isian.set('tanggal', baru);
    else isian.delete('tanggal');
    return isian;
  });

  return (
    <PenyediaToastSesi diSampingPanel={Boolean(terbuka)}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '28px', [PONSEL]: { gap: 'clamp(16px, 4.6vw, 20px)' } }}>
        <KepalaSesi namaSekolah={namaSekolah} meta={meta} daftar={data?.daftar} galat={Boolean(galat)}>
          <NavigasiTanggal tanggal={tanggal} hariIni={hariIni} onUbah={ubahTanggal} />
        </KepalaSesi>
        <DaftarSesi
          data={data}
          memuat={!data && !galat}
          galat={galat}
          onUlang={() => kueri.refetch()}
          tanggal={tanggal}
          hariIni={hariIni}
          onUbahTanggal={ubahTanggal}
          onBuka={(sesiId) => setDibuka({ sesiId, tanggal })}
        />
      </Box>
      <PanelRincian
        sesiId={terbuka?.sesiId ?? null}
        tanggal={tanggal}
        sesiAwal={data?.daftar.find((s) => s.sesiId === terbuka?.sesiId) ?? null}
        meta={meta}
        onTutup={() => setDibuka(null)}
      />
    </PenyediaToastSesi>
  );
};

export default HalamanSesi;
