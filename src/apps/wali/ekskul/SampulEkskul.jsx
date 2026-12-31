import PropTypes from 'prop-types';
import { IconCheck, IconClock, IconUser, IconUsersGroup } from '@tabler/icons-react';
import { tautanAman } from 'src/apps/wali/prestasi/dataPrestasi';
import { nadaEkskul, teksHari, teksLatihan } from './dataEkskul';

/** Sampul berwarna: lingkaran dan gelombang rancangan, dengan logo ekskul bila ada. */
export const SeniEkskul = ({ logo }) => {
  const url = tautanAman(logo);
  return (
    <span className="ekart" aria-hidden="true">
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
        <circle cx="270" cy="36" r="92" fill="currentColor" opacity=".09" />
        <circle cx="270" cy="36" r="52" fill="currentColor" opacity=".09" />
        <path d="M0 162c56-30 104-30 160-6s104 22 160-12v56H0z" fill="currentColor" opacity=".10" />
        <rect x="22" y="24" width="12" height="12" rx="3" fill="currentColor" opacity=".35" />
        <circle cx="62" cy="60" r="6" fill="currentColor" opacity=".22" />
      </svg>
      <span className="ekik">{url ? <img src={url} alt="" /> : <IconUsersGroup size="100%" stroke={1.35} />}</span>
    </span>
  );
};
SeniEkskul.propTypes = { logo: PropTypes.string };

/** Kartu besar ekskul yang diikuti anak. */
export const KartuDiikuti = ({ ekskul, disetujui, jadwal, pembina, hari, onBuka }) => (
  <button type="button" className={`ekbig tn-${nadaEkskul(ekskul.id)}`} onClick={onBuka}>
    <SeniEkskul logo={ekskul.logo_url} />
    <span className="ekbg-a">
      {disetujui ? (
        <span className="ekcap">
          <IconCheck size={14} stroke={2.2} aria-hidden="true" />
          Terdaftar
        </span>
      ) : (
        <span className="ekcap tunggu">
          <IconClock size={14} stroke={2.2} aria-hidden="true" />
          Menunggu verifikasi
        </span>
      )}
    </span>
    <span className="ekbg-b">
      <b>{ekskul.nama_ekskul}</b>
      <span>
        <IconClock size={16} aria-hidden="true" />
        {teksLatihan(jadwal, hari)}
      </span>
      {pembina.length > 0 && (
        <span>
          <IconUser size={16} aria-hidden="true" />
          {pembina.join(', ')}
        </span>
      )}
    </span>
  </button>
);
KartuDiikuti.propTypes = { ekskul: PropTypes.object.isRequired, disetujui: PropTypes.bool, jadwal: PropTypes.array, pembina: PropTypes.array.isRequired, hari: PropTypes.string, onBuka: PropTypes.func.isRequired };

/** Kartu katalog. `ikut` berisi teks status bila anak terpilih mengikutinya. */
export const KartuJelajah = ({ e, ikut, onBuka }) => (
  <button type="button" className={`ekcv tn-${nadaEkskul(e.id)}`} onClick={onBuka}>
    <span className="ekcv-g"><SeniEkskul logo={e.logo_url} /></span>
    <span className="ekcv-b">
      <b>{e.nama_ekskul}</b>
      <span>{teksHari(e.jadwal)}</span>
      {(ikut || e.prestasi?.length > 0) && <small>{ikut || `${e.prestasi.length} prestasi`}</small>}
    </span>
  </button>
);
KartuJelajah.propTypes = { e: PropTypes.object.isRequired, ikut: PropTypes.string, onBuka: PropTypes.func.isRequired };
