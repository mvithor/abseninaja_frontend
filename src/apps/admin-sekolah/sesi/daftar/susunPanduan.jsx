// Tiga langkah keadaan "belum ada jadwal" (.su). `hanyaBaca`: jadwal disusun orang lain, jadi tanpa tautan penyusunan.
// Fungsi biasa, bukan komponen: pohonnya menjadi milik pemanggil.
import { Link } from 'react-router-dom';
import { IconCheck, IconClock } from '@tabler/icons-react';
import { RUTE } from '../../dasbor/aturan/tujuan.js';
import { langkahJadwal } from './aturanDaftar.js';

const kunci = (teks) => (
  <span className="sx-kunci"><IconClock size={14} stroke={1.8} aria-hidden="true" /><span>{teks}</span></span>
);

export const susunPanduan = (penyiapan, hanyaBaca = false) => (
  <section className="sx-card sx-su" aria-labelledby="sx-su-judul">
    <h2 id="sx-su-judul">Belum ada jadwal pelajaran</h2>
    <p className="sx-sub">
      {`Sesi mengajar dibuat otomatis dari jadwal pelajaran. ${hanyaBaca
        ? 'Jadwal disusun oleh admin sekolah.'
        : 'Susun jadwalnya dulu agar sesi harian muncul di sini.'}`}
    </p>
    <ol>
      {langkahJadwal(penyiapan).map((l, i) => (
        <li key={l.judul} className={`sx-${l.keadaan}`} aria-current={l.keadaan === 'kini' ? 'step' : undefined}>
          <span className="sx-sn" aria-hidden="true">
            {l.keadaan === 'selesai' ? <IconCheck size={16} stroke={2} /> : i + 1}
          </span>
          <div>
            <div className="sx-jdl">
              <span className="sx-no">{`Langkah ${i + 1}. `}</span>
              {l.judul}
              {l.tanda && <small>{l.tanda}</small>}
            </div>
            <div className="sx-ds">{l.teks}</div>
          </div>
          <div className="sx-sac">
            {l.aksiJadwal && (hanyaBaca
              ? kunci('Disusun admin sekolah')
              : <Link className="sx-btn" to={RUTE.jadwal}>Susun jadwal</Link>)}
            {l.keadaan === 'terkunci' && kunci('Menunggu jadwal')}
          </div>
        </li>
      ))}
    </ol>
  </section>
);
