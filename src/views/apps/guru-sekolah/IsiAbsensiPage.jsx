// Halaman "Isi absensi" guru: absensi murid dan jurnal satu sesi dari jadwal hari ini (operasional.MD backend bagian
// 71). Web hanya untuk isian pertama; yang sudah tersimpan hanya dilihat, koreksi lewat aplikasi ponsel. Alamat hanya
// memuat id sesi. Server yang belum punya rute isian tetap menampilkan keterangan lama.
import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/isi-absensi/isiAbsensi.css';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import PanelAbsensi from 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi';
import PanelJurnal from 'src/apps/guru-sekolah/isi-absensi/PanelJurnal';
import useAbsensiSesi, { PESAN_PONSEL } from 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi';
import useJurnalSesi from 'src/apps/guru-sekolah/isi-absensi/useJurnalSesi';
import useTahanPergi from 'src/apps/guru-sekolah/isi-absensi/useTahanPergi';
import { buatApiIsi } from 'src/apps/guru-sekolah/isi-absensi/apiIsi';
import { tidakHadirJam } from 'src/apps/guru-sekolah/isi-absensi/aturanAbsensi';
import { alasanBacaSaja, jamBlok, jurnalBlok } from 'src/apps/guru-sekolah/isi-absensi/aturanJam';
import { uraiGalat } from 'src/apps/guru-sekolah/isi-absensi/galatIsi';
import { ambilJadwalHariIni, bolehIsiBlok, kunciJadwalHariIni, ulangiJadwal } from 'src/apps/guru-sekolah/dasbor/jadwalDasbor';
import { titikJam } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { AKAR_GURU } from 'src/theme/admin/rute';

const Kepala = ({ sub = [], onKembali }) => (
  <div className="kepala">
    <div>
      <h1 className="ju">Isi absensi</h1>
      {sub.length > 0 && <div className="kx-sub">{sub.map((t) => <span key={t}>{t}</span>)}</div>}
    </div>
    <button type="button" className="btn-s" onClick={onKembali}>Kembali</button>
  </div>
);
Kepala.propTypes = { sub: PropTypes.arrayOf(PropTypes.string), onKembali: PropTypes.func.isRequired };

const Bingkai = ({ children }) => (
  <HalamanKepsek judul="Isi absensi" keterangan="Absensi murid dan jurnal mengajar satu sesi">
    <div className="ct kx ia">{children}</div>
  </HalamanKepsek>
);
Bingkai.propTypes = { children: PropTypes.node.isRequired };

const KeteranganPonsel = () => (
  <div className="gp-note mute" role="status"><p>Pengisian absensi dilakukan lewat aplikasi ponsel.</p></div>
);

const Kosong = ({ judul, pesan }) => <section className="kt gr-card"><div className="kx-ok"><b>{judul}</b><span>{pesan}</span></div></section>;
Kosong.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string.isRequired };

const PESAN_GANTI_HARI = 'Tanggal sudah berganti sejak sesi ini dibuka. Isian di layar tidak dikirim; salin bila perlu, lalu buka sesi dari jadwal hari ini.';
const PESAN_TANPA_AKSES = 'Akun ini tidak lagi memiliki akses ke jadwal ini. Isian yang belum dikirim dibuang.';
const PESAN_SESI_HILANG = 'Sesi ini tidak lagi ada di jadwal hari ini. Isian di layar tidak dikirim.';

const alasanTanpaIsian = (blok) => {
  if (blok.izin_guru) return 'Guru tercatat izin atau sakit pada sesi ini.';
  if (blok.keadaan === 'akan_datang') return 'Sesi ini belum dimulai.';
  return 'Batas pengisian sesi ini sudah lewat.';
};

const TanpaAkses = () => <Kosong judul="Akses tidak tersedia" pesan={PESAN_TANPA_AKSES} />;

