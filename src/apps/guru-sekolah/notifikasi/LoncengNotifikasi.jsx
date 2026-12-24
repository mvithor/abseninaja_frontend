// Lonceng portal pegawai (guru, Arsip, kepala sekolah, Waka, Guru BK): tombol dan panel bersama, datanya dari kotak masuk
// pegawai. Daftar baru diminta saat panel dibuka.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { IconClipboardList, IconClock, IconFileText, IconInfoCircle, IconLock } from '@tabler/icons-react';
import Lonceng from 'src/components/ui/lonceng/Lonceng';
import PanelLonceng from 'src/components/ui/lonceng/PanelLonceng';
import usePanelKotakMasuk from 'src/apps/notifikasi/usePanelKotakMasuk';
import { canAccessPortal } from 'src/portals/registry';
import { tautanNotifikasi } from './dataNotifikasi';
import { HOOK_NOTIFIKASI_GURU, useJumlahBelumDibaca } from './useNotifikasiGuru';

const ikonButir = ({ template_key: templat, type }) => {
  if (String(templat).includes('BUKA_KUNCI')) return IconLock;
  if (templat === 'PERANGKAT_AJAR_DIUNGGAH') return IconFileText;
  if (templat === 'PERANGKAT_AJAR_TENGGAT_WAKA') return IconClock;
  return type === 'TASK' ? IconClipboardList : IconInfoCircle;
};

const PanelNotifikasi = ({ akar, belumDibaca, onTutup }) => {
  const guru = useSelector((state) => canAccessPortal(state.user, 'guru'));
  const bk = useSelector((state) => canAccessPortal(state.user, 'guru-bk'));
  const waka = useSelector((state) => canAccessPortal(state.user, 'waka-kurikulum'));
  const panel = usePanelKotakMasuk({
    hook: HOOK_NOTIFIKASI_GURU, akar, belumDibaca, onTutup, ikonButir,
    tautan: (butir) => tautanNotifikasi(butir, { guru, bk, waka }),
  });
  return <PanelLonceng {...panel} />;
};
PanelNotifikasi.propTypes = { akar: PropTypes.string.isRequired, belumDibaca: PropTypes.number.isRequired, onTutup: PropTypes.func.isRequired };

const LoncengNotifikasi = ({ akar }) => {
  const { aktif, jumlah } = useJumlahBelumDibaca();
  if (!aktif) return null;
  return (
    <Lonceng jumlah={jumlah}>
      {(tutup) => <PanelNotifikasi akar={akar} belumDibaca={jumlah} onTutup={tutup} />}
    </Lonceng>
  );
};

LoncengNotifikasi.propTypes = { akar: PropTypes.string.isRequired };

export default LoncengNotifikasi;
