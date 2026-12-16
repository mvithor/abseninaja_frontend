// Halaman "Isi absensi" guru: absensi murid dan jurnal satu sesi dari jadwal hari ini, logikanya sama dengan aplikasi
// ponsel (operasional.MD backend bagian 71). Alamat hanya memuat id sesi. Server yang belum punya rute isian tetap
// menampilkan keterangan lama.
import { useMemo, useState } from 'react';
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
import useAbsensiSesi from 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi';
import useJurnalSesi from 'src/apps/guru-sekolah/isi-absensi/useJurnalSesi';
import useTahanPergi from 'src/apps/guru-sekolah/isi-absensi/useTahanPergi';
import { buatApiIsi } from 'src/apps/guru-sekolah/isi-absensi/apiIsi';
import { ringkasan, sasaranJurnal } from 'src/apps/guru-sekolah/isi-absensi/aturanAbsensi';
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

const alasanTanpaIsian = (blok) => {
  if (blok.izin_guru) return 'Guru tercatat izin atau sakit pada sesi ini.';
  if (blok.keadaan === 'akan_datang') return 'Sesi ini belum dimulai.';
  return 'Batas pengisian sesi ini sudah lewat.';
};

export const LayarSesi = ({ blok, tanggal, userId, onMuatJadwal }) => {
  const api = useMemo(() => buatApiIsi(axiosInstance), []);
  // Mode awal dipotret sekali: jadwal yang dimuat ulang sesudah menyimpan tidak boleh mengganti formulir di tengah jalan.
  const [modeAwal] = useState(() => {
    if (blok.absensi_sudah_diisi) return 'ubah';
    return bolehIsiBlok(blok) ? 'masuk' : null;
  });
  const [tersimpan, setTersimpan] = useState(Boolean(blok.absensi_sudah_diisi));
  const [jurnalBaru, setJurnalBaru] = useState(null);
  const [sasaran, setSasaran] = useState(() => ({ jadwal_pelajaran_id: blok.id, apply_block: true }));
  const [tab, setTab] = useState(() => (blok.absensi_sudah_diisi && !blok.jurnal_sudah_diisi ? 'jurnal' : 'absensi'));
  const [kabar, setKabar] = useState('');
  const jurnalId = blok.jurnal_id ?? jurnalBaru;

  const absensi = useAbsensiSesi({
    api, userId, blok, tanggal, modeAwal,
    onTersimpan: (jam, semua) => {
      if (jam) setSasaran(sasaranJurnal(jam, blok.id));
      if (semua && !tersimpan && !jurnalId) {
        setTab('jurnal');
        setKabar('Absensi tersimpan. Lanjutkan dengan jurnal mengajar.');
      }
      setTersimpan(true);
      onMuatJadwal();
    },
  });
  const tanpaMurid = modeAwal === 'masuk' && absensi.siap && absensi.murid.length === 0;
  const jurnalTerbuka = Boolean(jurnalId) || (!blok.jurnal_sudah_diisi && bolehIsiBlok(blok) && (tersimpan || tanpaMurid));
  const jurnal = useJurnalSesi({
    api, userId, blok, tanggal, jurnalId, sasaran,
    aktif: jurnalTerbuka && tab === 'jurnal',
    onTersimpan: (id) => {
      setJurnalBaru(id);
      setKabar('');
      onMuatJadwal();
    },
    onSudahAda: onMuatJadwal,
  });
  const tahan = useTahanPergi(absensi.kotor || jurnal.kotor);

  const belumAda = absensi.hasil?.belumAda || jurnal.hasil?.belumAda
    || [absensi.status.error, absensi.data.error, jurnal.pilihan.error].some((g) => g && uraiGalat(g).jenis === 'belum_ada');
  const sub = [
    `${blok.mapel || '-'} · ${blok.kelas || '-'}`,
    `${titikJam(blok.jam_mulai) ?? '-'} sampai ${titikJam(blok.jam_selesai) ?? '-'}`,
    tanggalPanjang(tanggal),
  ];
  const tidakHadir = tersimpan && absensi.siap && absensi.mode === 'ubah' ? ringkasan(absensi.murid, {}, absensi.peta).tidakHadir : null;

  let isi;
  if (tab === 'absensi') {
    isi = modeAwal ? <PanelAbsensi a={absensi} /> : <Kosong judul="Absensi tidak dapat diisi" pesan={alasanTanpaIsian(blok)} />;
  } else if (jurnalTerbuka) {
    isi = <PanelJurnal j={jurnal} edit={Boolean(jurnalId)} tidakHadir={tidakHadir} />;
  } else {
    isi = <Kosong judul="Jurnal tidak dapat diisi" pesan={alasanTanpaIsian(blok)} />;
  }

  return (
    <Bingkai>
      <Kepala sub={sub} onKembali={() => tahan.pergi(AKAR_GURU)} />
      {belumAda ? <KeteranganPonsel /> : (
        <>
          <div className="ia-atas">
            <div className="seg" role="group" aria-label="Bagian isian">
              <button type="button" aria-pressed={tab === 'absensi'} onClick={() => setTab('absensi')}>Absensi murid</button>
              <button type="button" aria-pressed={tab === 'jurnal'} disabled={!jurnalTerbuka} onClick={() => setTab('jurnal')}>Jurnal</button>
            </div>
          </div>
          {!jurnalTerbuka && modeAwal === 'masuk' && <p className="ia-ket">Jurnal diisi sesudah absensi disimpan.</p>}
          {kabar && tab === 'jurnal' && <div className="gp-note strong" role="status"><p>{kabar}</p></div>}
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
  onMuatJadwal: PropTypes.func.isRequired,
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
  const kembali = () => navigate(AKAR_GURU);

  const ditemukan = jadwal.data?.data?.find((b) => String(b.id) === sesi) ?? null;
  const adaRute = Array.isArray(ditemukan?.jadwal_ids);
  // Sesi dipegang sesudah dibaca segar dari server, sehingga isian tidak hilang bila jadwal gagal atau berganti hari.
  if (jadwal.isFetchedAfterMount && ditemukan && adaRute && potret?.sesi !== sesi) {
    setPotret({ sesi, blok: ditemukan, tanggal: jadwal.data.meta?.tanggal ?? hariIni });
  }

  if (potret?.sesi === sesi) {
    return (
      <LayarSesi
        key={sesi} blok={ditemukan && adaRute ? ditemukan : potret.blok} tanggal={potret.tanggal} userId={userId}
        onMuatJadwal={() => jadwal.refetch()}
      />
    );
  }

  let isi;
  if (jadwal.isError && !jadwal.data) {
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
