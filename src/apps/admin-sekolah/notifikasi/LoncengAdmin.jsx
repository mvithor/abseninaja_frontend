// Lonceng portal Admin Sekolah: tombol dan panel bersama, datanya dari kotak masuk admin. Baru tampil sesudah server
// menjawab, dan tidak tampil sama sekali bila rutenya belum ada di server (404).
import PropTypes from 'prop-types';
import {
  IconCalendarDue, IconCopy, IconFileText, IconInfoCircle, IconReplace, IconUsers, IconVolume,
} from '@tabler/icons-react';
import Lonceng from 'src/components/ui/lonceng/Lonceng';
import PanelLonceng from 'src/components/ui/lonceng/PanelLonceng';
import usePanelKotakMasuk from 'src/apps/notifikasi/usePanelKotakMasuk';
import { tautanNotifikasiAdmin, teksKeadaan } from './dataNotifikasiAdmin';
import { HOOK_NOTIFIKASI_ADMIN } from './useNotifikasiAdmin';

const IKON = new Map([
  ['ADMIN_IZIN_MURID', IconUsers],
  ['ADMIN_IZIN_PEGAWAI', IconFileText],
  ['ADMIN_JAM_TANPA_PENGGANTI', IconReplace],
  ['ADMIN_SALIN_SAS', IconCopy],
  ['ADMIN_PENGUMUMAN_GAGAL', IconVolume],
  ['ADMIN_SEMESTER_BERAKHIR', IconCalendarDue],
]);
const ikonButirAdmin = (butir) => IKON.get(butir?.template_key) ?? IconInfoCircle;

const PanelNotifikasiAdmin = ({ akar, belumDibaca, onTutup }) => {
  const panel = usePanelKotakMasuk({
    hook: HOOK_NOTIFIKASI_ADMIN, akar, belumDibaca, onTutup,
    tautan: tautanNotifikasiAdmin, ikonButir: ikonButirAdmin, keadaan: teksKeadaan,
  });
  return <PanelLonceng {...panel} />;
};
PanelNotifikasiAdmin.propTypes = {
  akar: PropTypes.string.isRequired, belumDibaca: PropTypes.number.isRequired, onTutup: PropTypes.func.isRequired,
};

const LoncengAdmin = ({ akar }) => {
  const { aktif, jumlah, belumAda, terjawab } = HOOK_NOTIFIKASI_ADMIN.useJumlahBelumDibaca();
  if (!aktif || belumAda || !terjawab) return null;
  return (
    <Lonceng jumlah={jumlah}>
      {(tutup) => <PanelNotifikasiAdmin akar={akar} belumDibaca={jumlah} onTutup={tutup} />}
    </Lonceng>
  );
};

LoncengAdmin.propTypes = { akar: PropTypes.string.isRequired };

export default LoncengAdmin;