export const LayarSesi = ({ blok, tanggal, userId, onMuatJadwal, onDicabut, kunci = '', alasanKunci }) => {
  const api = useMemo(() => buatApiIsi(axiosInstance), []);
  const jam = jamBlok(blok);
  // Jam yang diperlihatkan saat sesi dibuka: hanya ini yang boleh tertulis.
  const [jamIds] = useState(() => blok.jadwal_ids);
  const [baru, setBaru] = useState([]); // jurnal yang dibuat di layar ini
  const [pilihanId, setPilihanId] = useState(null);
  const [kabar, setKabar] = useState('');
  const [tab, setTab] = useState(() => {
    const absensiAda = jam ? jam.every((j) => j.absensi) : blok.absensi_sudah_diisi;
    return absensiAda && !blok.jurnal_sudah_diisi && !jurnalBlok(blok).length && bolehIsiBlok(blok) ? 'jurnal' : 'absensi';
  });
  const alasan = alasanKunci ?? (() => kunci);
  const bacaSaja = alasanBacaSaja(blok);
  const tersimpan = jurnalBlok(blok, baru);

  const absensi = useAbsensiSesi({
    api, userId, blok, tanggal, jamIds, alasanKunci: alasan,
    onTersimpan: (semua) => {
      if (semua && !blok.jurnal_sudah_diisi && !tersimpan.length) {
        setTab('jurnal');
        setKabar('Absensi tersimpan. Lanjutkan dengan jurnal mengajar.');
      }
      onMuatJadwal();
    },
  });
  const dipilih = tersimpan.find((t) => t.id === pilihanId) ?? tersimpan[0] ?? null;
  const jurnalId = dipilih?.id ?? null;
  const adaJurnal = Boolean(jurnalId || blok.jurnal_sudah_diisi);
  // Jurnal baru hanya bila blok belum berjurnal, absensi semua jamnya ada, dan server mengizinkan tiap jam.
  const bolehBaru = !adaJurnal && absensi.lengkap && bolehIsiBlok(blok) && (!jam || jam.every((j) => j.bisaJurnal));
  const jurnal = useJurnalSesi({
    api, userId, blok, tanggal, jamIds, jurnalId, bolehBaru, alasanKunci: alasan,
    aktif: tab === 'jurnal',
    onTersimpan: (baris) => {
      setBaru(baris);
      setKabar('');
      onMuatJadwal();
    },
    onBerubah: onMuatJadwal,
  });
  const jurnalTerbuka = Boolean(jurnalId) || bolehBaru || jurnal.sudahAda || jurnal.adaDraf;
  const jurnalMenunggu = absensi.mode === 'lihat' && !absensi.siap && !absensi.data.error && !absensi.status.error;
  const jurnalTertutup = !jurnalTerbuka && !adaJurnal && !jurnalMenunggu;
  // Kartu dapat menawarkan jurnal yang ternyata belum bisa diisi: layar kembali ke Absensi beserta alasannya.
  const tabTampil = tab === 'jurnal' && jurnalTertutup ? 'absensi' : tab;
  const alasanTanpaJurnal = () => {
    if (absensi.mode === 'isi') return 'Jurnal diisi sesudah absensi disimpan.';
    if (absensi.mode === 'lihat' && !absensi.siap) return 'Daftar absensi belum bisa dimuat.';
    if (absensi.mode === 'lihat' && !absensi.lengkap) return `Absensi semua jam belum tersimpan, jadi jurnal tidak dapat diisi dari web. ${PESAN_PONSEL}`;
    if (!bolehIsiBlok(blok)) return alasanTanpaIsian(blok);
    return 'Tidak semua jam pada blok ini dapat diisi jurnal dari web. Isi lewat aplikasi ponsel.';
  };
  const tahan = useTahanPergi(absensi.kotor || jurnal.kotor);

  // 403 pada salah satu bacaan atau kiriman: data murid yang sudah dimuat tidak ditampilkan lagi.
  const dicabut = Boolean(absensi.hasil?.akses || jurnal.hasil?.akses)
    || [absensi.status.error, absensi.data.error, jurnal.pilihan.error, jurnal.detail.error].some((g) => g && uraiGalat(g).jenis === 'akses');
  useEffect(() => { if (dicabut) onDicabut?.(); }, [dicabut, onDicabut]);

  const belumAda = absensi.hasil?.belumAda || jurnal.hasil?.belumAda
    || [absensi.status.error, absensi.data.error, jurnal.pilihan.error].some((g) => g && uraiGalat(g).jenis === 'belum_ada');
  const sub = [
    `${blok.mapel || '-'} · ${blok.kelas || '-'}`,
    `${titikJam(blok.jam_mulai) ?? '-'} sampai ${titikJam(blok.jam_selesai) ?? '-'}`,
    tanggalPanjang(tanggal),
  ];
  // Ringkasan tidak hadir memakai baris jam yang jurnalnya dibuka; jurnal baru untuk semua jam.
  const jamJurnal = dipilih?.jam ?? jurnal.detail.data?.jadwal_pelajaran_id;
  const tidakHadir = absensi.mode === 'lihat' && absensi.siap
    ? tidakHadirJam(absensi.murid, jurnalId && jamJurnal ? [jamJurnal] : jamIds, absensi.peta, absensi.keJam) : null;

  if (dicabut) {
    return (
      <Bingkai>
        <Kepala onKembali={() => tahan.pergi(AKAR_GURU)} />
        <TanpaAkses />
      </Bingkai>
    );
  }

  let isi;
  if (tabTampil === 'absensi') {
    isi = absensi.mode ? <PanelAbsensi a={absensi} /> : <Kosong judul="Absensi tidak dapat diisi" pesan={alasanTanpaIsian(blok)} />;
  } else if (jurnalTerbuka) {
    isi = <PanelJurnal j={jurnal} edit={Boolean(jurnalId)} tidakHadir={tidakHadir} />;
  } else if (adaJurnal) {
    // Jurnal blok ini sudah diisi, tetapi server tidak memberi id yang dapat dibuka.
    isi = <Kosong judul="Jurnal sudah diisi" pesan={PESAN_PONSEL} />;
  } else {
    isi = <div className="gr-sk" aria-busy="true"><span className="sk" style={{ height: 200, borderRadius: 12 }} /></div>;
  }
  const sudahAdaIsian = absensi.mode === 'lihat' || adaJurnal;

  return (
    <Bingkai>
      <Kepala sub={sub} onKembali={() => tahan.pergi(AKAR_GURU)} />
      {kunci && <div className="kx-er" role="alert">{kunci}</div>}
      {!kunci && bacaSaja && <div className="gp-note mute" role="status"><p>{bacaSaja}</p></div>}
      {!kunci && !bacaSaja && sudahAdaIsian && <div className="gp-note mute" role="status"><p>{`Isian yang sudah tersimpan hanya dapat dilihat. ${PESAN_PONSEL}`}</p></div>}
      {belumAda ? <KeteranganPonsel /> : (
        <>
          <div className="ia-atas">
            <div className="seg" role="group" aria-label="Bagian isian">
              <button type="button" aria-pressed={tabTampil === 'absensi'} onClick={() => setTab('absensi')}>Absensi murid</button>
              <button type="button" aria-pressed={tabTampil === 'jurnal'} disabled={jurnalTertutup || jurnalMenunggu} onClick={() => setTab('jurnal')}>Jurnal</button>
            </div>
          </div>
          {jurnalTertutup && absensi.mode && <p className="ia-ket">{alasanTanpaJurnal()}</p>}
          {kabar && tabTampil === 'jurnal' && <div className="gp-note strong" role="status"><p>{kabar}</p></div>}
          {tabTampil === 'jurnal' && tersimpan.length > 1 && (
            <div className="seg ia-jam" role="group" aria-label="Jurnal jam ke">
              {tersimpan.map((t) => (
                <button key={t.id} type="button" aria-pressed={dipilih.id === t.id} onClick={() => setPilihanId(t.id)}>{`Jam ke ${t.ke}`}</button>
              ))}
            </div>
          )}
          {isi}
        </>
      )}
      <DialogLaporan
        buka={tahan.ditahan} onTutup={tahan.tetap} judul="Tinggalkan isian?" keterangan="Isian yang belum dikirim akan hilang."
        kaki={(
          <>
            <button type="button" className="btn-s" onClick={tahan.tinggalkan}>Tinggalkan</button>
            <button type="button" className="btn-p" onClick={tahan.tetap}>Tetap di sini</button>
          </>
        )}
      />
    </Bingkai>
  );
};
LayarSesi.propTypes = {
  blok: PropTypes.object.isRequired, tanggal: PropTypes.string.isRequired, userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onMuatJadwal: PropTypes.func.isRequired, onDicabut: PropTypes.func, kunci: PropTypes.string, alasanKunci: PropTypes.func,
};

const IsiAbsensiPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const sesi = new URLSearchParams(useLocation().search).get('sesi');
  const jadwal = useQuery({
    queryKey: kunciJadwalHariIni(userId, hariIni), queryFn: () => ambilJadwalHariIni(axiosInstance), retry: ulangiJadwal,
    refetchOnMount: 'always',
  });
  const [potret, setPotret] = useState(null);
  const [dicabut, setDicabut] = useState('');
  const kembali = () => navigate(AKAR_GURU);

  const ditemukan = jadwal.data?.data?.find((b) => String(b.id) === sesi) ?? null;
  const adaRute = Array.isArray(ditemukan?.jadwal_ids);
  // Hanya hasil pengambilan yang berhasil yang dipakai; salinan lama sesudah gagal tidak membuka formulir.
  const segar = Boolean(jadwal.isFetchedAfterMount && jadwal.isSuccess);
  const tanggalServer = jadwal.data?.meta?.tanggal ?? null;
  // Sesi terikat pada akun, id jadwal, dan tanggal server saat dibuka. Data hari lain tidak disambungkan ke isiannya.
  const kunciPotret = `${userId}|${sesi}`;
  if (segar && ditemukan && adaRute) {
    if (potret?.kunci !== kunciPotret) {
      setPotret({ kunci: kunciPotret, blok: ditemukan, tanggal: tanggalServer ?? hariIni, hariKlien: hariIni });
    } else if ((tanggalServer ?? hariIni) === potret.tanggal && potret.blok !== ditemukan) {
      setPotret({ ...potret, blok: ditemukan });
    }
  }

  if (potret?.kunci === kunciPotret) {
    // Akses dicabut: data murid yang sudah dimuat dilepas (gcTime 0 membuang kuerinya).
    if (dicabut === kunciPotret || (segar && jadwal.data === null)) {
      return (
        <Bingkai>
          <Kepala onKembali={kembali} />
          <TanpaAkses />
        </Bingkai>
      );
    }
    let kunci = '';
    if (hariIni !== potret.hariKlien || (tanggalServer && tanggalServer !== potret.tanggal)) kunci = PESAN_GANTI_HARI;
    else if (segar && !(ditemukan && adaRute)) kunci = PESAN_SESI_HILANG;
    return (
      <LayarSesi
        key={kunciPotret} blok={potret.blok} tanggal={potret.tanggal} userId={userId} kunci={kunci}
        alasanKunci={() => kunci || (hariIniDiZona(zona) !== potret.hariKlien ? PESAN_GANTI_HARI : '')}
        onMuatJadwal={() => jadwal.refetch()} onDicabut={() => setDicabut(kunciPotret)}
      />
    );
  }

  let isi;
  if (jadwal.isError) {
    isi = <GalatKp judul="Jadwal belum bisa dimuat" pesan={uraiGalat(jadwal.error).pesan} onUlang={() => jadwal.refetch()} />;
  } else if (!jadwal.isFetchedAfterMount) {
    isi = (
      <div className="gr-sk" aria-busy="true">
        <span className="sk" style={{ height: 44, borderRadius: 12 }} />
        <span className="sk" style={{ height: 300, borderRadius: 12 }} />
      </div>
    );
  } else if (jadwal.data === null || (ditemukan && !adaRute)) {
    isi = <KeteranganPonsel />;
  } else {
    isi = <Kosong judul="Sesi tidak ditemukan" pesan="Sesi ini tidak ada di jadwal hari ini." />;
  }
  return (
    <Bingkai>
      <Kepala onKembali={kembali} />
      {isi}
    </Bingkai>
  );
};

export default IsiAbsensiPage;
