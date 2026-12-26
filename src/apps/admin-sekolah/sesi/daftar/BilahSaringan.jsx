// Saringan kelas, guru, mata pelajaran, dan status (.sx-bar) dengan dropdown rancangan.
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import Dropdown from '../../dasbor/umum/Dropdown.jsx';
import { formatAngka } from '../../dasbor/sumber/muat.js';
import { jumlahSaringanAktif } from '../aturan.js';
import { bentukSesi } from '../bentuk.js';
import { saringanDari, susunOpsiGuru, susunOpsiKelas, susunOpsiMapel, susunOpsiStatus } from './aturanDaftar.js';

const BilahSaringan = ({ daftar, pilihan, jumlah, total, onPilih, onAturUlang }) => {
  const opsiKelas = useMemo(() => susunOpsiKelas(daftar, pilihan.kelas), [daftar, pilihan.kelas]);
  const opsiGuru = useMemo(() => susunOpsiGuru(daftar, pilihan.guru), [daftar, pilihan.guru]);
  const opsiMapel = useMemo(() => susunOpsiMapel(daftar, pilihan.mapel), [daftar, pilihan.mapel]);
  const opsiStatus = susunOpsiStatus(pilihan.status);

  const saring = (kunci, label, opsi, teksCari) => (
    <div className="sx-dd">
      <Dropdown
        id={`sx-saring-${kunci}`}
        label={label}
        teks={pilihan[kunci].teks}
        opsi={opsi}
        cari
        teksCari={teksCari}
        onPilih={(nilai) => onPilih(kunci, { nilai, teks: opsi.find((o) => o.nilai === nilai)?.teks ?? '' })}
        abaikanPilihUlang
      />
    </div>
  );

  return (
    <div className="sx-bar">
      {saring('kelas', 'Kelas', opsiKelas, 'Cari kelas')}
      {saring('guru', 'Guru', opsiGuru, 'Cari guru')}
      {saring('mapel', 'Mata pelajaran', opsiMapel, 'Cari mata pelajaran')}
      <div className="sx-dd">
        <Dropdown
          id="sx-saring-status"
          label="Status"
          teks={opsiStatus.find((o) => o.dipilih)?.teks ?? ''}
          opsi={opsiStatus}
          onPilih={(nilai) => onPilih('status', nilai)}
          abaikanPilihUlang
        />
      </div>
      {jumlahSaringanAktif(saringanDari(pilihan)) > 0 && (
        <button type="button" className="sx-lk" onClick={onAturUlang}>Atur ulang</button>
      )}
      <span className="sx-grow" />
      <span className="sx-hs" aria-live="polite">
        Menampilkan <b>{formatAngka(jumlah)}</b> dari {formatAngka(total)} sesi
      </span>
    </div>
  );
};

const bentukPilihan = PropTypes.shape({ nilai: PropTypes.string.isRequired, teks: PropTypes.string.isRequired });

BilahSaringan.propTypes = {
  daftar: PropTypes.arrayOf(bentukSesi).isRequired,
  pilihan: PropTypes.shape({
    kelas: bentukPilihan.isRequired, guru: bentukPilihan.isRequired, mapel: bentukPilihan.isRequired, status: PropTypes.string.isRequired,
  }).isRequired,
  jumlah: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onPilih: PropTypes.func.isRequired,
  onAturUlang: PropTypes.func.isRequired,
};

export default BilahSaringan;
