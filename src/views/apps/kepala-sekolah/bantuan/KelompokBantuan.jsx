// Kelompok dan artikel Bantuan (rancangan hbOptB): semua teks dari server. Sumber, rumus, dan catatan yang kosong tidak ditampilkan.
import PropTypes from 'prop-types';
import sorot from './sorot.jsx';
import { BENTUK_KELOMPOK } from './bentukBantuan.js';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/hb.css';

const KelompokBantuan = ({ kelompok, kata = '' }) => kelompok.map((k) => (
  <section className="kt hb-sec" id={`hb-g-${k.kunci}`} key={k.kunci}>
    <div className="kx-hd">
      <div>
        <h2>{k.judul}</h2>
        {k.deskripsi && <p className="kx-sb">{k.deskripsi}</p>}
      </div>
    </div>
    {k.butir.map((b) => (
      <article className="hb-en" id={`hb-e-${b.id}`} key={b.id}>
        <h3>{sorot(b.judul, kata)}</h3>
        {b.sumber && (
          <dl className="hb-meta"><div><dt>Sumber data</dt><dd>{b.sumber}</dd></div></dl>
        )}
        {b.arti && <p>{sorot(b.arti, kata)}</p>}
        {b.rumus && <p>{`Rumus: ${b.rumus}`}</p>}
        {b.catatan && <p>{b.catatan}</p>}
      </article>
    ))}
  </section>
));

KelompokBantuan.propTypes = { kelompok: BENTUK_KELOMPOK.isRequired, kata: PropTypes.string };

export default KelompokBantuan;
