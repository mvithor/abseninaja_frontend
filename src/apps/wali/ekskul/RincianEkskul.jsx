import PropTypes from 'prop-types';
import { IconAward, IconMedal, IconTrophy, IconX } from '@tabler/icons-react';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';
import { label } from 'src/apps/wali/prestasi/dataPrestasi';
import { barisJadwal, medali, nadaEkskul, prestasiPerTahun, teksHari } from './dataEkskul';
import { SeniEkskul } from './SampulEkskul';

const IKON = { piala: IconTrophy, medali: IconMedal, pita: IconAward };
const MAKS_TEMAN = 8;

export const LinimasaPrestasi = ({ daftar = [] }) => (
  <>
    <h3 className="prsub">
      Prestasi ekskul
      {daftar.length > 0 && <span className="ekpr-n">{daftar.length}</span>}
    </h3>
    {daftar.length === 0 && <p className="ekpr-k">Belum ada prestasi tercatat untuk ekskul ini.</p>}
    {prestasiPerTahun(daftar).map(([tahun, isi]) => (
      <div key={tahun}>
        <h4 className="ekpy">{tahun}</h4>
        <ol className="ekpb">
          {isi.map((p) => {
            const { kelas, ikon } = medali(p.peringkat);
            const Ikon = IKON[ikon];
            return (
              <li key={p.id}>
                <time dateTime={p.tanggal || undefined}>{p.tanggal ? formatTanggal(p.tanggal).replace(/ \d{4}$/, '') : ''}</time>
                <i className={kelas}><Ikon size={22} stroke={1.7} aria-hidden="true" /></i>
                <span>
                  <b>{p.nama_prestasi}</b>
                  <em className={kelas}>{[label(p.peringkat), p.tingkat ? `Tingkat ${label(p.tingkat)}` : ''].filter(Boolean).join(' · ')}</em>
                  {p.deskripsi && <p>{p.deskripsi}</p>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    ))}
  </>
);
LinimasaPrestasi.propTypes = { daftar: PropTypes.array };

/** Server baru hanya mengirim jumlahnya (`jumlah_anggota`); server lama mengirim daftar seluruh anggota. */
const anggotaEkskul = (ikut) => {
  const teman = typeof ikut?.jumlah === 'number' ? [] : ikut?.anggota || [];
  return { teman, banyak: ikut?.jumlah ?? teman.length };
};

/** Rincian satu ekskul. `ikut` hanya diisi bila anak terpilih mengikutinya. */
const RincianEkskul = ({ e, ikut, onTutup }) => {
  const { teman, banyak } = anggotaEkskul(ikut);
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      kelas={`prdg ekdg tn-${nadaEkskul(e.id)}`}
      kepala={(id) => (
        <div className="tkv-h ekdh">
          <SeniEkskul logo={e.logo_url} />
          <div className="tx">
            <h2 id={id}>{e.nama_ekskul}</h2>
            <p><span>{teksHari(e.jadwal)}</span></p>
          </div>
          <button type="button" className="ib" aria-label="Tutup" onClick={onTutup}>
            <IconX size={20} aria-hidden="true" />
          </button>
        </div>
      )}
      kaki={<button type="button" className="btn-t" onClick={onTutup}>Tutup</button>}
    >
      {ikut && (
        <div className="prang">
          <AvatarInisial nama={ikut.nama} />
          <span>
            <b>{ikut.nama}</b>
            <small>{ikut.disetujui ? 'Terdaftar di ekskul ini' : 'Menunggu verifikasi sekolah'}</small>
          </span>
        </div>
      )}
      {e.deskripsi && <p className="prdesk">{e.deskripsi}</p>}
      <h3 className="prsub">Jadwal latihan</h3>
      {e.jadwal?.length ? (
        <ul className="ekjm">
          {barisJadwal(e.jadwal).map((j) => (
            <li key={`${j.hari}-${j.jam}`}>
              <b>{j.hari}</b>
              <span>{j.jam}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ekpr-k">Jadwal belum diatur.</p>
      )}
      {(e.pembina?.length > 0 || banyak > 0) && (
        <dl className="prdl">
          {e.pembina?.length > 0 && (
            <div>
              <dt>Pembina</dt>
              <dd>{e.pembina.join(', ')}</dd>
            </div>
          )}
          {banyak > 0 && (
            <div>
              <dt>Anggota</dt>
              <dd>{banyak} murid</dd>
            </div>
          )}
        </dl>
      )}
      {teman.length > 0 && (
        <>
          <h3 className="prsub">Teman satu ekskul</h3>
          <ul className="prlain">
            {teman.slice(0, MAKS_TEMAN).map((m) => (
              <li key={m.id}>
                <AvatarInisial nama={m.nama} />
                <span>{m.nama}</span>
              </li>
            ))}
            {teman.length > MAKS_TEMAN && <li className="lagi">dan {teman.length - MAKS_TEMAN} lainnya</li>}
          </ul>
        </>
      )}
      {e.prestasi && <LinimasaPrestasi daftar={e.prestasi} />}
    </DialogWali>
  );
};
RincianEkskul.propTypes = { e: PropTypes.object.isRequired, ikut: PropTypes.object, onTutup: PropTypes.func.isRequired };

export default RincianEkskul;
