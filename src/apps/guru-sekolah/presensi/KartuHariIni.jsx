// Kartu "Presensi hari ini" dan "Jam kerja hari ini" (kolom kiri susunan B). Tombol mengikuti `keadaan` dari server;
// keadaan dan pengiriman dari usePresensiDasbor, sama dengan kartu di Dashboard.
import PropTypes from 'prop-types';
import { Jam } from '../dasbor/KartuPresensiDasbor';
import { teksTombolPresensi } from '../dasbor/presensiDasbor';
import { tanggalPanjang } from '../dasbor/ringkasDasbor';
import { tanpaLokasiSekolah } from 'src/apps/presensi-pegawai/aturanPresensi';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import { isiHariIni, jamKerjaHariIni } from './aturanPresensiGuru';

const CATATAN = { ok: { kelas: 'note ok', ikon: 'chk' }, terlambat: { kelas: 'note lt', ikon: 'clk' }, biasa: { kelas: 'note' } };

const KartuHariIni = ({ presensi }) => {
  const { data, zona, fase, hasil, tanpaLokasi, sisaDetik, terkunci, tekan } = presensi;
  const isi = isiHariIni(data, zona);
  return (
    <KartuGuru id="ps-today" kelas="gr-pc" ikon="fp" judul="Presensi hari ini" sub={tanggalPanjang(data.tanggal)}>
      <div className="gr-pr">
        <div className="top">
          <div><small>Sekarang</small><Jam zona={zona} /></div>
          <TagGuru {...isi.tag} />
        </div>
        <ul className="vals">
          {isi.nilai.map((n) => (
            <li key={n.label}><small><IkonGuru nama={n.ikon} s={16} w={1.8} />{n.label}</small><b>{n.isi}</b></li>
          ))}
        </ul>
        <div className="vh" role="status" aria-live="polite">{hasil?.teks ?? ''}</div>
        <div className="act">
          {isi.tombol && (
            <button
              type="button" className={isi.nonaktif ? 'btn-s' : 'btn-p'} onClick={() => tekan(isi.tombol)}
              disabled={terkunci || isi.nonaktif} aria-busy={fase !== null}
            >
              {teksTombolPresensi({ fase, sisaDetik, label: isi.label, tanpaLokasi: tanpaLokasiSekolah(data) })}
            </button>
          )}
          {isi.selesai && <button type="button" className="btn-s" disabled>Selesai</button>}
          {hasil && <p className="note" style={{ color: hasil.jenis === 'galat' ? 'var(--alpa-t)' : 'var(--t9)', fontWeight: 600 }}>{hasil.teks}</p>}
          {tanpaLokasi && <p className="note">{tanpaLokasi}</p>}
          {isi.catatan.map((c) => (
            <p key={c.teks} className={CATATAN[c.jenis].kelas}>
              {CATATAN[c.jenis].ikon && <IkonGuru nama={CATATAN[c.jenis].ikon} s={16} w={2} />}{c.teks}
            </p>
          ))}
        </div>
      </div>
    </KartuGuru>
  );
};
KartuHariIni.propTypes = { presensi: PropTypes.object.isRequired };

export const KartuJamKerja = ({ data }) => {
  const jam = jamKerjaHariIni(data);
  if (!jam) return null;
  return (
    <KartuGuru id="ps-jam" ikon="clk" judul="Jam kerja hari ini" sub={jam.sub}>
      <ul className="ps-jm">
        {jam.baris.map((b) => (
          <li key={b.judul}>
            <TiGuru nama={b.ikon} s={18} />
            <span className="tx"><b>{b.judul}</b><small>{b.ket}</small></span>
            <span className="v">{b.nilai}</span>
          </li>
        ))}
      </ul>
    </KartuGuru>
  );
};
KartuJamKerja.propTypes = { data: PropTypes.object.isRequired };

export default KartuHariIni;
