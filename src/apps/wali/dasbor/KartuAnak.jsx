// Kartu satu anak: status hari ini, jam masuk dan pulang, pelajaran yang berlangsung, dan pelajaran berikutnya.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import {
  IconAccessPoint, IconArrowRight, IconChartBar, IconCheck, IconClipboardList, IconClock, IconLogout, IconSun,
} from '@tabler/icons-react';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import { URL_WALI } from 'src/apps/wali/navWali';
import Info from './Info.jsx';
import TagStatus from './TagStatus.jsx';
import { PENJELASAN } from './penjelasan';

const Jam = ({ anak }) => (
  <div className="jm">
    <div>
      <span><IconClock size={14} stroke={1.8} aria-hidden="true" />Masuk</span>
      {anak.masuk ? <b>{anak.masuk}</b> : <b className="belum">Belum tercatat</b>}
    </div>
    <div>
      <span><IconLogout size={14} stroke={1.8} aria-hidden="true" />Pulang</span>
      {anak.pulang ? <b>{anak.pulang}</b> : <b className="belum">{anak.masuk ? 'Belum pulang' : 'Belum tercatat'}</b>}
    </div>
  </div>
);
Jam.propTypes = { anak: PropTypes.object.isRequired };

const Sekarang = ({ pelajaran }) => {
  const { kini, selesai, total } = pelajaran;
  if (kini) {
    return (
      <div className="now">
        <div className="l"><IconAccessPoint size={16} stroke={1.8} aria-hidden="true" /><span>Sedang berlangsung</span></div>
        <b>{kini.mapel}</b>
        <small>{[kini.rentang, kini.guru].filter(Boolean).join(' · ')}</small>
        {(kini.kehadiran || kini.pencatat) && (
          <div className="hm">
            {kini.kehadiran && <TagStatus tag={kini.kehadiran} />}
            {kini.pencatat && <span className="catat">{kini.pencatat}</span>}
          </div>
        )}
        <div className="pg" role="progressbar" aria-label={`Kemajuan ${kini.mapel}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={kini.persen}>
          <i style={{ width: `${kini.persen}%` }} />
        </div>
        <div className="sisa">{kini.sisa}</div>
      </div>
    );
  }
  if (!selesai) return null;
  return (
    <div className="now">
      <div className="l"><IconCheck size={14} stroke={2} aria-hidden="true" />Pelajaran hari ini selesai</div>
      <b>{`${total} dari ${total} pelajaran`}</b>
    </div>
  );
};
Sekarang.propTypes = { pelajaran: PropTypes.object.isRequired };

const TagPelajaran = ({ p }) => {
  if (p.tahap === 'selesai') return <TagStatus tag={{ label: 'Selesai', kelas: '', ikon: 'cek' }} />;
  if (p.berikutnya) return <span className="tg next">Berikutnya</span>;
  return <span />;
};
TagPelajaran.propTypes = { p: PropTypes.object.isRequired };

const DaftarPelajaran = ({ anak, pelajaran }) => (
  <ul className="lst" aria-label={`Pelajaran berikutnya ${anak.panggil}`}>
    {pelajaran.daftar.map((p) => (
      <li key={p.id} className={p.tahap === 'selesai' ? 'done' : undefined}>
        <span className="j">{p.rentang}</span>
        <span className="mp">{p.mapel}{p.guru && <span className="gu">{p.guru}</span>}</span>
        <TagPelajaran p={p} />
      </li>
    ))}
  </ul>
);
DaftarPelajaran.propTypes = { anak: PropTypes.object.isRequired, pelajaran: PropTypes.object.isRequired };

/** Keterangan pengganti daftar pelajaran; null bila daftarnya ada. */
const catatanJadwal = ({ pelajaran, memuat, galat }) => {
  if (memuat) return 'Memuat jadwal.';
  if (galat) return 'Jadwal hari ini belum bisa dimuat.';
  if (!pelajaran) return 'Jadwal hari ini belum tersedia.';
  if (!pelajaran.total) return 'Tidak ada pelajaran hari ini.';
  return pelajaran.kini && !pelajaran.daftar.length ? 'Ini pelajaran terakhir hari ini.' : null;
};

const KartuAnak = ({ anak, satu = false, pelajaran, memuatJadwal = false, galatJadwal = false, tugas = null, nilai = null, waliKelas = null, diperbarui }) => {
  const libur = anak.kode === 'LIBUR';
  const catatan = catatanJadwal({ pelajaran, memuat: memuatJadwal, galat: galatJadwal });
  const identitas = [anak.kelas, waliKelas && `Wali kelas ${waliKelas}`].filter(Boolean).join(' · ');
  return (
    <article className={`kt kid has-inf${satu ? ' one' : ''}`} aria-label={anak.nama}>
      <div className="kid-h">
        <span className="avt" aria-hidden="true">{inisial(anak.nama)}</span>
        <div className="nm">
          <b title={anak.nama}>{anak.nama}</b>
          {identitas && <small>{identitas}</small>}
        </div>
        {anak.tag && <TagStatus tag={anak.tag} />}
      </div>
      <Info {...PENJELASAN.anak} diperbarui={diperbarui} />
      {libur ? (
        <div className="kosong sisi">
          <span className="ki"><IconSun size={22} stroke={1.8} aria-hidden="true" /></span>
          <b>Hari ini libur</b>
        </div>
      ) : (
        <>
          <div className="sisi">
            <Jam anak={anak} />
            {pelajaran && <Sekarang pelajaran={pelajaran} />}
          </div>
          <div>
            {catatan ? <p className="catatan">{catatan}</p> : <DaftarPelajaran anak={anak} pelajaran={pelajaran} />}
          </div>
        </>
      )}
      <div className="kid-ft">
        <div className="chips">
          {tugas !== null && (
            <span className="chip"><IconClipboardList size={14} stroke={1.8} aria-hidden="true" />{`${tugas} tugas tertunda`}</span>
          )}
          {nilai && <span className="chip"><IconChartBar size={14} stroke={1.8} aria-hidden="true" />{nilai}</span>}
        </div>
        <Link className="lnk" to={`${URL_WALI}/jadwal?anak=${encodeURIComponent(anak.id)}`}>
          Jadwal lengkap<IconArrowRight size={16} stroke={1.8} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
};

KartuAnak.propTypes = {
  anak: PropTypes.object.isRequired, satu: PropTypes.bool, pelajaran: PropTypes.object, memuatJadwal: PropTypes.bool,
  galatJadwal: PropTypes.bool, tugas: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nilai: PropTypes.string,
  waliKelas: PropTypes.string, diperbarui: PropTypes.string,
};

export default KartuAnak;
