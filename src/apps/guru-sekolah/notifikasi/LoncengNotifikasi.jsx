// Lonceng portal pegawai (guru, Arsip, kepala sekolah, Waka, Guru BK): tombol dan panel bersama, datanya dari kotak masuk
// pegawai. Daftar baru diminta saat panel dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { IconClipboardList, IconClock, IconFileText, IconInfoCircle, IconLock } from '@tabler/icons-react';
import Lonceng from 'src/components/ui/lonceng/Lonceng';
import PanelLonceng, { KosongLonceng } from 'src/components/ui/lonceng/PanelLonceng';
import BarisLonceng from 'src/components/ui/lonceng/BarisLonceng';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import { waktuRingkas } from 'src/apps/wali/dasbor/dataBeranda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { canAccessPortal } from 'src/portals/registry';
import { tautanNotifikasi, uraiGalatNotifikasi } from './dataNotifikasi';
import { useJumlahBelumDibaca, usePanelNotifikasi, useTandaiNotifikasi } from './useNotifikasiGuru';

const ikonButir = ({ template_key: templat, type }) => {
  if (String(templat).includes('BUKA_KUNCI')) return IconLock;
  if (templat === 'PERANGKAT_AJAR_DIUNGGAH') return IconFileText;
  if (templat === 'PERANGKAT_AJAR_TENGGAT_WAKA') return IconClock;
  return type === 'TASK' ? IconClipboardList : IconInfoCircle;
};

const PanelNotifikasi = ({ akar, belumDibaca, onTutup }) => {
  const [tab, setTab] = useState('semua');
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const guru = useSelector((state) => canAccessPortal(state.user, 'guru'));
  const bk = useSelector((state) => canAccessPortal(state.user, 'guru-bk'));
  const waka = useSelector((state) => canAccessPortal(state.user, 'waka-kurikulum'));
  const kueri = usePanelNotifikasi({ belumSaja: tab === 'baru' });
  const { satu, semua, tandai } = useTandaiNotifikasi();
  const galat = kueri.isError ? uraiGalatNotifikasi(kueri.error) : null;
  const sisaJeda = useSisaJeda(galat?.detik, kueri.errorUpdatedAt);
  const daftar = kueri.data?.butir ?? [];

  // Tanpa halaman tujuan: hanya ditandai dibaca, tidak berpindah.
  const buka = (butir) => {
    if (!butir.read_at) tandai(butir.id);
    const tujuan = tautanNotifikasi(butir, { guru, bk, waka });
    if (!tujuan) return;
    onTutup();
    navigate(tujuan);
  };

  let isi;
  if (galat && !kueri.data) {
    isi = (
      <>
        <p className="catatan" role="status">{galat.detik ? galat.pesan.replace(/\d+ detik/, `${sisaJeda} detik`) : galat.pesan}</p>
        {galat.bisaCobaLagi && (
          <button type="button" className="nop-ulang" disabled={sisaJeda > 0} onClick={() => kueri.refetch()}>Coba lagi</button>
        )}
      </>
    );
  } else if (kueri.isPending) isi = <p className="catatan">Memuat notifikasi.</p>;
  else if (!daftar.length) isi = <KosongLonceng belumSaja={tab === 'baru'} />;
  else {
    isi = (
      <ul>
        {daftar.map((butir) => {
          const Ikon = ikonButir(butir);
          return (
            <li key={butir.id}>
              <BarisLonceng
                ikon={<Ikon size={18} stroke={1.6} />}
                judul={butir.title}
                ket={butir.short}
                waktu={waktuRingkas(butir.created_at, Date.now(), timezone)}
                baru={!butir.read_at}
                onClick={() => buka(butir)}
              />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <PanelLonceng
      tab={tab}
      onTab={setTab}
      belumDibaca={belumDibaca}
      onTandaiSemua={() => semua.mutate()}
      sibuk={semua.isPending}
      gagalTandai={Boolean(satu.isError || semua.isError)}
      urlSemua={`${akar}/notifikasi`}
      onTutup={onTutup}
    >
      {isi}
    </PanelLonceng>
  );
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
