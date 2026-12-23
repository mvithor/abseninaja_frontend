// Kartu "Rincian hari": pemilih tanggal, jam masuk dan pulang atau alasan tidak masuk, dan pelajaran hari itu.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Popover } from '@mui/material';
import {
  IconAccessPoint, IconAlertCircle, IconCalendar, IconChevronLeft, IconChevronRight, IconClock, IconFileText, IconLogout, IconSun,
} from '@tabler/icons-react';
import { formatTanggal, geserBulan, NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import Info from 'src/apps/wali/dasbor/Info';
import { URL_WALI } from 'src/apps/wali/navWali';
import { pelajaranHariIni } from 'src/apps/wali/jadwal/dataJadwal';
import { bulanDari, hariKe, KEPALA_HARI, kodeStatus, mapelTanggal, tambahHari, urutanBulan } from './dataKehadiran';
import { PENJELASAN } from './penjelasan';
import TagHadir from './TagHadir';

const akhirPekan = (iso) => hariKe(iso) === 0 || hariKe(iso) === 6;

/** Isi popover pemilih tanggal; tanggal di luar semester atau belum terjadi dimatikan. */
export const KisiTanggal = ({ pilih, awal, hariIni, onPilih }) => {
  const [bulan, setBulan] = useState(() => bulanDari(pilih));
  const mulai = `${bulan.year}-${String(bulan.month).padStart(2, '0')}-01`;
  const jumlah = new Date(Date.UTC(bulan.year, bulan.month, 0)).getUTCDate();
  return (
    <>
      <div className="dp-h">
        <button type="button" className="ib" aria-label="Bulan sebelumnya" disabled={urutanBulan(bulan) <= urutanBulan(bulanDari(awal))} onClick={() => setBulan(geserBulan(bulan, -1))}>
          <IconChevronLeft size={18} stroke={1.8} aria-hidden="true" />
        </button>
        <b aria-live="polite">{`${NAMA_BULAN[bulan.month - 1]} ${bulan.year}`}</b>
        <button type="button" className="ib" aria-label="Bulan berikutnya" disabled={urutanBulan(bulan) >= urutanBulan(bulanDari(hariIni))} onClick={() => setBulan(geserBulan(bulan, 1))}>
          <IconChevronRight size={18} stroke={1.8} aria-hidden="true" />
        </button>
      </div>
      <div className="dp-w" aria-hidden="true">{KEPALA_HARI.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="dp-g">
        {Array.from({ length: (hariKe(mulai) + 6) % 7 }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: jumlah }, (_, i) => {
          const iso = tambahHari(mulai, i);
          return (
            <button
              key={iso}
              type="button"
              className={`dp-d${akhirPekan(iso) ? ' we' : ''}${iso === pilih ? ' sel' : ''}`}
              disabled={iso < awal || iso > hariIni}
              aria-label={formatTanggal(iso, { hari: true, panjang: true })}
              aria-pressed={iso === pilih}
              onClick={() => onPilih(iso)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="dp-f">
        <button type="button" className="lnk" onClick={() => onPilih(hariIni)}>Hari ini</button>
        <span>Akhir pekan diredupkan.</span>
      </div>
    </>
  );
};
KisiTanggal.propTypes = { pilih: PropTypes.string.isRequired, awal: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired, onPilih: PropTypes.func.isRequired };

const NavHari = ({ pilih, awal, hariIni, onPilih }) => {
  const [jangkar, setJangkar] = useState(null);
  const buka = Boolean(jangkar);
  return (
    <div className="dp">
      <button type="button" className="ib" aria-label="Hari sebelumnya" disabled={pilih <= awal} onClick={() => onPilih(tambahHari(pilih, -1))}>
        <IconChevronLeft size={18} stroke={1.8} aria-hidden="true" />
      </button>
      <button type="button" className="dp-b" aria-haspopup="dialog" aria-expanded={buka} onClick={(e) => setJangkar(e.currentTarget)}>
        <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
        <span>{formatTanggal(pilih, { hari: true, panjang: true })}</span>
      </button>
      <button type="button" className="ib" aria-label="Hari berikutnya" disabled={pilih >= hariIni} onClick={() => onPilih(tambahHari(pilih, 1))}>
        <IconChevronRight size={18} stroke={1.8} aria-hidden="true" />
      </button>
      <Popover
        open={buka}
        anchorEl={jangkar}
        onClose={() => setJangkar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: -8, horizontal: 'left' }}
        slotProps={{
          paper: {
            className: 'bw dp-pop',
            role: 'dialog',
            'aria-label': 'Pilih tanggal',
            sx: (t) => ({ ...VARIABEL, maxWidth: 'calc(100vw - 24px)', border: `1px solid ${t.palette.divider}`, borderRadius: '12px' }),
          },
        }}
      >
        {buka && <KisiTanggal pilih={pilih} awal={awal} hariIni={hariIni} onPilih={(iso) => { setJangkar(null); onPilih(iso); }} />}
      </Popover>
    </div>
  );
};
NavHari.propTypes = { pilih: PropTypes.string.isRequired, awal: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired, onPilih: PropTypes.func.isRequired };

const Kosong = ({ judul, teks, ikon }) => {
  const Ikon = ikon || IconCalendar;
  return (
    <div className="kosong">
      <span className="ki"><Ikon size={22} stroke={1.8} aria-hidden="true" /></span>
      <b>{judul}</b>
      <span>{teks}</span>
    </div>
  );
};
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, ikon: PropTypes.elementType };

const Jam = ({ anak, catatan, hariIniDipilih }) => {
  const masuk = hariIniDipilih ? anak.masuk : catatan.jam;
  if (!hariIniDipilih && !masuk) return null;
  return (
    <div className={`jm${hariIniDipilih ? '' : ' satu'}`}>
      <div>
        <span><IconClock size={14} stroke={1.8} aria-hidden="true" />Masuk</span>
        {masuk ? <b>{masuk}</b> : <b className="belum">Belum tercatat</b>}
      </div>
      {hariIniDipilih && (
        <div>
          <span><IconLogout size={14} stroke={1.8} aria-hidden="true" />Pulang</span>
          {anak.pulang ? <b>{anak.pulang}</b> : <b className="belum">{masuk ? 'Belum pulang' : 'Belum tercatat'}</b>}
        </div>
      )}
    </div>
  );
};
Jam.propTypes = { anak: PropTypes.object.isRequired, catatan: PropTypes.object.isRequired, hariIniDipilih: PropTypes.bool };

const JUDUL_ABSEN = Object.freeze({
  tk: 'Tidak masuk, belum ada keterangan', izin: 'Tidak masuk dengan izin', sakit: 'Tidak masuk karena sakit',
});

const Alasan = ({ catatan }) => {
  const Ikon = catatan.kode === 'tk' ? IconAlertCircle : IconFileText;
  return (
    <div className={`abs${catatan.kode === 'tk' ? ' bad' : ''}`}>
      <span className="ico" aria-hidden="true"><Ikon size={18} stroke={1.8} /></span>
      <div>
        <b>{JUDUL_ABSEN[catatan.kode] || catatan.label}</b>
        {catatan.catatan && <span className="ket-abs">{catatan.catatan}</span>}
        {catatan.kode === 'tk' && <Link className="btn-s sm" to={`${URL_WALI}/izin/ajukan`}>Beri keterangan</Link>}
      </div>
    </div>
  );
};
Alasan.propTypes = { catatan: PropTypes.object.isRequired };

/** Tag satu pelajaran hari ini: sedang berlangsung, status yang dicatat, atau tahapnya. */
const TagPelajaran = ({ p }) => {
  const kode = kodeStatus(p.status);
  return (
    <span className="tgs">
      {p.badge === 'BERLANGSUNG' && <span className="tg jalan"><IconAccessPoint size={14} stroke={2} aria-hidden="true" />Berlangsung</span>}
      {p.badge === 'DILIBURKAN' && <span className="tg">Diliburkan</span>}
      {kode && <TagHadir kode={kode} label={(kode === 'tk' && 'Tidak hadir') || (kode === 'lain' && p.status) || undefined} />}
      {!kode && p.badge === 'SEGERA' && <span className="tg">Belum mulai</span>}
      {!kode && p.badge === 'SELESAI' && <span className="tg">Selesai</span>}
    </span>
  );
};
TagPelajaran.propTypes = { p: PropTypes.object.isRequired };

/**
 * Pelajaran satu tanggal. Hari ini dari `jadwal-mapel-anak` (jam, guru, status); tanggal lain dari riwayat absensi mata
 * pelajaran, yang hanya memuat nama mapel, status, dan catatan.
 */
const DaftarPelajaran = ({ anak, pilih, hariIni, history, jadwal }) => {
  const entri = pilih === hariIni ? jadwal.data?.anak?.find((a) => a.siswa?.id === anak.id) : null;
  const hariIniList = pelajaranHariIni(entri).filter((p) => p.kbm);
  if (hariIniList.length) {
    return (
      <ul className="lst ls2" aria-label="Pelajaran hari ini">
        {hariIniList.map((p) => (
          <li key={p.id}>
            <span className="j">{p.rentang}</span>
            <span className="mp">
              {p.mapel}
              {p.guru && <span className="gu">{p.guru}</span>}
              {p.halangan && <span className="gu">{p.halangan}</span>}
            </span>
            <TagPelajaran p={p} />
          </li>
        ))}
      </ul>
    );
  }
  if (history.isPending) return <p className="catatan" role="status">Memuat pelajaran.</p>;
  if (history.isError) {
    return (
      <p className="catatan">
        Pelajaran pada tanggal ini belum bisa dimuat.{' '}
        <button type="button" className="lnk" onClick={() => history.refetch()}>Coba lagi</button>
      </p>
    );
  }
  if (history.data?.siswa && history.data.siswa.id !== anak.id) {
    return <p className="catatan">{`Rincian per mata pelajaran untuk ${anak.panggil} belum bisa ditampilkan.`}</p>;
  }
  const butir = mapelTanggal(history.data, pilih);
  if (!butir.length) return null;
  return (
    <ul className="lst ls2" aria-label="Kehadiran per mata pelajaran">
      {butir.map((it) => (
        <li key={it.id} className="tanpa-jam">
          <span className="mp">
            {it.mapel}
            {it.catatan && <span className="gu">{it.catatan}</span>}
          </span>
          <span className="tgs">
            <TagHadir kode={it.kode} label={(it.kode === 'tk' && 'Tidak hadir') || (it.kode === 'lain' && it.label) || undefined} />
          </span>
        </li>
      ))}
    </ul>
  );
};
DaftarPelajaran.propTypes = {
  anak: PropTypes.object.isRequired, pilih: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired,
  history: PropTypes.object.isRequired, jadwal: PropTypes.object.isRequired,
};

const Isi = ({ anak, pilih, hariIni, awal, catatan, history, jadwal }) => {
  const hariIniDipilih = pilih === hariIni;
  if (catatan?.kode === 'libur') return <Kosong ikon={IconSun} judul="Libur" teks="Tidak ada kegiatan belajar pada hari ini." />;
  if (!catatan) {
    if (pilih < awal) return <Kosong judul="Di luar semester" teks="Semester ini belum dimulai pada tanggal itu." />;
    if (akhirPekan(pilih)) return <Kosong judul="Akhir pekan" teks="Tidak ada catatan kehadiran pada akhir pekan ini." />;
    if (!hariIniDipilih) return <Kosong judul="Tidak ada catatan" teks="Tidak ada catatan kehadiran pada tanggal ini." />;
  }
  return (
    <>
      {!catatan && <Kosong judul="Belum ada catatan hari ini" teks="Status muncul setelah absen masuk tercatat." />}
      {catatan && (catatan.kode === 'hadir' || catatan.kode === 'telat') && <Jam anak={anak} catatan={catatan} hariIniDipilih={hariIniDipilih} />}
      {catatan && catatan.kode !== 'hadir' && catatan.kode !== 'telat' && <Alasan catatan={catatan} />}
      <DaftarPelajaran anak={anak} pilih={pilih} hariIni={hariIni} history={history} jadwal={jadwal} />
    </>
  );
};
Isi.propTypes = {
  anak: PropTypes.object.isRequired, pilih: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired,
  awal: PropTypes.string.isRequired, catatan: PropTypes.object, history: PropTypes.object.isRequired, jadwal: PropTypes.object.isRequired,
};

const KartuRincian = ({ anak, pilih, hariIni, awal, catatan, history, jadwal, onPilih }) => (
  <section className="kt has-inf" aria-labelledby="h-dd">
    <Info {...PENJELASAN.hari} />
    <div className="kt-h">
      <h2 id="h-dd">{pilih === hariIni ? 'Rincian hari ini' : 'Rincian hari'}</h2>
      {catatan && <TagHadir kode={catatan.kode} label={catatan.label} />}
    </div>
    <NavHari pilih={pilih} awal={awal} hariIni={hariIni} onPilih={onPilih} />
    <div className="dd">
      <Isi anak={anak} pilih={pilih} hariIni={hariIni} awal={awal} catatan={catatan} history={history} jadwal={jadwal} />
    </div>
  </section>
);
KartuRincian.propTypes = {
  anak: PropTypes.object.isRequired, pilih: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired,
  awal: PropTypes.string.isRequired, catatan: PropTypes.object, history: PropTypes.object.isRequired,
  jadwal: PropTypes.object.isRequired, onPilih: PropTypes.func.isRequired,
};

export default KartuRincian;
