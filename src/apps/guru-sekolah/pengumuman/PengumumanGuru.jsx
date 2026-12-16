// Isi halaman pengumuman di portal guru, berdesain guru. Data, hook, dan pesan sama dengan tampilan bersama
// (apps/pengumuman), yang tetap dipakai portal wali tanpa perubahan. Isi pengumuman teks polos.
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Pagination } from '@mui/material';
import { aksesTertutup, tidakTersedia } from 'src/apps/pengumuman/dataPengumuman';
import { PESAN_AKSES_DITUTUP, PESAN_BELUM_TERSEDIA, PESAN_RINCIAN_TIDAK_ADA } from 'src/apps/pengumuman/TampilanPengumuman';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { formatWaktu } from 'src/components/wali-mobile/mobileConfig';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';

const Memuat = () => (
  <div className="gr-sk" role="status" aria-label="Memuat pengumuman" aria-busy>
    <span className="sk" style={{ height: 240, borderRadius: 12 }} />
  </div>
);

const GalatGuru = ({ query, pesan404 }) => (
  <section className="kt">
    {aksesTertutup(query.error) ? (
      <div className="kx-ok" role="alert"><span>{tidakTersedia(query.error) ? pesan404 : PESAN_AKSES_DITUTUP}</span></div>
    ) : (
      <GalatKp judul="Pengumuman gagal dimuat." onUlang={() => query.refetch()} />
    )}
  </section>
);
GalatGuru.propTypes = { query: PropTypes.object.isRequired, pesan404: PropTypes.string.isRequired };

export const DaftarGuru = ({ query, halaman, onHalaman, dasar, timeZone }) => {
  if (query.isPending) return <Memuat />;
  if (query.isError && (!query.data || aksesTertutup(query.error))) return <GalatGuru query={query} pesan404={PESAN_BELUM_TERSEDIA} />;
  const { butir, jumlahHalaman } = query.data;
  return (
    <section className="kt" style={query.isPlaceholderData ? { opacity: 0.6 } : undefined}>
      {butir.length === 0 ? (
        <div className="kx-ok">
          <b>{halaman > 1 ? 'Tidak ada pengumuman di halaman ini.' : 'Belum ada pengumuman.'}</b>
        </div>
      ) : (
        <ul className="pl gr-pg">
          {butir.map((b) => (
            <li key={b.id}>
              <RouterLink to={`${dasar}/${encodeURIComponent(b.id)}`} className={b.belumDibaca ? 'gr-pg-baru' : undefined}>
                <span className="gr-pg-jd">
                  <span className="pt">{b.judul}</span>
                  {b.belumDibaca && <TagGuru nada="ms" teks="Belum dibaca" />}
                </span>
                <span className="gr-pg-rk">{b.ringkas}</span>
                <span className="pm">{formatWaktu(b.terkirimAt, timeZone)}</span>
              </RouterLink>
            </li>
          ))}
        </ul>
      )}
      {(jumlahHalaman > 1 || halaman > 1) && (
        <div className="gr-ft gr-pg-nav">
          <Pagination count={jumlahHalaman} page={halaman} onChange={(_, p) => onHalaman(p)} shape="rounded" color="primary" />
        </div>
      )}
    </section>
  );
};
DaftarGuru.propTypes = {
  query: PropTypes.object.isRequired,
  halaman: PropTypes.number.isRequired,
  onHalaman: PropTypes.func.isRequired,
  dasar: PropTypes.string.isRequired,
  timeZone: PropTypes.string,
};

export const RincianGuru = ({ query, timeZone }) => {
  if (query.isPending) return <Memuat />;
  if (query.isError && (!query.data || aksesTertutup(query.error))) return <GalatGuru query={query} pesan404={PESAN_RINCIAN_TIDAK_ADA} />;
  const r = query.data;
  return (
    <article>
      <KartuGuru judul={r.judul} sub={[r.sekolahNama, formatWaktu(r.terkirimAt, timeZone)].filter(Boolean).join(', ')} kelas="gr-pd">
        <p className="gr-isi">{r.isi}</p>
      </KartuGuru>
    </article>
  );
};
RincianGuru.propTypes = { query: PropTypes.object.isRequired, timeZone: PropTypes.string };
