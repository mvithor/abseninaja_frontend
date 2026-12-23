// Kinerja Guru menurut rancangan: periode dan "Unduh" di kepala, strip angka, tab di dalam satu kartu, lalu catatan.
// Ketepatan waktu tidak ada di kontrak.
// Kinerja Guru (DK-B): kepatuhan harian, peringkat, perangkat ajar, tugas dan penilaian. HANYA persona kepala sekolah
// (rute di bawah dashboard/kepala-sekolah dengan portal kepala-sekolah). Satu halaman, empat tab; tab dipilih lewat
// parameter URL `?tab=` dan hanya tab yang tampil memuat data. Nama guru dan peringkat tidak disimpan di penyimpanan
// peramban atau URL. Tanpa tindak lanjut dari peringkat.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Tab, Tabs } from '@mui/material';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kg-tabel.css';
import 'src/apps/kepala-sekolah/desain/kg.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import {
  JUDUL_HALAMAN, TAB_KINERJA, rentangBawaan, tabAman,
} from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import useBersihkanKinerjaSaatLepas from 'src/apps/kepala-sekolah/useBersihkanKinerjaSaatLepas';
import RingkasanKinerja from './kinerja-guru/RingkasanKinerja';
import KepalaKinerja from './kinerja-guru/KepalaKinerja';
import CatatanKinerja from './kinerja-guru/CatatanKinerja';
import TabKepatuhan from './kinerja-guru/TabKepatuhan';
import TabPeringkat from './kinerja-guru/TabPeringkat';
import TabPerangkatAjar from './kinerja-guru/TabPerangkatAjar';
import TabTugasPenilaian from './kinerja-guru/TabTugasPenilaian';
import 'src/apps/kepala-sekolah/desain/ph.css';

const TAMPIL_BAWAAN = Object.freeze({ komponen: 'gabungan', urutan: 'terbaik', halaman: 1 });
const IKON_TAB = Object.freeze({ kepatuhan: 'cal', peringkat: 'chart', 'perangkat-ajar': 'dok', 'tugas-penilaian': 'okc' });

export const KinerjaGuruPage = () => {
  const { userId, hariIni, zona, jabatanKecil } = usePenggunaKepsek();
  // Jaring pengaman utama: halaman dilepas (kembali, pengalihan, pindah portal) membuang keluarga kunci Kinerja Guru.
  useBersihkanKinerjaSaatLepas(userId);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // Query string hanya memuat tab terpilih (dan tidak pernah nama atau peringkat guru).
  const tab = tabAman(new URLSearchParams(search).get('tab'));

  // Rentang dipakai bersama tab Peringkat dan Tugas dan Penilaian (angka tugas dan penilaian adalah komponen peringkat).
  const [rentang, setRentang] = useState(() => rentangBawaan(hariIni));
  const [draf, setDraf] = useState(() => rentangBawaan(hariIni));
  // Komponen, urutan, dan halaman yang sedang tampil di tab Peringkat; "Unduh" mengikutinya.
  const [tampil, setTampil] = useState(TAMPIL_BAWAAN);
  // Diturunkan SAAT RENDER (bukan lewat efek): periode baru mulai dari halaman 1, dan tab Peringkat yang dibuka lagi mulai dari
  // bawaan. Lewat efek, kepala halaman sempat menerima `tampil` usang dan mengirim satu permintaan peringkat yang terbuang.
  const kunciRentang = `${rentang.dari}|${rentang.sampai}`;
  const [lalu, setLalu] = useState({ tab, kunciRentang });
  if (lalu.tab !== tab || lalu.kunciRentang !== kunciRentang) {
    setLalu({ tab, kunciRentang });
    setTampil(lalu.tab !== tab ? TAMPIL_BAWAAN : (t) => (t.halaman === 1 ? t : { ...t, halaman: 1 }));
  }
  const pilihTab = (_e, nilai) => navigate({ pathname, search: `?tab=${tabAman(nilai)}` }, { replace: true });
  const propsRentang = { userId, hariIni, jabatanKecil, rentang };

  return (
    <HalamanKepsek judul={JUDUL_HALAMAN} keterangan={`Kepatuhan harian, peringkat, perangkat ajar, tugas dan penilaian guru untuk ${jabatanKecil}`} kelas="kg-hal">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL_HALAMAN}</h1>
            <div className="kx-sub"><span>Kehadiran mengajar, keterisian, perangkat ajar, tugas dan penilaian</span></div>
          </div>
          <KepalaKinerja {...propsRentang} draf={draf} onUbahDraf={setDraf} onRentang={setRentang} tampil={tab === 'peringkat' ? tampil : null} />
        </div>
        <RingkasanKinerja {...propsRentang} zona={zona} onTab={(nilai) => pilihTab(null, nilai)} />
        <section className="kt kg-main" style={{ marginTop: 24 }}>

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
            {t.kunci === tab && t.kunci === 'peringkat' && <TabPeringkat {...propsRentang} onTampil={setTampil} />}
            {t.kunci === tab && t.kunci === 'perangkat-ajar' && <TabPerangkatAjar userId={userId} zona={zona} jabatanKecil={jabatanKecil} />}
            {t.kunci === tab && t.kunci === 'tugas-penilaian' && <TabTugasPenilaian {...propsRentang} />}
          </Box>
        ))}
      </Box>
        </section>
        <CatatanKinerja {...propsRentang} />
      </div>
    </HalamanKepsek>
  );
};

export default KinerjaGuruPage;
