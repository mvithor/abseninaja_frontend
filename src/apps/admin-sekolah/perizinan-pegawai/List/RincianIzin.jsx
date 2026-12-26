// Dialog "Rincian izin". Untuk izin disetujui yang mencakup hari ini, jam mengajar yang belum berpengganti diambil dari
// rincian izin (pegawai_id) dan daftar "perlu pengganti": dua permintaan saat dialog dibuka, bukan per baris.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../../utils/axiosInstance.js';
import TombolBerkas from '../../../../components/berkas/TombolBerkas.jsx';
import KerangkaDialog from '../../../../components/ui/Dialog.jsx';
import { opsiPerlu } from '../../guru-piket/api.js';
import { Inisial, NamaGelar } from '../../data-sekolah/bagian.jsx';
import { jamHariIni, padaTanggal, teksHari, teksLama, teksRentang } from '../aturanIzin.js';
import { StatusIzin } from './PerizinanPegawaiTable.jsx';

const useJam = (izin, hariIni, aktif) => {
  const { userId, sekolahId } = useSelector((s) => s.user);
  const rinci = useQuery({
    queryKey: ['perizinanPegawai', izin?.id],
    queryFn: async () => (await axiosInstance.get(`/api/v1/admin-sekolah/perizinan-pegawai/${izin.id}`)).data?.data ?? null,
    enabled: aktif,
  });
  const perlu = useQuery({ ...opsiPerlu(axiosInstance, userId, sekolahId), enabled: aktif });
  return aktif && rinci.data?.pegawai_id != null ? jamHariIni(perlu.data?.baris, rinci.data.pegawai_id, hariIni) : null;
};

const RincianIzin = ({
  izin, hariIni, bacaSaja = false, tanpaAlasan = false, tanpaLampiran = false, tanpaCatatan = false, onTutup, onTinjau, onPengganti,
}) => {
  const aktif = Boolean(izin) && izin.status === 'Disetujui' && padaTanggal(izin, hariIni);
  const jam = useJam(izin, hariIni, aktif);
  if (!izin) return null;
  const { asli } = izin;
  const baris = [
    ['Jenis izin', izin.jenis],
    ['Tanggal izin', teksRentang(izin, hariIni, 'selalu')],
    ['Lama', teksLama(izin)],
    ['Diajukan', teksHari(izin.diajukan, hariIni, 'selalu')],
    ['Status', <StatusIzin key="s" status={izin.status} />],
    izin.status === 'Disetujui' && ['Disetujui oleh', asli.disetujui_oleh || '-'],
    !bacaSaja && izin.kategori && ['Kategori pegawai', izin.kategori],
    !tanpaAlasan && ['Alasan', asli.alasan || '-'],
    !tanpaCatatan && ['Catatan admin', asli.catatan_admin || '-'],
    !tanpaLampiran && ['Lampiran', (
      <TombolBerkas key="l" berkas={asli.berkas} urlLama={asli.lampiran} judulDialog="Lampiran Perizinan Pegawai" teksKosong="-" />
    )],
    jam && ['Jam mengajar hari ini', `${jam} jam pelajaran belum ada pengganti`],
  ].filter(Boolean);
  return (
    <KerangkaDialog
      buka
      onTutup={onTutup}
      judul="Rincian izin"
      kaki={(
        <>
          <button type="button" className="dabt polos" onClick={onTutup}>Tutup</button>
          {!bacaSaja && (
            <button type="button" className={jam ? 'dabt lunak' : 'dabt utama'} onClick={() => onTinjau(izin.id)}>
              {izin.status === 'Menunggu' ? 'Tinjau izin' : 'Ubah keputusan'}
            </button>
          )}
          {jam && onPengganti && <button type="button" className="dabt utama" onClick={onPengganti}>Buka Guru Pengganti</button>}
        </>
      )}
    >
      <div className="ds-subjek">
        <Inisial nama={izin.nama} />
        <span><b><NamaGelar nama={izin.nama} /></b><small>{izin.jabatan}</small></span>
      </div>
      <dl className="ds-dl">
        {baris.map(([label, isi]) => <div key={label}><dt>{label}</dt><dd>{isi}</dd></div>)}
      </dl>
    </KerangkaDialog>
  );
};

RincianIzin.propTypes = {
  izin: PropTypes.object,
  hariIni: PropTypes.string.isRequired,
  bacaSaja: PropTypes.bool,
  tanpaAlasan: PropTypes.bool,
  tanpaLampiran: PropTypes.bool,
  tanpaCatatan: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  onTinjau: PropTypes.func.isRequired,
  onPengganti: PropTypes.func,
};

export default RincianIzin;
