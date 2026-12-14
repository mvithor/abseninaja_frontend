// Kinerja Guru menurut rancangan (tab, kartu, tabel). Ketepatan waktu tidak ada di kontrak; rata-rata gabungan dan jumlah
// per pita menunggu K1; tanpa "Unduh" (berisi nama guru, menunggu keputusan pemilik).
// Kinerja Guru (DK-B): kepatuhan harian, peringkat, perangkat ajar, tugas dan penilaian. HANYA persona kepala sekolah
// (rute di bawah dashboard/kepala-sekolah dengan portal kepala-sekolah). Satu halaman, empat tab; tab dipilih lewat
// parameter URL `?tab=` dan hanya tab yang tampil memuat data. Nama guru dan peringkat tidak disimpan di penyimpanan
// peramban atau URL. Tanpa ekspor, cetak, atau tindak lanjut dari peringkat.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Tab, Tabs } from '@mui/material';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kg-tabel.css';
import {
  JUDUL_HALAMAN, KETERANGAN_HALAMAN, TAB_KINERJA, rentangBawaan, rentangBolehDikirim, tabAman,
} from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import useBersihkanKinerjaSaatLepas from 'src/apps/kepala-sekolah/useBersihkanKinerjaSaatLepas';
import TabKepatuhan from './kinerja-guru/TabKepatuhan';
import TabPeringkat from './kinerja-guru/TabPeringkat';
import TabPerangkatAjar from './kinerja-guru/TabPerangkatAjar';
import TabTugasPenilaian from './kinerja-guru/TabTugasPenilaian';
import 'src/apps/kepala-sekolah/desain/ph.css';

const IKON_TAB = Object.freeze({ kepatuhan: 'okc', peringkat: 'chart', 'perangkat-ajar': 'grid', 'tugas-penilaian': 'ok' });

export const KinerjaGuruPage = () => {
  const {
    userId, hariIni, zona, jabatan, jabatanKecil, namaSekolah,
  } = usePenggunaKepsek();
  // Jaring pengaman utama: halaman dilepas (kembali, pengalihan, pindah portal) membuang keluarga kunci Kinerja Guru.
  useBersihkanKinerjaSaatLepas(userId);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // Query string hanya memuat tab terpilih (dan tidak pernah nama atau peringkat guru).
  const tab = tabAman(new URLSearchParams(search).get('tab'));

  // Rentang dipakai bersama tab Peringkat dan Tugas dan Penilaian (angka tugas dan penilaian adalah komponen peringkat).
  const [rentang, setRentang] = useState(() => rentangBawaan(hariIni));
  const [draf, setDraf] = useState(() => rentangBawaan(hariIni));
  // Rentang yang tidak sah (di atas 100 hari, terbalik, sesudah hari ini) tidak pernah menjadi rentang terapan.
  const terapkan = () => {
    if (rentangBolehDikirim(draf, hariIni)) setRentang({ dari: draf.dari, sampai: draf.sampai });
  };
  const setelUlang = () => {
    const awal = rentangBawaan(hariIni);
    setDraf(awal);
    setRentang(awal);
  };

  const pilihTab = (_e, nilai) => navigate({ pathname, search: `?tab=${tabAman(nilai)}` }, { replace: true });
  const propsRentang = {
    userId, hariIni, jabatanKecil, rentang, draf, onUbahDraf: setDraf, onTerapkan: terapkan, onSetelUlang: setelUlang,
  };

  return (
    <HalamanKepsek judul={JUDUL_HALAMAN} keterangan={`Kepatuhan harian, peringkat, perangkat ajar, tugas dan penilaian guru untuk ${jabatanKecil}`} kelas="kg-hal">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL_HALAMAN}</h1>
            <div className="kx-sub"><span>{KETERANGAN_HALAMAN}</span></div>
            {/* Label jabatan dan nama sekolah dari sesi (usePenggunaKepsek); bukan dari server per halaman. */}
            <div className="kx-sub"><span>{[`Dilihat oleh ${jabatan}`, namaSekolah].filter(Boolean).join(' · ')}</span></div>
          </div>
        </div>
        <div>

      <Tabs
        value={tab}
        onChange={pilihTab}
        variant="scrollable"
        scrollButtons={false}
        aria-label="Bagian kinerja guru"
        sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        {TAB_KINERJA.map((t) => (
          <Tab
            key={t.kunci}
            value={t.kunci}
            label={t.label}
            id={`tab-kinerja-${t.kunci}`}
            aria-controls={`panel-kinerja-${t.kunci}`}
            icon={<Ikon nama={IKON_TAB[t.kunci]} s={18} w={1.8} />}
            iconPosition="start"
            className="ph-tab"
          />
        ))}
      </Tabs>

      {/* Empat wadah panel dengan id tetap supaya setiap aria-controls punya target; hanya panel aktif yang memuat data. */}
      <Box sx={{ minWidth: 0 }}>
        {TAB_KINERJA.map((t) => (
          <Box
            key={t.kunci}
            role="tabpanel"
            id={`panel-kinerja-${t.kunci}`}
            aria-labelledby={`tab-kinerja-${t.kunci}`}
            hidden={t.kunci !== tab}
            sx={{ minWidth: 0 }}
          >
            {t.kunci === tab && t.kunci === 'kepatuhan' && <TabKepatuhan userId={userId} hariIni={hariIni} jabatanKecil={jabatanKecil} />}
            {t.kunci === tab && t.kunci === 'peringkat' && <TabPeringkat {...propsRentang} />}
            {t.kunci === tab && t.kunci === 'perangkat-ajar' && <TabPerangkatAjar userId={userId} zona={zona} jabatanKecil={jabatanKecil} />}
            {t.kunci === tab && t.kunci === 'tugas-penilaian' && <TabTugasPenilaian {...propsRentang} />}
          </Box>
        ))}
      </Box>
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default KinerjaGuruPage;
