// Dialog Atur pengampu: pilih satu guru aktif untuk mapel di satu kelas. Satu bacaan (daftar guru) saat dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import Ikon from '../tampilan/IkonWaka.jsx';
import { AvatarGuru, KolomCari } from '../tampilan/Alat.jsx';
import {
  OPSI_KUERI_DIALOG, ambilGuruAktif, kunciDialog, simpanPengampu,
} from './apiBeban.js';
import { calonPengampu } from './aturanBeban.js';
import { Galat, KakiDialog, Subjek } from './DialogAtur.jsx';
import { useSimpan } from './useSimpan.js';

const PANAH = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

const DialogPengampu = ({ target, guru, userId, semesterSusun, onTutup, onBerhasil }) => {
  const [cari, setCari] = useState('');
  const [dipilih, setDipilih] = useState(null);
  const daftar = useQuery({
    queryKey: kunciDialog(userId, 'guru'),
    queryFn: ({ signal }) => ambilGuruAktif(axiosInstance, signal),
    ...OPSI_KUERI_DIALOG,
  });
  const calon = calonPengampu(daftar.data ?? [], guru, cari);
  const nama = (daftar.data ?? []).find((g) => g.id === dipilih)?.nama;
  const { simpan, sibuk, galat } = useSimpan(
    () => simpanPengampu(axiosInstance, { pegawaiId: dipilih, offeringId: target.offeringId, semesterSusun }),
    () => onBerhasil(nama),
  );
  // Satu perhentian Tab untuk seluruh daftar; panah memindahkan pilihan.
  const perhentian = calon.some((c) => c.id === dipilih) ? dipilih : calon[0]?.id;
  const geser = (e, i) => {
    const arah = PANAH[e.key];
    if (!arah) return;
    e.preventDefault();
    const tujuan = (i + arah + calon.length) % calon.length;
    setDipilih(calon[tujuan].id);
    e.currentTarget.parentNode.children[tujuan]?.focus();
  };

  return (
    <KerangkaDialog
      buka
      garis
      lebar={520}
      kelas="at-d"
      sibuk={sibuk}
      onTutup={onTutup}
      judul="Atur pengampu"
      sub="Berlaku untuk semester yang sedang ditampilkan"
      kaki={<KakiDialog label="Simpan pengampu" boleh={dipilih !== null} sibuk={sibuk} onSimpan={simpan} onTutup={onTutup} />}
    >
      <Subjek mapel={target.mapel} kelas={target.kelas} status="Belum punya pengampu" />
      {galat && <Galat pesan={galat} />}
      <div className="at-f">
        <span className="at-h">Pilih guru pengampu</span>
        <KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari nama guru" label="Cari nama guru" />
        <div className="at-ls" role="radiogroup" aria-label="Guru pengampu">
          {calon.map((c, i) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              className="at-g"
              aria-checked={c.id === dipilih}
              tabIndex={c.id === perhentian ? 0 : -1}
              onClick={() => setDipilih(c.id)}
              onKeyDown={(e) => geser(e, i)}
            >
              <AvatarGuru nama={c.nama} />
              <span>
                <b>{c.nama}</b>
                <small>{c.mapel}</small>
              </span>
              <span className="at-jp">{`${c.jp ?? '-'} JP`}</span>
              <i><Ikon nama="check" s={18} w={2} /></i>
            </button>
          ))}
        </div>
        {daftar.isError && <Galat pesan="Daftar guru belum dapat dimuat." onUlang={() => daftar.refetch()} />}
        {!daftar.data && !daftar.isError && <p className="at-kos" role="status">Memuat daftar guru.</p>}
        {daftar.data && calon.length === 0 && <p className="at-kos">Tidak ada guru yang cocok.</p>}
      </div>
    </KerangkaDialog>
  );
};

DialogPengampu.propTypes = {
  target: PropTypes.shape({ mapel: PropTypes.string, kelas: PropTypes.string, offeringId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) }).isRequired,
  guru: PropTypes.arrayOf(PropTypes.object).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterSusun: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogPengampu;
