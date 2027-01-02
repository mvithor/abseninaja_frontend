// Halaman "Sesi Mengajar", dipakai admin sekolah dan (lewat konteksPortal.js) kepala sekolah. Memegang tanggal (`?tanggal=`) dan sesi yang dibuka (dari baris daftar, atau
// `?sesi=<id>` dari dasbor); satu permintaan daftar untuk seluruh halaman. Saringan dipegang DaftarSesi.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { pilihNamaSekolah } from '../../../utils/sekolahSesi.js';
import { PONSEL } from '../dasbor/umum/layar.js';
import { tanggalSah } from './aturan.js';
import { pesanGalatSesi } from './api.js';
import { useBuangRincian, useDaftarSesi, useHariSekolah } from './kueri.js';
import { usePortalSesi } from './konteksPortal.js';
import { PenyediaToastSesi } from './ToastSesi.jsx';
import KepalaSesi from './KepalaSesi.jsx';
import NavigasiTanggal from './NavigasiTanggal.jsx';
import DaftarSesi from './DaftarSesi.jsx';
import PanelRincian from './PanelRincian.jsx';

const HalamanSesi = () => {
  const {
    hanyaBaca = false, useDaftar = useDaftarSesi, useBuang = useBuangRincian, catatanKaki = null,
  } = usePortalSesi();
  const [sp, setSp] = useSearchParams();
  const tanggalUrl = tanggalSah(sp.get('tanggal'));
  const hariSekolah = useHariSekolah();
  const namaSekolah = useSelector(pilihNamaSekolah);
  const kueri = useDaftar(tanggalUrl);
  const galat = kueri.isError ? pesanGalatSesi(kueri.error) : null;
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint tidak ada atau aksesnya dicabut.
  // Portal baca juga menutup data pada 404 berkode.
  const ditolak = Boolean(galat && (galat.belumTersedia || galat.status === 403 || (hanyaBaca && galat.status === 404)));
  const data = ditolak ? undefined : kueri.data;
  useBuang(ditolak);
  const meta = data?.meta ?? null;
  const hariIni = meta?.hariIni ?? hariSekolah;
  const tanggal = tanggalUrl ?? meta?.tanggal ?? hariSekolah;

  const [dibuka, setDibuka] = useState(null);
  // Berpindah tanggal (tombol, kalender, atau tombol kembali) dan akses yang ditolak menutup panel.
  const basi = Boolean(dibuka) && (ditolak || dibuka.tanggal !== tanggal);
  if (basi) setDibuka(null);
  const terbuka = basi ? null : dibuka;
  // Id dari URL hanya dipakai bila ada di daftar tanggal ini; selain itu diabaikan.
  const sesiId = terbuka?.sesiId ?? data?.daftar.find((s) => s.sesiId === sp.get('sesi'))?.sesiId ?? null;

  const tutupPanel = () => {
    setDibuka(null);
    if (!sp.has('sesi')) return;
    setSp((lama) => {
      const isian = new URLSearchParams(lama);
      isian.delete('sesi');
      return isian;
    }, { replace: true });
  };

  /** null, tanggal tidak sah, atau hari ini menghapus parameter. `?sesi=` milik tanggal lama ikut dibuang. */
  const ubahTanggal = (baru) => setSp((lama) => {
    const isian = new URLSearchParams(lama);
    if (tanggalSah(baru) && baru !== hariIni) isian.set('tanggal', baru);
    else isian.delete('tanggal');
    isian.delete('sesi');
    return isian;
  });

  return (
    <PenyediaToastSesi diSampingPanel={Boolean(sesiId)}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '28px', [PONSEL]: { gap: 'clamp(16px, 4.6vw, 20px)' } }}>
        <KepalaSesi namaSekolah={namaSekolah} meta={meta} daftar={data?.daftar} galat={Boolean(galat)}>
          <NavigasiTanggal tanggal={tanggal} hariIni={hariIni} onUbah={ubahTanggal} />
        </KepalaSesi>
        <DaftarSesi
          data={data}
          statusAwal={sp.get('status') === 'menunggu_pengganti' ? 'menunggu_pengganti' : undefined}
          memuat={!data && !galat}
          galat={galat}
          onUlang={() => kueri.refetch()}
          tanggal={tanggal}
          hariIni={hariIni}
          onUbahTanggal={ubahTanggal}
          onBuka={(sesiId) => setDibuka({ sesiId, tanggal })}
        />
        {catatanKaki}
      </Box>
      {/* Dilepas seluruhnya saat ditolak, supaya isi yang disimpan untuk transisi tutup tidak tetap tampil. */}
      {!ditolak && (
        <PanelRincian
          sesiId={sesiId}
          tanggal={tanggal}
          sesiAwal={data?.daftar.find((s) => s.sesiId === sesiId) ?? null}
          meta={meta}
          onTutup={tutupPanel}
        />
      )}
    </PenyediaToastSesi>
  );
};

export default HalamanSesi;
