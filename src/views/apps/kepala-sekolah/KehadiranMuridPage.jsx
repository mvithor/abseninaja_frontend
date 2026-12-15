// Kehadiran Murid menurut rancangan: angka satu tanggal, tren 7 atau 30 hari (batang bisa diklik), dan tabel per kelas.
// Angka tanggal dijumlahkan dari per kelas, jadi tetap satu panggilan per parameter. "Unduh" berisi hitungan saja.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  OPSI_KUERI, ambilPerKelas, ambilRingkasan, ambilTren, kunciPerKelas, kunciRingkasan, kunciTren, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  BATAS_TANGGAL, PESAN_BELUM_ADA_DATA_TANGGAL, labelPekanEfektif, labelSemester, PESAN_SEMESTER_BELUM_DIATUR, semesterBelumDiatur, susunPerKelas, susunTren,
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
import { csvPerKelas, susunBatang } from 'src/apps/kepala-sekolah/ringkasan/aturanRingkasan';
import { jumlahHari, susunKelas } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import RingkasanMurid from 'src/apps/kepala-sekolah/kehadiran/RingkasanMurid';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';

const KOLOM = [['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['sakit', 'Sakit'], ['izin', 'Izin'], ['alpa', 'Tanpa ket.']];
const BARIS_AWAL = 10;
const persenTeks = (persen) => (persen === null ? '-' : `${persen.toLocaleString('id-ID')}%`);
const zonaBatang = (zona) => (zona === 'g' ? '' : zona);

/** 'persen': persen hadir terendah dulu; status lain: terbanyak dulu, lalu persen hadir terendah. Kelas tanpa angka di bawah. */
const urutkan = (baris, urut) => [...baris].sort((a, b) => {
  const [x, y] = [a[urut], b[urut]];
  if (x === null || y === null) return (x === null) - (y === null);
  if (urut === 'persen') return x - y;
  return y - x || (a.persen ?? 101) - (b.persen ?? 101) || String(a.kelas).localeCompare(String(b.kelas), 'id');
});
const URUT_TEKS = { hadir: 'hadir', terlambat: 'terlambat', sakit: 'sakit', izin: 'izin', alpa: 'tanpa keterangan' };

export const KehadiranMuridPage = () => {
  const { userId, hariIni } = usePenggunaKepsek();
  const aktif = Boolean(userId);
  const [hari, setHari] = useState(7);
  const [tanggal, setTanggal] = useState(hariIni);
  const [urut, setUrut] = useState('alpa');
  const [tingkat, setTingkat] = useState('');
  const [semuaBaris, setSemuaBaris] = useState(false);

  const tren = useQuery({
    queryKey: kunciTren(userId, hari), queryFn: ({ signal }) => ambilTren(axiosInstance, hari, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const perKelas = useQuery({
    queryKey: kunciPerKelas(userId, tanggal), queryFn: ({ signal }) => ambilPerKelas(axiosInstance, tanggal, signal), enabled: aktif, ...OPSI_KUERI,
  });
  // Hanya untuk subjudul (semester dan pekan efektif); kuncinya sama dengan Ringkasan, jadi cache dipakai bersama.
  const ringkasan = useQuery({
    queryKey: kunciRingkasan(userId), queryFn: ({ signal }) => ambilRingkasan(axiosInstance, signal), enabled: aktif, ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(tren.error, perKelas.error, ringkasan.error);

  /** Server menolak tanggal sesudah hari ini dan di luar rentangnya, jadi tidak pernah dipilih. null = hari ini. */
  const ubahTanggal = (baru) => {
    if (baru === null) setTanggal(hariIni);
    else if (baru >= BATAS_TANGGAL.min && baru <= hariIni) setTanggal(baru);
  };

  const subjudul = [labelSemester(ringkasan.data?.data?.semester), labelPekanEfektif(ringkasan.data?.data?.pekan_efektif)].filter(Boolean);
  const pola = tren.data ? susunTren(tren.data.data) : null;
  const kelas = perKelas.data ? susunPerKelas(perKelas.data) : null;
  const rinci = kelas ? susunKelas(kelas.baris).semua : [];
  const pilihanTingkat = [...new Set(rinci.map((k) => k.tingkat).filter(Boolean))];
  // Tingkat yang tidak ada pada tanggal ini tidak menyaring apa pun.
  const saring = pilihanTingkat.includes(tingkat) ? tingkat : '';
  const urutan = urutkan(rinci.filter((k) => !saring || k.tingkat === saring), urut);
  const tampil = semuaBaris ? urutan : urutan.slice(0, BARIS_AWAL);

  const unduh = () => {
    const teks = csvPerKelas({ tanggal, baris: rinci });
    // Tanda urutan byte di depan supaya spreadsheet membaca UTF-8.
    picuUnduhBlob(new Blob([String.fromCharCode(0xFEFF), teks], { type: 'text/csv;charset=utf-8' }), `kehadiran-murid-${tanggal}.csv`);
  };

  return (
    <HalamanKepsek judul="Kehadiran Murid" keterangan="Tren kehadiran dan alpa per kelas">
      <KonteksPortalSesi.Provider value={PORTAL_SESI_KEPSEK}>
        <div className="ct kx">
          <div className="kepala">
            <div>
              <h1 className="ju">Kehadiran Murid</h1>
              <div className="kx-sub">
                {subjudul.length === 0 && <span>{judulTanggal(tanggal)}</span>}
                {subjudul.map((teks, i) => <span key={teks} style={{ display: 'contents' }}>{i > 0 && <i className="dot" />}<span>{teks}</span></span>)}
              </div>
            </div>
            <div className="kx-acts">
              <div className="kh-kotak"><NavigasiTanggal tanggal={tanggal} hariIni={hariIni} onUbah={ubahTanggal} /></div>
              <button type="button" className="btn" disabled={rinci.length === 0} onClick={unduh}><Ikon nama="dl" s={18} />Unduh</button>
            </div>
          </div>

          {(semesterBelumDiatur(tren.data?.meta) || semesterBelumDiatur(perKelas.data?.meta)) && (
            <div className="kx-nt" style={{ marginTop: 0 }}><Ikon nama="info" /><span>{PESAN_SEMESTER_BELUM_DIATUR}</span></div>
          )}

          {kelas && !kelas.libur && kelas.baris.length > 0 && <RingkasanMurid jumlah={jumlahHari(kelas.baris)} urut={urut} onUrut={setUrut} />}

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
              judul="Kehadiran per kelas"
              sub={`${judulTanggal(tanggal)}. ${urut === 'persen' ? 'Diurutkan dari persen hadir terendah.' : `Diurutkan dari ${URUT_TEKS[urut]} terbanyak.`}`}
              kelas="kx-12"
              memuat={perKelas.isLoading}
              galat={pesanGalatKueri(perKelas)}
              adaData={Boolean(kelas)}
              onUlang={() => perKelas.refetch()}
              tinggiMuat={240}
              kanan={pilihanTingkat.length > 1 && (
                <div className="kx-seg" role="group" aria-label="Tingkat">
                  {['', ...pilihanTingkat].map((t) => (
                    <button type="button" key={t || 'semua'} aria-pressed={saring === t} onClick={() => setTingkat(t)}>{t ? `Kelas ${t}` : 'Semua'}</button>
                  ))}
                </div>
              )}
            >
              {kelas?.libur && (
                <div className="kx-ok">
                  <span className="ico"><Ikon nama="sun" s={22} w={1.8} /></span>
                  <b>Hari libur</b>
                  <span>{`${formatTanggal(tanggal)} bukan hari sekolah, jadi tidak ada angka kehadiran per kelas.`}</span>
                </div>
              )}
              {kelas && !kelas.libur && kelas.baris.length === 0 && <p className="kx-fo">Belum ada data kelas untuk tanggal ini.</p>}
              {kelas && !kelas.libur && kelas.baris.length > 0 && (
                <>
                  {kelas.tanpaData && <p className="kx-fo" role="status">{PESAN_BELUM_ADA_DATA_TANGGAL}</p>}
                  <div className="kx-tbw kh-w">
                    <table className="kx-tb kh-tb" aria-label={`Kehadiran per kelas, ${formatTanggal(tanggal)}`}>
                      <thead>
                        <tr>
                          <th>Kelas</th>
                          {KOLOM.map(([k, label]) => <th key={k} className={`sc${urut === k ? ' on' : ''}`}>{label}</th>)}
                          <th className={`pc${urut === 'persen' ? ' on' : ''}`}>% hadir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tampil.map((b) => (
                          <tr key={b.kunci}>
                            <td className="nm">{b.kelas}</td>
                            {KOLOM.map(([k]) => <td key={k} className={`sc${urut === k ? ' on' : ''}`}>{b[k] ?? '-'}</td>)}
                            <td className={`pc${urut === 'persen' ? ' on' : ''}`}>
                              <span className="pb"><i className={zonaBatang(b.zona)} style={{ width: `${b.persen ?? 0}%` }} /></span>
                              <b className={zonaBatang(b.zona)}>{b.libur ? 'Libur' : persenTeks(b.persen)}</b>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="kh-ft">
                    <span className="kx-fo" style={{ margin: 0 }}>{`Menampilkan ${tampil.length} dari ${urutan.length} kelas. Hadir sudah termasuk terlambat.`}</span>
                    {urutan.length > BARIS_AWAL && (
                      <button type="button" className="kx-lk" onClick={() => setSemuaBaris((v) => !v)}>{semuaBaris ? 'Ringkas' : `Tampilkan semua ${urutan.length} kelas`}</button>
                    )}
                  </div>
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
