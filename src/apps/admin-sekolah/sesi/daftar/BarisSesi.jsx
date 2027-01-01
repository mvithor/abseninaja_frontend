// Satu sesi: baris tabel, atau kartu di ponsel (lewat gaya). Baris dan tombol panah membuka rincian.
import { memo } from 'react';
import PropTypes from 'prop-types';
import { IconChevronRight, IconNotebook } from '@tabler/icons-react';
import { inisialNama, jurnalBelum, rupaStatus, teksPengganti } from '../aturan.js';
import { bentukMeta, bentukSesi } from '../bentuk.js';
import PenandaStatus from '../PenandaStatus.jsx';
import TombolIngatkan from '../TombolIngatkan.jsx';
import { usePortalSesi } from '../konteksPortal.js';

const BarisSesi = ({ sesi, meta, onBuka }) => {
  const { hanyaBaca = false, bolehIngatkan = !hanyaBaca } = usePortalSesi();
  const { kelas, mapel, guru, status } = sesi;
  const pengganti = teksPengganti(sesi);
  const namaGuru = guru && <span className="sx-potong" title={guru.nama}>{guru.nama}</span>;
  const adaHadir = status === 'sudah_diisi' && sesi.hadir !== null && sesi.total !== null;
  // Tombol (beserta jam dan mutasinya) hanya dipasang pada sesi yang mungkin diingatkan.
  const mungkinDiingatkan = bolehIngatkan && (sesi.bisaDiingatkan || Boolean(sesi.bolehLagiPada));
  return (
    <tr className={`sx-r sx-r-${rupaStatus(status).jenis}`} role="row" onClick={() => onBuka(sesi.sesiId)}>
      <td className="sx-kl" role="cell"><b title={kelas.nama}>{kelas.nama}</b></td>
      <td className="sx-mp" role="cell"><span className="sx-potong" title={mapel.nama}>{mapel.nama}</span></td>
      <td className="sx-gr" role="cell">
        {guru ? (
          <div className="sx-gc">
            <span className="sx-av" aria-hidden="true">{inisialNama(guru.nama)}</span>
            {pengganti ? <span className="sx-gn">{namaGuru}<span className="sx-pg">{pengganti}</span></span> : namaGuru}
          </div>
        ) : '-'}
      </td>
      <td className="sx-st" role="cell">
        <PenandaStatus status={status} alasan={sesi.guru?.alasan} penggantian={sesi.penggantian} />
        {jurnalBelum(sesi) && <PenandaStatus status="belum_mulai" teks="Jurnal belum" ikon={IconNotebook} kecil />}
      </td>
      <td className={adaHadir ? 'sx-hd' : 'sx-hd sx-kosong'} role="cell">
        {adaHadir
          ? <span><b>{sesi.hadir}</b>{`/ ${sesi.total}`}</span>
          : <span aria-label="Belum ada data kehadiran">-</span>}
      </td>
      <td className="sx-ak" role="cell">
        {mungkinDiingatkan && <TombolIngatkan sesi={sesi} meta={meta} />}
        <button
          type="button"
          className="sx-ib"
          aria-haspopup="dialog"
          aria-label={`Rincian sesi ${mapel.nama}, ${kelas.nama}`}
          onClick={(e) => { e.stopPropagation(); onBuka(sesi.sesiId); }}
        >
          <IconChevronRight size={18} stroke={1.6} aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
};

BarisSesi.propTypes = { sesi: bentukSesi.isRequired, meta: bentukMeta.isRequired, onBuka: PropTypes.func.isRequired };

// `meta` berganti tiap penyegaran (jam server); baris hanya memakai zonanya, jadi ratusan baris tidak digambar ulang.
const tetap = (a, b) => a.sesi === b.sesi && a.onBuka === b.onBuka && a.meta.zona === b.meta.zona;

export default memo(BarisSesi, tetap);
