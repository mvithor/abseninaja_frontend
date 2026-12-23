import PropTypes from 'prop-types';
import { IconAccessPoint, IconClock } from '@tabler/icons-react';
import { kodeStatus } from './dataKehadiran';
import TagHadir from './TagHadir';

/** Tag satu pelajaran hari ini: sedang berlangsung, status yang dicatat, atau tahapnya. */
const TagPelajaran = ({ p }) => {
  const kode = kodeStatus(p.status);
  return (
    <span className="tgs">
      {p.badge === 'BERLANGSUNG' && <span className="tg jalan"><IconAccessPoint size={14} stroke={2} aria-hidden="true" />Berlangsung</span>}
      {p.badge === 'DILIBURKAN' && <span className="tg">Diliburkan</span>}
      {kode && <TagHadir kode={kode} label={(kode === 'tk' && 'Tidak hadir') || (kode === 'lain' && p.status) || undefined} />}
      {!kode && p.badge === 'SEGERA' && <span className="tg"><IconClock size={14} stroke={2} aria-hidden="true" />Belum mulai</span>}
      {!kode && p.badge === 'SELESAI' && <span className="tg">Selesai</span>}
    </span>
  );
};
TagPelajaran.propTypes = { p: PropTypes.object.isRequired };

export default TagPelajaran;
