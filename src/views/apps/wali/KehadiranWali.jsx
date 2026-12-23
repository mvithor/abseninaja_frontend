// Kehadiran orang tua, mengikuti rancangan: rekap dan perlu perhatian, kalender, rincian hari, dan ringkasan per mata
// pelajaran.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useSearchParams } from 'react-router-dom';
import { IconCalendar, IconCalendarOff, IconInfoCircle, IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { bulanIni, formatTanggal, tanggalHariIni } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import {
  useJadwalBeranda, useRekapKehadiran, useRiwayatKehadiran,
} from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { URL_WALI } from 'src/apps/wali/navWali';
import { KartuSesiPantau, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import {
  bulanDari, isoDari, kueriKeterangan, NAMA_STATUS, perhatian, petaRiwayat, teksSemester, urutanBulan,
} from 'src/apps/wali/kehadiran/dataKehadiran';
import { useDaftarAnak, useHistoryAnak } from 'src/apps/wali/kehadiran/usePerAnak';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { KartuPerhatian, KartuRekap } from 'src/apps/wali/kehadiran/Ringkasan';
import { KartuKalender } from 'src/apps/wali/kehadiran/Kalender';
import KartuRincian from 'src/apps/wali/kehadiran/RincianHari';
import KartuMapel from 'src/apps/wali/kehadiran/KartuMapel';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/kehadiran/kehadiran.css';

const TANPA_ANAK = 'Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.';

const BUKAN_ANAK_INI = Object.freeze({ response: { status: 200, data: { msg: 'Data kehadiran anak ini belum bisa ditampilkan.' } } });

/**
 * Jawaban anak lain tidak pernah ditampilkan: data pengganti berarti masih dimuat, sedangkan jawaban akhir yang tidak
 * menyebut anak ini (mis. server lama yang meminta memilih anak) adalah galat dengan tombol coba lagi, bukan muat terus.
 */
const milik = (q, anakId) => {
  if (!q.data || q.data.siswa?.id === anakId) return q;
  if (q.isPlaceholderData) return { ...q, data: undefined, isPending: true, isError: false };
  return { ...q, data: undefined, isPending: false, isError: true, error: BUKAN_ANAK_INI };
};

const tglPendek = (iso) => formatTanggal(iso, { hari: true });

/** Semester yang direkap, di kanan bilah anak. */
const Semester = ({ semester }) => {
  const mulai = isoDari(semester?.tanggal_mulai);
  const selesai = isoDari(semester?.tanggal_selesai);
  const judul = teksSemester(semester);
  if (!judul) return null;
  return (
    <div className="sem">
      <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
      <span>{judul}</span>
      {mulai && selesai && <small>{`${formatTanggal(mulai)} sampai ${formatTanggal(selesai)}`}</small>}
    </div>
  );
};
Semester.propTypes = { semester: PropTypes.object };

/** Isi halaman untuk satu anak; dipasang dengan `key` id anak agar tanggal dan bulan pilihan tidak terbawa. */
const IsiAnak = ({ daftar, anak, pilih, hariIni, kini }) => {
  const rekap = milik(useRekapKehadiran(anak.id), anak.id);
  // Tanpa bulan: server mengirim seluruh semester, jadi ganti bulan tidak meminta ulang.
  const riwayat = milik(useRiwayatKehadiran(anak.id, {}), anak.id);
  const jadwal = useJadwalBeranda();
  const [pilihan, setPilihan] = useState({ tanggal: hariIni, bulan: kini });
  const { tanggal, bulan } = pilihan;

  const semester = rekap.data?.semester ?? riwayat.data?.semester;
  const peta = petaRiwayat(riwayat.data?.data);
  // Status hari ini lebih baru daripada riwayat semester, dan memuat jam pulang.
  if (anak.kode && anak.tanggal === hariIni) {
    const lama = peta.get(hariIni);
    peta.set(hariIni, { jam: anak.masuk, catatan: null, ...lama, kode: anak.kode, label: (anak.kode === 'lain' && anak.status) || NAMA_STATUS[anak.kode] });
  }
  const awal = isoDari(semester?.tanggal_mulai) || [...peta.keys()].sort()[0] || `${hariIni.slice(0, 8)}01`;

  const bulanRincian = bulanDari(tanggal);
  const historyHari = useHistoryAnak(anak.id, bulanRincian);
  const historyBulan = useHistoryAnak(anak.id, bulan);

  const pilihTanggal = (iso) => setPilihan({ tanggal: iso, bulan: bulanDari(iso) });
  const pilihBulan = (baru) => setPilihan((p) => ({ ...p, bulan: baru }));

  const belumMasuk = anak.kode === 'tk' && anak.tanggal === hariIni;
  const tanpaKelas = anak.tanpaKelas && riwayat.data && !riwayat.data.data?.length;
  const butir = perhatian(new Map([...peta].filter(([iso]) => iso >= awal)), tglPendek, hariIni);

  return (
    <>
      <BilahAnak daftar={daftar} anak={anak} pilih={pilih}>
        <Semester semester={semester} />
      </BilahAnak>
      {tanpaKelas ? (
        <section className="kt">
          <div className="kosong">
            <span className="ki"><IconInfoCircle size={22} stroke={1.8} aria-hidden="true" /></span>
            <b>{`${anak.panggil} belum dimasukkan ke kelas`}</b>
            <span>Kehadiran tampil setelah sekolah memasukkan data kelas.</span>
          </div>
        </section>
      ) : (
        <>
          {belumMasuk && (
            <div className="warn">
              <span className="ico" aria-hidden="true"><IconCalendarOff size={24} stroke={1.8} /></span>
              <div className="tx">
                <b>{`${anak.panggil} belum masuk hari ini`}</b>
                <span>Belum ada keterangan untuk hari ini.</span>
              </div>
              <Link className="btn" to={`${URL_WALI}/izin/ajukan${kueriKeterangan(anak.id, hariIni)}`} state={{ keterangan: true }}>Beri keterangan</Link>
            </div>
          )}
          <div className="khg">
            <div className="khl">
              <KartuRekap query={rekap} />
              <KartuPerhatian butir={butir} panggil={anak.panggil} onLihat={pilihTanggal} />
            </div>
            <div className="khl">
              <KartuKalender
                query={riwayat}
                bulan={bulan}
                peta={peta}
                hariIni={hariIni}
                pilih={tanggal}
                awal={urutanBulan(bulanDari(awal)) > urutanBulan(kini) ? kini : bulanDari(awal)}
                onBulan={pilihBulan}
                onPilih={pilihTanggal}
              />
              <KartuRincian
                anak={anak}
                pilih={tanggal}
                hariIni={hariIni}
                awal={awal}
                catatan={peta.get(tanggal) || null}
                history={historyHari}
                jadwal={jadwal}
                onPilih={pilihTanggal}
              />
            </div>
          </div>
          <KartuMapel query={historyBulan} bulan={bulan} anak={anak} />
        </>
      )}
    </>
  );
};
IsiAnak.propTypes = {
  daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired,
  hariIni: PropTypes.string.isRequired, kini: PropTypes.object.isRequired,
};

const Halaman = ({ timeZone }) => {
  const { q, daftar, anak, pilih } = useDaftarAnak();
  return (
    <KeadaanPantau query={q} kosong={() => !anak} pesanKosong={TANPA_ANAK} tinggi={420}>
      {() => <IsiAnak key={anak.id} daftar={daftar} anak={anak} pilih={pilih} hariIni={tanggalHariIni(anak.zona || timeZone)} kini={bulanIni(anak.zona || timeZone)} />}
    </KeadaanPantau>
  );
};
Halaman.propTypes = { timeZone: PropTypes.string };

const KehadiranWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  // Anak yang sedang dilihat ikut ke formulir izin.
  const [sp] = useSearchParams();
  const dipilih = sp.get('anak');
  return (
    <PageContainer title="Kehadiran · Orang Tua / Wali" description="Rekap dan riwayat kehadiran anak">
      <div className="bw hal" style={VARIABEL}>
        <div className="kepala">
          <div>
            <h1 className="ju">Kehadiran</h1>
            <div className="sub">Rekap semester dan riwayat kehadiran harian anak</div>
          </div>
          <div className="acts">
            <Link className="btn pri" to={`${URL_WALI}/izin/ajukan${dipilih ? `?anak=${encodeURIComponent(dipilih)}` : ''}`}>
              <IconPlus size={18} stroke={1.8} aria-hidden="true" />
              Ajukan izin
            </Link>
          </div>
        </div>
        {status !== 'aktif' ? <KartuSesiPantau sesi={status} pesan={pesan} /> : <Halaman timeZone={timeZone} />}
      </div>
    </PageContainer>
  );
};

export default KehadiranWali;
