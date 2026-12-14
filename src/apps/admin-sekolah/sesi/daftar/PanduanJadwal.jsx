// Belum ada jadwal pelajaran (.su). Tanda "Selesai" dibaca dari sumber penyiapan dasbor; permintaannya hanya terjadi
// pada keadaan ini, satu kali.
import { useSelector } from 'react-redux';
// Impor namespace: tiruan router di ../sambungan.test.js tidak mengekspor `Link`, jadi impor bernama gagal dibundel.
import * as Router from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { IconCheck, IconClock } from '@tabler/icons-react';
import axiosInstance from '../../../../utils/axiosInstance.js';
import { sesiAdminAktif } from '../../opsiDaftarIzin.js';
import { RUTE } from '../../dasbor/aturan/tujuan.js';
import { hormati429 } from '../../dasbor/sumber/muat.js';
import { ambilPenyiapan } from '../../dasbor/sumber/penyiapan.js';
import { AKAR_KUNCI_SESI } from '../api.js';
import { langkahJadwal } from './aturanDaftar.js';

const PanduanJadwal = () => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const aktif = useSelector((state) => sesiAdminAktif(state.user));
  const { data } = useQuery({
    queryKey: [AKAR_KUNCI_SESI, userId, sekolahId, 'penyiapan'],
    queryFn: hormati429('sesi:penyiapan', () => ambilPenyiapan(axiosInstance)),
    enabled: aktif,
    refetchOnMount: 'always',
    retry: false,
  });

  return (
    <section className="sx-card sx-su" aria-labelledby="sx-su-judul">
      <h2 id="sx-su-judul">Belum ada jadwal pelajaran</h2>
      <p className="sx-sub">
        Sesi mengajar dibuat otomatis dari jadwal pelajaran. Susun jadwalnya dulu agar sesi harian muncul di sini.
      </p>
      <ol>
        {langkahJadwal(data).map((l, i) => (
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
              {l.aksiJadwal && <Router.Link className="sx-btn" to={RUTE.jadwal}>Susun jadwal</Router.Link>}
              {l.keadaan === 'terkunci' && (
                <span className="sx-kunci"><IconClock size={14} stroke={1.8} aria-hidden="true" /><span>Menunggu jadwal</span></span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default PanduanJadwal;
