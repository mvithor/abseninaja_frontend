// Halaman Izin & Sakit: kalender, daftar pengajuan, panel tanggal, dan ringkasan satu anak. Rute `izin/ajukan` dan
// `izin/:siswaId/:izinId` menampilkan halaman yang sama dengan dialog di atasnya. Permintaan per anak hanya untuk anak
// terpilih: daftar pengajuan dan kehadiran (bulan berjalan dan bulan yang dibuka).
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { Skeleton, Snackbar, useMediaQuery } from '@mui/material';
import { IconAlertCircle, IconAlertTriangle, IconClock, IconFileText, IconInfoCircle, IconMedicalCross, IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { bulanIni, labelSemester, tanggalHariIni } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useRekapIzin, useRiwayatKehadiran } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, PilihAnak } from 'src/apps/wali/pantau/komponen';
import { agregatMemuat } from 'src/apps/wali/dasbor/dataBeranda';
import { useRingkasanAnak } from 'src/apps/wali/dasbor/useAgregat';
import { bacaIzinLokal, hapusIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import useAnakPantau from 'src/apps/wali/pantau/useAnakPantau';
import { URL_WALI } from 'src/apps/wali/navWali';
import AnakTunggal from 'src/apps/wali/pantau/AnakTunggal';
import { gabungIzin } from './dataIzin';
import {
  batasBulan, belumBerketerangan, geserBulanIso, izinPadaTanggal, ringkasRekap, tanggalPanjang, tanggalSah, tanggalTanpaKeterangan,
  tanggalUntukBulan,
} from './dataKalender';
import FormIzin from './FormIzin';
import KalenderIzin from './KalenderIzin';
import { DaftarIzin, KartuPengajuan, KosongIzin, Riwayat, Terkirim } from './RiwayatPengajuan';
import { DialogIzin, DialogRincian } from './RincianIzin';
import { useDaftarIzin } from './useIzinServer';
import './izin.css';

const SEMPIT = '(max-width:1100px)';
const JUDUL = {
  riwayat: ['Izin & Sakit · Orang Tua / Wali', 'Perizinan anak'],
  ajukan: ['Ajukan Izin · Orang Tua / Wali', 'Ajukan izin atau sakit untuk anak'],
  rincian: ['Rincian Izin · Orang Tua / Wali', 'Rincian pengajuan izin atau sakit'],
};

const urlAjukan = (siswaId) => `${URL_WALI}/izin/ajukan${siswaId ? `?anak=${encodeURIComponent(siswaId)}` : ''}`;

// Hanya riwayat yang menggemakan anak terpilih; anak lain atau bulan lain (data pengganti selagi memuat) tidak dipakai.
const milik = (q, siswaId) => (q.isPlaceholderData || q.isError || q.data?.siswa?.id !== siswaId ? null : q.data);

export const Ringkasan = ({ rekap, menunggu, nama }) => {
  const r = ringkasRekap(rekap);
  const butir = [
    ['sakit', IconMedicalCross, 'Sakit disetujui', r.sakit, 'pengajuan semester ini'],
    ['izin', IconFileText, 'Izin disetujui', r.izin, r.rinci || 'pengajuan semester ini'],
    [menunggu ? 'tunggu' : '', IconClock, 'Menunggu sekolah', menunggu ?? '–', 'pengajuan'],
  ];
  return (
    <div className="kt izsum">
      {nama && <h3>{nama}</h3>}
      {butir.map(([kelas, ikon, label, nilai, ket]) => {
        const Ikon = ikon;
        return (
          <div key={label} className={`izst ${kelas}`}>
            <span className="bx" aria-hidden="true"><Ikon size={22} stroke={1.8} /></span>
            <div>
              <span className="lb">{label}</span>
              <b>{nilai}</b>
              <small>{ket}</small>
            </div>
          </div>
        );
      })}
    </div>
  );
};
Ringkasan.propTypes = { rekap: PropTypes.object.isRequired, menunggu: PropTypes.number, nama: PropTypes.string };

const Pesan = ({ judul, children }) => (
  <div className="izalert info" role="status">
    <IconInfoCircle size={18} stroke={1.8} aria-hidden="true" />
    <span>
      <b>{judul}</b>
      {children}
    </span>
  </div>
);
Pesan.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

const HalamanIzin = ({ mode = 'riwayat' }) => {
  const { status, pesan, timeZone, userId } = useSesiMobile();
  const zonaSekolah = useSelector((state) => state.user?.timezone_sekolah);
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const [sp] = useSearchParams();
  const qc = useQueryClient();
  // noSsr: nilai sudah benar pada render pertama, sehingga layar sempit tidak sempat memasang formulir panel.
  const sempit = useMediaQuery(SEMPIT, { noSsr: true });
  // Formulir panel yang sudah pernah tampil tetap terpasang (tersembunyi) saat layar menyempit, supaya isian tidak hilang
  // ketika jendela diubah ukurannya atau tablet diputar.
  const [pernahLebar, setPernahLebar] = useState(!sempit);
  if (!sempit && !pernahLebar) setPernahLebar(true);
  const { q: qAnak, daftar: daftarAnak, anak: anakUrl, pilih } = useAnakPantau();
  const anak = (mode === 'rincian' && daftarAnak.find((a) => a.id === params.siswaId)) || anakUrl;

  const gabungan = useRingkasanAnak({ ambil: daftarAnak.length > 1 });

  // "Hari ini" dan bulan berjalan mengikuti zona sekolah anak terpilih.
  const zona = anak?.zona || timeZone;
  const hariIni = tanggalHariIni(zona);
  // Tanggal yang diminta: dari halaman ini lewat state, atau dari alamat (tautan "Beri keterangan" di Kehadiran).
  const tanggalMinta = location.state?.tanggal || tanggalSah(sp.get('tanggal'));
  // Selama belum dipilih, tanggalnya hari ini anak itu (zonanya baru diketahui sesudah daftar anak dimuat).
  const [tanggalDipilih, setTanggal] = useState(() => tanggalMinta || null);
  const tanggal = tanggalDipilih || hariIni;
  const [toast, setToast] = useState(location.state?.pesan || '');
  const [idBaru, setIdBaru] = useState(location.state?.baru);
  const [ronde, setRonde] = useState(0);
  const [anakDariForm, setAnakDariForm] = useState(null);
  const [, setVersiLokal] = useState(0);

  const qRekap = useRekapIzin();
  const bolehAjukan = qRekap.isSuccess;
  const rekapList = qRekap.data?.data || [];
  const rekapAnak = rekapList.find((a) => a.id === anak?.id);
  // Rekap hanya memuat anak dengan akun ini sebagai wali utama.
  const bukanUtama = Boolean(anak && rekapList.length && !rekapAnak);

  const qIzin = useDaftarIzin(bolehAjukan ? anak?.id : undefined);
  const statusIzin = qIzin.isError ? qIzin.error?.response?.status : null;
  const rutaBelumAda = statusIzin === 404;
  const tanpaAnak = !anak && !qAnak.isPending;
  const adaData = Boolean(anak && qIzin.data) && statusIzin !== 403 && !rutaBelumAda;
  const daftar = adaData ? gabungIzin(qIzin.data, bacaIzinLokal(userId), anak.id) : null;
  const gagal = !adaData && qIzin.isError && !rutaBelumAda;
  const memuat = !adaData && !gagal && !rutaBelumAda && !tanpaAnak;

  const bulan = tanggal.slice(0, 7);
  const idHadir = bolehAjukan && !bukanUtama && !rutaBelumAda ? anak?.id : undefined;
  const qHadirKini = useRiwayatKehadiran(idHadir, bulanIni(zona));
  const qHadir = useRiwayatKehadiran(idHadir, { year: Number(bulan.slice(0, 4)), month: Number(bulan.slice(5, 7)) });
  const belum = daftar && idHadir ? belumBerketerangan(tanggalTanpaKeterangan(milik(qHadirKini, idHadir)?.data), daftar, hariIni) : [];
  const tk = idHadir ? tanggalTanpaKeterangan(milik(qHadir, idHadir)?.data) : [];
  // Rentang semester anak terpilih ikut pada riwayat yang memang diminta; tidak ada permintaan tambahan.
  const batas = batasBulan(milik(qHadirKini, idHadir)?.semester, daftar || [], hariIni);

  useEffect(() => {
    if (location.state?.pesan) navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
  }, [location, navigate]);

  const sembunyikan = (id) => {
    hapusIzinLokal(userId, id);
    setVersiLokal((n) => n + 1);
  };
  const gantiAnak = (id) => {
    setAnakDariForm(null);
    setRonde((n) => n + 1);
    // Tanggal pilihan milik anak sebelumnya bisa di luar semester anak ini.
    setTanggal(null);
    pilih(id);
  };
  const gantiAnakDiForm = (id) => {
    setAnakDariForm(id);
    pilih(id);
  };
  const terkirimDiPanel = (hasil) => {
    setToast(hasil.pesan);
    setIdBaru(hasil.id);
    setTanggal(hasil.tanggal);
    setRonde((n) => n + 1);
    setAnakDariForm(null);
    qc.invalidateQueries({ queryKey: ['wali-izin', userId] });
    if (hasil.siswaId !== anak?.id) pilih(hasil.siswaId);
  };
  const terkirimDiDialog = (hasil) =>
    navigate(`${URL_WALI}/izin?anak=${encodeURIComponent(hasil.siswaId)}`, { replace: true, state: { pesan: hasil.pesan, tanggal: hasil.tanggal, baru: hasil.id } });
  const tutup = (siswaId, dipilih) =>
    navigate(`${URL_WALI}/izin${siswaId ? `?anak=${encodeURIComponent(siswaId)}` : ''}`, { replace: true, state: dipilih ? { tanggal: dipilih } : null });

  const propsForm = {
    timeZone: zona,
    userId,
    jumlahAnak: daftarAnak.length,
    pengajuan: daftar ? { siswaId: anak.id, daftar } : undefined,
  };

  const cadangan = <><Terkirim /><Riwayat /></>;

  const ringkasan = (
    <KeadaanPantau query={qRekap} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada data perizinan." bingkai judul="Rekap semester ini" tinggi={180}>
      {(d) => {
        const terpilih = anak ? d.data.filter((a) => a.id === anak.id) : d.data;
        return terpilih.map((a) => (
          <Ringkasan key={a.id} rekap={a} nama={anak ? undefined : a.nama} menunggu={daftar ? daftar.filter((z) => z.status === 'Menunggu').length : undefined} />
        ));
      }}
    </KeadaanPantau>
  );

  const panel = () => {
    const z = daftar ? izinPadaTanggal(daftar, tanggal) : null;
    let ket = 'Belum ada pengajuan di tanggal ini';
    if (z) ket = 'Ada pengajuan di tanggal ini';
    else if (tk.includes(tanggal)) ket = 'Tercatat tidak masuk tanpa keterangan';
    let isi;
    if (memuat && anakDariForm !== anak?.id) {
      isi = <Skeleton variant="rounded" height={240} aria-label="Memuat pengajuan" />;
    } else if (z) {
      isi = (
        <>
          <DaftarIzin daftar={[z]} siswaId={anak.id} timeZone={zona} idBaru={idBaru} onSembunyikan={sembunyikan} />
          {z.status === 'Ditolak' && !bukanUtama && (
            <Link className="btn-s izfull" to={urlAjukan(anak.id)} state={{ tanggal }}>Ajukan lagi</Link>
          )}
        </>
      );
    } else if (bukanUtama) {
      isi = <KosongIzin judul="Belum bisa mengajukan">Lihat penjelasan di atas halaman.</KosongIzin>;
    } else {
      isi = (
        <>
          {sempit && (
            <Link className="btn-p izfull" to={urlAjukan(anak.id)} state={{ tanggal }}>
              <IconPlus size={18} stroke={1.8} aria-hidden="true" />Ajukan untuk tanggal ini
            </Link>
          )}
          {pernahLebar && (
            <div hidden={sempit}>
              <FormIzin key={`${tanggal}:${ronde}`} {...propsForm} siswaAwal={anak.id} tanggalAwal={tanggal} onGantiAnak={gantiAnakDiForm} onTerkirim={terkirimDiPanel} />
            </div>
          )}
        </>
      );
    }
    return (
      <section className="kt izpn" aria-labelledby="h-izp">
        <div className="kt-h">
          <div>
            <h2 id="h-izp">{tanggalPanjang(tanggal)}</h2>
            <div className="ket">{ket}</div>
          </div>
        </div>
        {isi}
      </section>
    );
  };

  let isiPengajuan = null;
  if (bolehAjukan && (tanpaAnak || rutaBelumAda)) {
    isiPengajuan = <>{cadangan}{ringkasan}</>;
  } else if (bolehAjukan) {
    isiPengajuan = (
      <div className="izb">
        <div className="izbl">
          {daftar && (
            <>
              <KalenderIzin
                bulan={bulan}
                batas={batas}
                daftar={daftar}
                tk={tk}
                hariIni={hariIni}
                terpilih={tanggal}
                onPilih={setTanggal}
                onBulan={(n) => setTanggal(tanggalUntukBulan(geserBulanIso(bulan, n), hariIni))}
              />
              {/* Kunci memuat akun dan anak: keadaan daftar tidak terbawa ke pilihan lain. */}
              <KartuPengajuan key={`${userId ?? ''}-${anak.id}`} daftar={daftar} bulan={bulan} siswaId={anak.id} timeZone={zona} idBaru={idBaru} onSembunyikan={sembunyikan} />
            </>
          )}
          {gagal && (
            <>
              <div className="izalert" role="alert">
                <IconAlertCircle size={18} stroke={1.8} aria-hidden="true" />
                <span>Status pengajuan dari sekolah gagal dimuat.</span>
                <button type="button" className="btn" onClick={() => qIzin.refetch()}>Coba lagi</button>
              </div>
              {cadangan}
            </>
          )}
          {memuat && (
            <KartuWali judul="Riwayat pengajuan">
              <Skeleton variant="rounded" height={240} aria-label="Memuat riwayat pengajuan" />
            </KartuWali>
          )}
        </div>
        <div className="izbr">
          {!gagal && anak && panel()}
          {ringkasan}
        </div>
      </div>
    );
  } else {
    // Rekap belum atau tidak berhasil: hanya keadaannya yang tampil.
    isiPengajuan = ringkasan;
  }

  const kelas = rekapAnak?.kelas?.nama;
  const semester = rekapAnak?.semester ? labelSemester(rekapAnak.semester) : '';
  const sub = [kelas, semester].filter(Boolean).join(' · ') || 'Ajukan izin atau sakit untuk anak, lalu pantau rekapnya.';
  // "n menunggu" per anak hanya bila ringkasan server memuat semua anak; selain itu nama kelas seperti semula. Anak
  // terpilih memakai daftar yang sedang tampil, supaya angkanya sama dengan ringkasan di bawahnya.
  const adaJumlah = agregatMemuat(gabungan, daftarAnak.map((a) => a.id), 'izin');
  const ketAnak = (a) => {
    if (!adaJumlah) return rekapList.find((r) => r.id === a.id)?.kelas?.nama;
    const n = a.id === anak?.id && daftar ? daftar.filter((z) => z.status === 'Menunggu').length : gabungan[a.id].izin;
    return `${n} menunggu`;
  };
  const pemilih = daftarAnak.length > 1
    ? <PilihAnak daftar={daftarAnak.map((a) => ({ ...a, sub: ketAnak(a) }))} terpilih={anak?.id} onPilih={gantiAnak} />
    : anak && <AnakTunggal id={anak.id} nama={anak.nama} kelas={kelas} />;

  const [judulDokumen, deskripsi] = JUDUL[mode];
  return (
    <PageContainer title={judulDokumen} description={deskripsi}>
      <div className="iz hal" style={VARIABEL}>
        <JudulHalaman
          judul="Izin & Sakit"
          sub={sub}
          aksi={status === 'aktif' && bolehAjukan ? (
            <Link className="btn pri lebar" to={urlAjukan(daftarAnak.length > 1 ? anak?.id : null)}>
              <IconPlus size={16} stroke={1.8} aria-hidden="true" />Ajukan izin / sakit
            </Link>
          ) : null}
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <>
            {pemilih}
            {bolehAjukan && bukanUtama && (
              <Pesan judul="Hanya wali utama yang bisa mengajukan">{`Akun ini bukan wali utama ${anak.nama}. Hubungi admin sekolah bila ini keliru.`}</Pesan>
            )}
            {rekapAnak && rekapAnak.semester === null && (
              <Pesan judul="Pengajuan belum dibuka">Sekolah belum mengaktifkan semester berjalan.</Pesan>
            )}
            {belum.length > 0 && (
              <div className="note" role="status">
                <span className="ico" aria-hidden="true"><IconAlertTriangle size={22} stroke={1.8} /></span>
                <div className="tx">
                  <b>{belum.length === 1 ? `${tanggalPanjang(belum[0])} belum ada keterangan` : `${belum.length} hari belum ada keterangan`}</b>
                  <span>{`${anak.nama} tercatat tidak masuk. Kirim izin atau sakit agar catatannya benar.`}</span>
                </div>
                <Link className="btn-s" to={urlAjukan(anak.id)} state={{ tanggal: belum[belum.length - 1], keterangan: true }}>Beri keterangan</Link>
              </div>
            )}
            {isiPengajuan}
          </>
        )}
      </div>

      {mode === 'ajukan' && status === 'aktif' && (
        <DialogIzin
          ikon={location.state?.keterangan ? IconAlertCircle : IconFileText}
          judul={location.state?.keterangan ? 'Beri keterangan' : 'Ajukan izin atau sakit'}
          ket={`${location.state?.keterangan && tanggalMinta ? `Untuk ${tanggalPanjang(tanggalMinta)}. ` : ''}Dikirim ke admin sekolah dan berstatus menunggu sampai disetujui.`}
          onTutup={() => tutup(sp.get('anak'), tanggalMinta)}
        >
          <FormIzin
            dialog
            {...propsForm}
            siswaAwal={sp.get('anak') || undefined}
            tanggalAwal={tanggalMinta || undefined}
            onTerkirim={terkirimDiDialog}
            onBatal={() => tutup(sp.get('anak'), tanggalMinta)}
          />
        </DialogIzin>
      )}
      {mode === 'rincian' && (
        <DialogRincian
          siswaId={params.siswaId}
          izinId={params.izinId}
          timeZone={daftarAnak.find((a) => a.id === params.siswaId)?.zona || zonaSekolah}
          anak={daftarAnak.find((a) => a.id === params.siswaId)?.nama}
          bolehAjukan={bolehAjukan}
          onTutup={(dipilih) => tutup(params.siswaId, dipilih)}
        />
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={4500} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} message={toast} sx={{ bottom: { xs: 96, lg: 24 } }} slotProps={{ content: { sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }} />
    </PageContainer>
  );
};
HalamanIzin.propTypes = { mode: PropTypes.oneOf(['riwayat', 'ajukan', 'rincian']) };

export default HalamanIzin;
