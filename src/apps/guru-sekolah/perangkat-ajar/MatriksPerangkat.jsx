// Matriks jenis x penugasan (rancangan gpOptB): baris = jenis dokumen dengan tenggat, kolom = penugasan guru, sel = tombol
// keadaan dokumen. Penyaring tidak membuang sel, hanya meredupkannya. Label keadaan dari kamus statusGuru.
import PropTypes from 'prop-types';
import { formatTanggalWaktu, labelPenugasan, sisaWaktuDeadline } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { KATEGORI, LABEL_KATEGORI } from 'src/components/perangkat-ajar/statusGuru';
import IkonGuru from '../desain/IkonGuru';
import { RUPA } from '../desain/tagKategori';
import { tanggalPendek } from './tanggal';
import './perangkat.css';

const keteranganSel = ({ dokumen, kategori }, timezone) => {
  if (kategori === KATEGORI.KUNCI_DIBUKA) return `Sampai ${tanggalPendek(dokumen.kunci_dibuka.sampai, timezone)}`;
  if (dokumen.draf) return `Draf v${dokumen.draf.versi} · ${tanggalPendek(dokumen.draf.diunggah_pada, timezone)}`;
  if (dokumen.versi_terakhir) return `v${dokumen.versi_terakhir} · ${tanggalPendek(dokumen.diunggah_pada, timezone)}`;
  return 'Belum ada berkas';
};

const teksTenggat = (iso, timezone, now) => {
  if (!iso) return 'Tenggat belum diatur';
  const sisa = new Date(iso).getTime() > now.getTime() ? ` (${sisaWaktuDeadline(iso, now)})` : '';
  return `Tenggat ${formatTanggalWaktu(iso, timezone)}${sisa}`;
};

const Legenda = () => (
  <div className="gr-lg gp-lg">
    {[KATEGORI.DISETUJUI, KATEGORI.MENUNGGU, KATEGORI.PERLU_REVISI, KATEGORI.BELUM_UNGGAH].map((k) => (
      <span key={k}><i style={{ background: RUPA[k].pola }} />{LABEL_KATEGORI[k]}</span>
    ))}
    <span><IkonGuru nama="lock" s={14} w={2} />Terkunci (tenggat lewat)</span>
  </div>
);

const MatriksPerangkat = ({ matriks, timezone, now, onBuka }) => (
  <>
    <section className="kt gp-mx" aria-label="Perangkat ajar menurut jenis dan penugasan">
      <div className="gp-mi" style={{ '--kol': matriks.kolom.length }}>
        <div className="gp-mh">
          <span>Jenis dan tenggat</span>
          {matriks.kolom.map((k) => <span key={k.id}><b>{k.judul}</b><small>{k.sub}</small></span>)}
        </div>
        {matriks.baris.map((b) => (
          <div className="gp-mr" key={b.kode}>
            <span className="jn"><b>{b.label}</b><small>{teksTenggat(b.tenggat, timezone, now)}</small></span>
            {b.sel.map((s, i) => {
              if (!s) return <span key={matriks.kolom[i].id} className="gp-nokl" data-l={matriks.kolom[i].judul}>-</span>;
              const rupa = RUPA[s.kategori];
              const nama = `${b.label}, ${labelPenugasan(s.penugasan)}: ${LABEL_KATEGORI[s.kategori]}`;
              return (
                <button
                  key={s.penugasan.id}
                  type="button"
                  className={`gp-cl s-${rupa.sel}${s.cocok ? '' : ' dim'}`}
                  data-l={labelPenugasan(s.penugasan).replace(' · ', ' ')}
                  aria-label={nama}
                  onClick={() => onBuka(s.penugasan, s.dokumen)}
                >
                  <span className="a"><IkonGuru nama={rupa.ikon} s={16} w={2} />{LABEL_KATEGORI[s.kategori]}</span>
                  <small>{keteranganSel(s, timezone)}</small>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
    <Legenda />
  </>
);

MatriksPerangkat.propTypes = {
  matriks: PropTypes.shape({
    kolom: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.any, judul: PropTypes.string, sub: PropTypes.string })).isRequired,
    baris: PropTypes.arrayOf(PropTypes.shape({
      kode: PropTypes.string, label: PropTypes.string, tenggat: PropTypes.string, sel: PropTypes.array,
    })).isRequired,
  }).isRequired,
  timezone: PropTypes.string.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  onBuka: PropTypes.func.isRequired,
};
export default MatriksPerangkat;
