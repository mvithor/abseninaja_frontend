import PropTypes from 'prop-types';
import { IconCheck, IconClock, IconFileText, IconLogout, IconX } from '@tabler/icons-react';

const IKON = { cek: IconCheck, jam: IconClock, berkas: IconFileText, silang: IconX, keluar: IconLogout };

const TagStatus = ({ tag }) => {
  const Ikon = IKON[tag.ikon];
  return (
    <span className={`tg ${tag.kelas}`.trim()}>
      {Ikon && <Ikon size={14} stroke={2} aria-hidden="true" />}
      {tag.label}
    </span>
  );
};
TagStatus.propTypes = { tag: PropTypes.shape({ label: PropTypes.string, kelas: PropTypes.string, ikon: PropTypes.string }).isRequired };

export default TagStatus;
