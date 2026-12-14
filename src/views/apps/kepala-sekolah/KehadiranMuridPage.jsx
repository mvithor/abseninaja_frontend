// Kehadiran Murid menurut rancangan: tren 7 atau 30 hari (batang bisa diklik) dan alpa per kelas pada satu tanggal.
// Angka hari ini dan kolom hadir, terlambat, sakit, izin menunggu K1, jadi belum digambar. Satu panggilan per parameter.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  OPSI_KUERI, ambilPerKelas, ambilTren, kunciPerKelas, kunciTren, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  BATAS_TANGGAL, PESAN_BELUM_ADA_DATA_TANGGAL, PESAN_SEMESTER_BELUM_DIATUR, semesterBelumDiatur, susunPerKelas, susunTren,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import { judulTanggal } from 'src/apps/admin-sekolah/dasbor/aturan/waktu';
import NavigasiTanggal from 'src/apps/admin-sekolah/sesi/NavigasiTanggal';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import { PORTAL_SESI_KEPSEK } from 'src/apps/kepala-sekolah/sesi/portalSesi';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import Kartu from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuTren from 'src/apps/kepala-sekolah/ringkasan/KartuTren';
import { susunBatang } from 'src/apps/kepala-sekolah/ringkasan/aturanRingkasan';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';

const TEKS_BANTU_KELAS = (
  'Alpa dan tercatat memakai kelas pada saat absensi dicatat. Murid saat ini memakai kelas murid sekarang, '
  + 'jadi angkanya dapat berbeda bila murid pindah kelas.'
);
const KOLOM = ['Kelas', 'Alpa', 'Tercatat', 'Murid saat ini'];

export const KehadiranMuridPage = () => {
  const { userId, hariIni, namaSekolah } = usePenggunaKepsek();
  const aktif = Boolean(userId);
  const [hari, setHari] = useState(7);
  const [tanggal, setTanggal] = useState(hariIni);

  const tren = useQuery({
    queryKey: kunciTren(userId, hari), queryFn: ({ signal }) => ambilTren(axiosInstance, hari, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const perKelas = useQuery({
    queryKey: kunciPerKelas(userId, tanggal), queryFn: ({ signal }) => ambilPerKelas(axiosInstance, tanggal, signal), enabled: aktif, ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(tren.error, perKelas.error);

  /** Server menolak tanggal sesudah hari ini dan di luar rentangnya, jadi tidak pernah dipilih. null = hari ini. */
  const ubahTanggal = (baru) => {
    if (baru === null) setTanggal(hariIni);
    else if (baru >= BATAS_TANGGAL.min && baru <= hariIni) setTanggal(baru);
  };

  const pola = tren.data ? susunTren(tren.data.data) : null;
  const kelas = perKelas.data ? susunPerKelas(perKelas.data) : null;

  return (
    <HalamanKepsek judul="Kehadiran Murid" keterangan="Tren kehadiran dan alpa per kelas">
      <KonteksPortalSesi.Provider value={PORTAL_SESI_KEPSEK}>
        <div className="ct kx">
          <div className="kepala">
            <div>
              <h1 className="ju">Kehadiran Murid</h1>
              <div className="sub">{[namaSekolah, judulTanggal(tanggal)].filter(Boolean).join(' · ')}</div>
            </div>
            <NavigasiTanggal tanggal={tanggal} hariIni={hariIni} onUbah={ubahTanggal} />
          </div>

          {(semesterBelumDiatur(tren.data?.meta) || semesterBelumDiatur(perKelas.data?.meta)) && (
            <div className="kx-nt" style={{ marginTop: 0 }}><Ikon nama="info" /><span>{PESAN_SEMESTER_BELUM_DIATUR}</span></div>
          )}

          <div className="kx-g">
            <KartuTren
              kelas="kx-12"
              hari={hari}
              onHari={setHari}
              tren={pola ? susunBatang(pola) : null}
              memuat={tren.isLoading}
              galat={pesanGalatKueri(tren)}
              onUlang={() => tren.refetch()}
              dipilih={tanggal}
              onPilih={ubahTanggal}
            />
            <Kartu
              judul="Alpa per kelas"
              sub={formatTanggal(tanggal)}
              kelas="kx-12"
              memuat={perKelas.isLoading}
              galat={pesanGalatKueri(perKelas)}
              adaData={Boolean(kelas)}
              onUlang={() => perKelas.refetch()}
              tinggiMuat={240}
            >
              {kelas?.libur && (
                <div className="kx-ok">
                  <span className="ico"><Ikon nama="sun" s={22} w={1.8} /></span>
                  <b>Hari libur</b>
                  <span>{`${formatTanggal(tanggal)} bukan hari sekolah, jadi tidak ada angka alpa.`}</span>
                </div>
              )}
              {kelas && !kelas.libur && kelas.baris.length === 0 && <p className="kx-fo">Belum ada data kelas untuk tanggal ini.</p>}
              {kelas && !kelas.libur && kelas.baris.length > 0 && (
                <>
                  {kelas.tanpaData && <p className="kx-fo" role="status">{PESAN_BELUM_ADA_DATA_TANGGAL}</p>}
                  <div className="kx-tbw">
                    <table className="kx-tb" aria-label={`Alpa per kelas, ${formatTanggal(tanggal)}`}>
                      <thead><tr>{KOLOM.map((k) => <th key={k}>{k}</th>)}</tr></thead>
                      <tbody>
                        {kelas.baris.map((b) => (
                          <tr key={b.kunci}>
                            <td>{b.kelas}</td><td>{b.alpa ?? '-'}</td><td>{b.tercatat ?? '-'}</td><td>{b.murid ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="kx-fo">{TEKS_BANTU_KELAS}</p>
                </>
              )}
            </Kartu>
          </div>
        </div>
      </KonteksPortalSesi.Provider>
    </HalamanKepsek>
  );
};

export default KehadiranMuridPage;
