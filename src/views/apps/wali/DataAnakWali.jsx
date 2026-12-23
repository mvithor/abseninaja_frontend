import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Snackbar } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { anakTidakDitemukan, BAGIAN_KODE, PESAN_ANAK_TIDAK_DITEMUKAN, pesanGalatWali } from 'src/components/wali-data/waliConfig';
import { useAnakTerpilih, useDataAnak } from 'src/components/wali-data/useAnakWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { adaDraf } from 'src/apps/wali/useDraf';
import { JudulHalaman, KartuWali, Kosong, PilihAnak } from 'src/apps/wali/pantau/komponen';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import RingkasanAnak from 'src/apps/wali/data-anak/RingkasanAnak';
import { URL_WALI } from 'src/apps/wali/navWali';
import 'src/apps/wali/data-anak/da.css';

const inisial = (nama = '') => nama.trim().split(/\s+/).slice(0, 2).map((k) => k[0] || '').join('').toUpperCase();
const subAnak = (a) => `${a.bagian_lengkap} dari ${a.total_bagian} bagian`;

// Isian data anak (PRD Portal Wali Web): empat bagian. Dulu Beranda; kini halaman sendiri karena Beranda
// menampilkan pemantauan harian (PRD Frontend Mobile Wali §4 Layar 3).
const DataAnakWali = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userId = useSelector((state) => state.user?.userId ?? null);
  const { list, anak, anakId, setAnakId, isLoading, isError, error, refetch } = useAnakTerpilih();
  const detail = useDataAnak(anakId);
  const [pesan, setPesan] = useState(location.state?.pesan || '');

  // Pesan sukses dari halaman isi dibawa lewat state navigasi; hapus agar tidak muncul lagi saat refresh.
  useEffect(() => {
    if (location.state?.pesan) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  const data = detail.data;
  const draf = Object.fromEntries(BAGIAN_KODE.map((k) => [k, adaDraf(userId, anakId, k)]));

  return (
    <PageContainer title="Isi Data Anak · Orang Tua / Wali" description="Isi data anak">
      <div className="da" style={VARIABEL}>
        <JudulHalaman judul="Isi Data Anak" sub={anak ? `Bantu sekolah mendampingi ${anak.nama.split(' ')[0]} dengan tepat` : 'Bantu sekolah mendampingi anak dengan tepat'} />

        {isLoading ? (
          <Rangka tinggi={[130, 76, 76, 76, 76]} />
        ) : isError ? (
          <Galat pesan={pesanGalatWali(error, 'Data anak gagal dimuat.')} onAksi={() => refetch()} />
        ) : !anak ? (
          <KartuWali>
            <Kosong>Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.</Kosong>
          </KartuWali>
        ) : (
          <>
            {list.length > 1 ? (
              <PilihAnak daftar={list.map((a) => ({ id: a.id, nama: a.nama, sub: subAnak(a) }))} terpilih={anakId} onPilih={setAnakId} />
            ) : (
              <div className="kidone">
                <span className="avt" aria-hidden="true">{inisial(anak.nama)}</span>
                <div>
                  <b>{anak.nama}</b>
                  {/* kelas bisa null bila murid belum punya kelas (PRD Integrasi API §4.1) */}
                  <small>{anak.kelas?.nama || 'Belum ada kelas'} · {subAnak(anak)}</small>
                </div>
              </div>
            )}

            {detail.isError && anakTidakDitemukan(detail.error) ? (
              // Anak baru saja tidak tertaut/aktif (daftar di cache belum tahu): muat ulang daftar.
              <Galat pesan={`${PESAN_ANAK_TIDAK_DITEMUKAN}. Anak mungkin sudah tidak terhubung dengan akun ini.`} labelAksi="Muat ulang" onAksi={() => refetch()} />
            ) : detail.isError ? (
              <Galat pesan={pesanGalatWali(detail.error, `Isian ${anak.nama} gagal dimuat.`)} onAksi={() => detail.refetch()} />
            ) : !data ? (
              <Rangka tinggi={[130, 76, 76, 76, 76]} />
            ) : (
              <RingkasanAnak key={anakId} anak={anak} data={data} draf={draf} onBuka={(kode) => navigate(`${URL_WALI}/isi/${anakId}/${kode}`)} />
            )}
          </>
        )}
      </div>

      <Snackbar
        open={Boolean(pesan)}
        autoHideDuration={4500}
        onClose={() => setPesan('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        message={pesan}
        slotProps={{ content: { sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }}
      />
    </PageContainer>
  );
};

export default DataAnakWali;
