// Jadwal sepekan: grid jam × hari (layar lebar) dan daftar per hari yang bisa dibuka (ponsel).
import PropTypes from 'prop-types';
import { IconChevronDown, IconCoffee } from '@tabler/icons-react';
import { formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import TagPelajaran from 'src/apps/wali/kehadiran/TagPelajaran';
import { hariKhusus, susunGrid, tanggalPendek } from './dataJadwal';

const TagHariIni = () => <span className="tg jalan">Hari ini</span>;

const Isi = ({ p }) => (
  <>
    <b>{p.mapel}</b>
    {p.guru && <span className="g">{p.guru}</span>}
    {p.halangan && <span className="g">{p.halangan}</span>}
    {(p.status || p.badge) && <TagPelajaran p={p} />}
  </>
);
Isi.propTypes = { p: PropTypes.object.isRequired };

export const GridPekan = ({ hari, hariIni }) => {
  const { baris, sel } = susunGrid(hari);
  const posisi = (kolom, b, rentang = 1) => ({ gridColumn: kolom + 2, gridRow: `${b + 2} / span ${rentang}` });
  return (
    <div className="wg" style={{ gridTemplateColumns: `128px repeat(${hari.length}, minmax(0, 1fr))` }}>
      {hari.map((h, i) => {
        const khusus = hariKhusus(h.tipeHari);
        return (
          <div key={h.iso} className={`wg-d${h.iso === hariIni ? ' today' : ''}`} style={{ gridColumn: i + 2, gridRow: 1 }} aria-hidden="true">
            <b>{h.nama}</b>
            <span>{tanggalPendek(h.iso)}</span>
            {h.iso === hariIni && <TagHariIni />}
            {khusus && <span className="tg">{khusus}</span>}
          </div>
        );
      })}
      {baris.map((b, i) => (b.jeda ? (
        <div key={b.mulai} className="wb" style={{ gridColumn: '1 / -1', gridRow: i + 2 }}>
          <IconCoffee size={16} stroke={1.8} aria-hidden="true" />
          {b.jeda}
        </div>
      ) : (
        <div key={b.mulai} className="wt" style={{ gridColumn: 1, gridRow: i + 2 }} aria-hidden="true">{b.label}</div>
      )))}
      {sel.map((kolom, i) => (
        <ul key={hari[i].iso} className="wk" role="list" aria-label={formatTanggal(hari[i].iso, { hari: true })}>
          {kolom.map((s) => {
            const td = hari[i].iso === hariIni;
            if (!s.isi.length) {
              return <li key={`k${s.baris}`} className="wc e" style={posisi(i, s.baris)} aria-hidden="true" />;
            }
            const live = s.isi.some((p) => p.badge === 'BERLANGSUNG');
            return (
              <li key={s.isi[0].id} className={`wc${s.isi[0].kbm ? '' : ' jeda'}${td ? ' td' : ''}${live ? ' live' : ''}`} style={posisi(i, s.baris, s.rentang)}>
                {s.isi.map((p) => (
                  <div key={p.id} className="wi">
                    <span className="vh">{p.rentang}</span>
                    <Isi p={p} />
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
};
GridPekan.propTypes = { hari: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired };

const DaftarPelajaran = ({ h }) => {
  if (!h.pelajaran.length) {
    return <p className="catatan">{`Tidak ada pelajaran pada ${formatTanggal(h.iso, { hari: true })}.`}</p>;
  }
  return (
    <ul className="lst ls2 jl" aria-label={`Pelajaran ${formatTanggal(h.iso, { hari: true })}`}>
      {h.pelajaran.map((p) => (p.kbm ? (
        <li key={p.id} className={p.badge === 'BERLANGSUNG' ? 'live' : undefined}>
          <span className="j">{p.rentang}</span>
          <span className="mp">
            {p.mapel}
            {p.guru && <span className="gu">{p.guru}</span>}
            {p.halangan && <span className="gu">{p.halangan}</span>}
          </span>
          <TagPelajaran p={p} />
        </li>
      ) : (
        <li key={p.id} className="brk">
          <span className="j">{p.rentang}</span>
          <span className="mp"><IconCoffee size={16} stroke={1.8} aria-hidden="true" />{p.mapel}</span>
        </li>
      )))}
    </ul>
  );
};
DaftarPelajaran.propTypes = { h: PropTypes.object.isRequired };

const ringkasHari = (h) => {
  const belajar = h.pelajaran.filter((p) => p.kbm);
  const khusus = hariKhusus(h.tipeHari);
  if (!belajar.length) return khusus || 'Tidak ada pelajaran';
  const jam = `${belajar[0].rentang.split(' – ')[0]} – ${belajar.at(-1).rentang.split(' – ')[1]}`;
  return [khusus, `${belajar.length} pelajaran, ${jam}`].filter(Boolean).join(' · ');
};

export const DaftarHari = ({ hari, hariIni }) => (
  <div className="wm">
    {hari.map((h) => (
      <details key={h.iso} className="wd" open={h.iso === hariIni || undefined}>
        <summary>
          <span className="sd">
            <b>{`${h.nama}, ${tanggalPendek(h.iso)}`}</b>
            <small>{ringkasHari(h)}</small>
          </span>
          {h.iso === hariIni && <TagHariIni />}
          <IconChevronDown size={18} stroke={1.8} aria-hidden="true" />
        </summary>
        <DaftarPelajaran h={h} />
      </details>
    ))}
  </div>
);
DaftarHari.propTypes = { hari: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired };
