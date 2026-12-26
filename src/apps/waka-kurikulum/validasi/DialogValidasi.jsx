// Pop up validasi dokumen (.wval): pratinjau PDF di kiri, keterangan dan keputusan di kanan. Cukup diberi id guru dan id
// dokumen; rincian guru diambil dengan kunci kueri yang sama dengan halaman rincian. Dipakai halaman rincian guru dan rute
// validasi yang dibuka langsung (`urlKembali` terisi).
import { useCallback, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Dialog } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import PdfViewer from 'src/components/perangkat-ajar/PdfViewer';
import { pesanGalatFile, unduhFile } from 'src/components/perangkat-ajar/perangkatAjarApi';
import {
  isIdAngka, labelPenugasan, PESAN_SEMESTER_ARSIP, pesanGalat, STATUS_PERANGKAT, WAKA_API,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { LATAR_GELAP_DIALOG, BAYANGAN_MENU } from '../../../theme/admin/token.js';
import { VARIABEL } from '../../kepala-sekolah/desain/variabel.js';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import LabelStatus from '../tampilan/LabelStatus.jsx';
import { KeadaanGagal, Rangka } from '../tampilan/Keadaan.jsx';
import { rupaStatus } from '../tampilan/statusWaka.js';
import { ambilDetailGuru, KUNCI_DETAIL_GURU } from '../perangkat-ajar/Detail/ambilDetailGuru.js';
import { cariDokumen } from '../perangkat-ajar/Detail/detailGuru.js';
import FormValidasi, { InfoDokumen } from './FormValidasi.jsx';
import { kabarkanValidasiSelesai } from './kanalValidasi.js';
import '../tampilan/waka.css';
import './validasi.css';

const Lembar = ({ dokumen, judul, onTanpaBerkas, onPratinjau }) => {
  const [mengunduh, setMengunduh] = useState(false);
  const [galat, setGalat] = useState('');
  const fileUrl = `${WAKA_API}/perangkat-ajar/dokumen/${dokumen.id}/file`;
  const adaBerkas = Boolean(dokumen.id && dokumen.versi_terakhir);
  const tidakAda = useCallback(() => onTanpaBerkas(dokumen.id), [dokumen.id, onTanpaBerkas]);
  const ada = useCallback(() => onPratinjau({ id: dokumen.id, status: 'ada' }), [dokumen.id, onPratinjau]);
  const gagal = useCallback(() => onPratinjau({ id: dokumen.id, status: 'gagal' }), [dokumen.id, onPratinjau]);

  const unduh = async () => {
    setMengunduh(true);
    setGalat('');
    try {
      await unduhFile(fileUrl, dokumen.file?.nama);
    } catch (err) {
      setGalat(await pesanGalatFile(err, 'File gagal diunduh. Silakan coba lagi.'));
    } finally {
      setMengunduh(false);
    }
  };

  return (
    <div className="wpv">
      <div className="wpv-t">
        <span className="wpv-n">{dokumen.file?.nama || 'Belum ada berkas'}</span>
        {adaBerkas && (
          <button type="button" className="wpv-u" onClick={unduh} disabled={mengunduh} aria-label="Unduh berkas">
            <IkonWaka nama="unduh" />
          </button>
        )}
      </div>
      {galat && <p className="wpv-g" role="alert">{galat}</p>}
      <div className="wpv-s">
        {adaBerkas ? (
          <PdfViewer
            fileUrl={fileUrl} judul={judul} tampilan="page=1&view=FitH&navpanes=0"
            onTidakAda={tidakAda} onAda={ada} onGagal={gagal}
          />
        ) : (
          <p className="wpv-k">Belum ada berkas untuk dipratinjau.</p>
        )}
      </div>
    </div>
  );
};

Lembar.propTypes = {
  dokumen: PropTypes.object.isRequired, judul: PropTypes.string.isRequired, onTanpaBerkas: PropTypes.func.isRequired,
  onPratinjau: PropTypes.func.isRequired,
};

const DialogValidasi = ({
  guruId, dokumenId, semesterId, isArsip, memuatSemester = false, semesterGagal = false, onUlangSemester, urlKembali,
  onTutup, onSelesai,
}) => {
  const idJudul = useId();
  const timezone = useSchoolTimezone();
  const [sibuk, setSibuk] = useState(false);
  const [selesai, setSelesai] = useState('');
  const [konflik, setKonflik] = useState('');
  // Id dokumen yang berkasnya dijawab 404 saat pratinjau dimuat.
  const [tanpaBerkas, setTanpaBerkas] = useState(null);
  // Hasil pratinjau selain 404: { id, status: 'ada' | 'gagal' }; belum ada = masih dimuat.
  const [pratinjau, setPratinjau] = useState(null);
  // Naik tiap "Muat ulang pratinjau": penampil dipasang dari awal sehingga berkasnya diminta lagi.
  const [percobaan, setPercobaan] = useState(0);
  const idValid = isIdAngka(guruId);
  const diRute = Boolean(urlKembali);

  const { data, isLoading, isError, error, refetch, fetchStatus } = useQuery({
    queryKey: [KUNCI_DETAIL_GURU, guruId, semesterId],
    queryFn: () => ambilDetailGuru(guruId, semesterId),
    enabled: idValid && Boolean(semesterId),
    refetchOnWindowFocus: false,
  });
  // Gagal memuat (atau ditahan karena luring) bukan berarti dokumennya tidak ada.
  const gagalMuat = idValid && (isError || fetchStatus === 'paused') && !data;

  const temuan = cariDokumen(data, dokumenId);
  const dokumen = temuan?.dokumen;
  const menunggu = dokumen?.status === STATUS_PERANGKAT.MENUNGGU_VALIDASI;
  const bisaValidasi = menunggu && !isArsip;
  const memuat = memuatSemester || (idValid && isLoading);
  const namaJenis = dokumen?.jenis?.label || 'Dokumen';
  let judul = 'Validasi Perangkat Ajar';
  if (dokumen) judul = bisaValidasi ? `Validasi ${namaJenis}` : namaJenis;

  const handleSukses = (pesan, keputusan) => {
    if (diRute) {
      setSelesai(pesan);
      kabarkanValidasiSelesai(pesan);
      return;
    }
    onSelesai(pesan, keputusan);
  };

  const keDetail = diRute && (
    <RouterLink to={urlKembali} className="dabt lunak wk-tutup">Ke detail guru</RouterLink>
  );

  const samping = () => {
    if (selesai) {
      return (
        <>
          <p className="tg-pra" role="status">{selesai}</p>
          {/* Di mode demo halaman ini dibuka di tab yang sama. */}
          <p className="wcat">
            {import.meta.env.VITE_DEMO === '1'
              ? 'Halaman detail guru sudah diperbarui.'
              : 'Halaman detail guru di tab sebelumnya sudah diperbarui otomatis.'}
          </p>
          <div className="wsd-f">
            {keDetail}
            <button type="button" className="dabt utama" onClick={onTutup}>Tutup tab ini</button>
          </div>
        </>
      );
    }
    if (bisaValidasi) {
      return (
        <FormValidasi
          key={dokumen.id}
          dokumen={dokumen}
          timezone={timezone}
          onSuccess={handleSukses}
          onBatal={onTutup}
          onSibuk={setSibuk}
          onKonflik={setKonflik}
          tanpaBerkas={tanpaBerkas === dokumen.id || !dokumen.versi_terakhir}
          pratinjau={pratinjau?.id === dokumen.id ? pratinjau.status : 'memuat'}
          onUlangPratinjau={() => { setPratinjau(null); setPercobaan((n) => n + 1); }}
        />
      );
    }
    const catatan = dokumen.status === STATUS_PERANGKAT.PERLU_REVISI ? dokumen.feedback_terakhir?.catatan : null;
    return (
      <>
        <InfoDokumen dokumen={dokumen} timezone={timezone} />
        {konflik && <p className="tg-awas" role="alert">{konflik}</p>}
        {isArsip && <p className="tg-pra">{PESAN_SEMESTER_ARSIP}</p>}
        {!isArsip && diRute && (
          <p className="tg-pra">Dokumen ini sudah tidak menunggu validasi (status: {rupaStatus(dokumen.status).teks}).</p>
        )}
        {catatan && (
          <div className="wct">
            <b>Catatan untuk guru</b>
            <p className="wcat">{catatan}</p>
          </div>
        )}
        <div className="wsd-f">
          {keDetail}
          <button type="button" className="dabt lunak wk-tutup" onClick={onTutup}>Tutup</button>
        </div>
      </>
    );
  };

  let pesan = null;
  if (!idValid) pesan = 'Alamat halaman tidak valid.';
  else if (!dokumen) pesan = 'Dokumen tidak ditemukan pada semester ini.';

  let gagal = null;
  if (idValid && semesterGagal) {
    gagal = { judul: 'Daftar semester belum bisa dimuat', onUlang: () => onUlangSemester?.() };
  } else if (gagalMuat) {
    gagal = { judul: 'Data dokumen belum bisa dimuat', pesan: pesanGalat(error, undefined), onUlang: () => refetch() };
  }

  let isi;
  if (memuat) {
    isi = (
      <div className="wval-k wskl">
        <Rangka tinggi={240} />
        <Rangka />
        <span className="vh" role="status">Memuat dokumen</span>
      </div>
    );
  } else if (gagal) {
    isi = (
      <div className="wval-k">
        <KeadaanGagal {...gagal} />
        {keDetail}
      </div>
    );
  } else if (pesan) {
    isi = (
      <div className="wval-k">
        <p className="tg-awas" role="alert">{pesan}</p>
        {keDetail}
      </div>
    );
  } else {
    isi = (
      <div className="wval-b">
        <Lembar
          key={`${dokumen.id}:${percobaan}`} dokumen={dokumen} judul={judul}
          onTanpaBerkas={setTanpaBerkas} onPratinjau={setPratinjau}
        />
        <div className="wsd">{samping()}</div>
      </div>
    );
  }

  return (
    <Dialog
      open
      onClose={sibuk ? undefined : onTutup}
      maxWidth={false}
      aria-labelledby={idJudul}
      slotProps={{
        backdrop: { sx: { backgroundColor: LATAR_GELAP_DIALOG } },
        paper: {
          className: 'ui wk wk-val',
          style: VARIABEL,
          sx: {
            m: 0,
            width: 'calc(100vw - 32px)',
            maxWidth: 'none',
            height: 'calc(100dvh - 32px)',
            maxHeight: 'none',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '20px',
            boxShadow: BAYANGAN_MENU,
            '@media (max-width:900px)': { width: '100%', height: '100%', borderRadius: 0 },
          },
        },
      }}
    >
      <div className="dlg-h">
        <div>
          <h2 id={idJudul}>{judul}</h2>
          {temuan && <p>{data?.guru?.nama} · {labelPenugasan(temuan.penugasan)}</p>}
        </div>
        <span className="wval-s">
          {diRute && <RouterLink to={urlKembali} className="wln">Detail guru</RouterLink>}
          {dokumen && <LabelStatus status={dokumen.status} />}
          {dokumen?.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
        </span>
        <button type="button" className="wib" onClick={onTutup} disabled={sibuk} aria-label="Tutup">
          <IkonWaka nama="x" s={20} w={2} />
        </button>
      </div>
      {isi}
    </Dialog>
  );
};

DialogValidasi.propTypes = {
  guruId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  dokumenId: PropTypes.string,
  semesterId: PropTypes.string,
  isArsip: PropTypes.bool.isRequired,
  memuatSemester: PropTypes.bool,
  semesterGagal: PropTypes.bool,
  onUlangSemester: PropTypes.func,
  // Terisi = dipakai sebagai halaman rute: keberhasilan ditampilkan di tempat dan tab asal dikabari.
  urlKembali: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func,
};

export default DialogValidasi;
