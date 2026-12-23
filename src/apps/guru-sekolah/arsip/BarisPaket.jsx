// Satu paket perangkat ajar (rancangan gaRowP): per semester, mapel, dan kelas, dengan daftar dokumen yang dapat dibuka.
// Tiap dokumen membawa status (kamus bersama), versi, ukuran, unduhan PDF dan Word, serta lihat PDF lewat nama dokumen.
// Kotak centang dan "Unduh semua (ZIP)" hanya pada paket yang punya dokumen terkirim, bila `zip` diberikan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';
import TagGuru from '../desain/TagGuru';
import { ringkasPaket } from './arsipGuru';
import { idZip } from './arsipZip';
import {
  formatTersedia, kunciUnduhPerangkat, sasaranDokumen, tampilanStatusArsip, ukuranTerbaca,
} from './arsipPerangkat';

// "PDF 209 KB"; ukuran yang tidak terbaca tidak meninggalkan label format yang menggantung.
const teksUkuran = (dokumen, format) => {
  const besar = ukuranTerbaca(dokumen[format.kunci]);
  return besar ? `${format.label} ${besar}` : null;
};

const BarisDokumen = ({ dokumen, berjalan = null, onUnduh, onLihat }) => {
  const format = formatTersedia(dokumen);
  const status = tampilanStatusArsip(dokumen.status);
  const sasaran = sasaranDokumen(dokumen);
  const rincian = [
    dokumen.versi ? `Versi ${dokumen.versi}` : 'Belum ada versi terkirim',
    ...format.map((f) => teksUkuran(dokumen, f)),
  ].filter(Boolean).join(' · ');

  return (
    <li>
      <span className="nm">
        {format.some((f) => f.kunci === 'pdf') ? (
          <button type="button" className="ga-lihat" title="Lihat PDF" aria-label={`Lihat PDF ${sasaran}`} onClick={() => onLihat(dokumen)}>
            {dokumen.jenis}<IkonGuru nama="eye" s={16} w={1.8} />
          </button>
        ) : <span>{dokumen.jenis}</span>}
        {status && <TagGuru nada={status.nada} ikon={status.ikon} teks={status.teks} />}
        <small>{rincian}</small>
      </span>
      <span className="ga-ac">
        {format.map((f) => {
          // Yang berjalan tidak di-`disabled` supaya fokus papan ketik tetap; klik ulang ditolak di hook.
          const sedang = berjalan === kunciUnduhPerangkat(dokumen, f.kunci);
          return (
            <button
              key={f.kunci}
              type="button"
              className="ga-mn"
              data-unduh={f.kunci}
              title={teksUkuran(dokumen, f)?.replace(' ', ', ') ?? f.label}
              aria-label={`${sedang ? 'Mengunduh' : 'Unduh'} ${f.label} ${sasaran}`}
              aria-disabled={sedang || undefined}
              disabled={Boolean(berjalan) && !sedang}
              onClick={() => onUnduh(dokumen, f.kunci)}
            >
              {sedang ? <span className="spin" aria-hidden="true" /> : <IkonGuru nama="dl" s={16} w={2} />}
              {f.label}
            </button>
          );
        })}
        {format.length === 0 && <span className="ga-nihil">Belum ada berkas</span>}
      </span>
    </li>
  );
};

BarisDokumen.propTypes = {
  dokumen: PropTypes.shape({
    dokumen_id: PropTypes.string.isRequired, jenis: PropTypes.string.isRequired, status: PropTypes.string,
    versi: PropTypes.number,
  }).isRequired,
  berjalan: PropTypes.string,
  onUnduh: PropTypes.func,
  onLihat: PropTypes.func,
};

const BarisPaket = ({ paket, jumlahJenis, berjalan = null, onUnduh, onLihat, zip = null }) => {
  const [buka, setBuka] = useState(false);
  const idSub = `sub-${paket.kunci}`;
  const bisaZip = Boolean(zip) && idZip(paket).length > 0;
  const zipBerjalan = bisaZip && zip.berjalan === `zip:${paket.kunci}`;
  return (
    <li className={`ga-lr pk${buka ? ' open' : ''}`}>
      {zip && (bisaZip ? (
        <label className="ga-ck">
          <input
            type="checkbox"
            checked={Boolean(zip.pilihan[paket.kunci])}
            aria-label={`Pilih perangkat ajar ${paket.siapa}`}
            onChange={(e) => zip.onPilih(paket, e.target.checked)}
          />
        </label>
      ) : <span className="ga-ck0" />)}
      <TiGuru nama="doc" />
      <span className="tx"><b>{paket.judul}</b><small>{ringkasPaket(paket, jumlahJenis)}</small></span>
      <span className="ga-ac">
        <button
          type="button"
          className="ib"
          aria-expanded={buka}
          aria-controls={idSub}
          title={buka ? 'Sembunyikan dokumen' : 'Lihat dokumen'}
          aria-label={`${buka ? 'Sembunyikan' : 'Lihat'} dokumen perangkat ajar ${paket.siapa}`}
          onClick={() => setBuka((b) => !b)}
        >
          <IkonGuru nama="cd" s={20} w={2} />
        </button>
        {bisaZip && (
          <button
            type="button"
            className="ib"
            title="Unduh semua (ZIP)"
            aria-label={`Unduh semua perangkat ajar ${paket.siapa} (ZIP)`}
            aria-disabled={zipBerjalan || undefined}
            disabled={zip.dikunci && !zipBerjalan}
            onClick={() => zip.onUnduh(paket)}
          >
            {zipBerjalan ? <span className="spin" aria-hidden="true" /> : <IkonGuru nama="dl" s={20} w={1.8} />}
          </button>
        )}
      </span>
      {buka && (
        <ul className="ga-sub" id={idSub}>
          {paket.dokumen.map((d) => (
            <BarisDokumen key={d.dokumen_id} dokumen={d} berjalan={berjalan} onUnduh={onUnduh} onLihat={onLihat} />
          ))}
        </ul>
      )}
    </li>
  );
};

BarisPaket.propTypes = {
  paket: PropTypes.shape({
    kunci: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, siapa: PropTypes.string.isRequired,
    jumlahWord: PropTypes.number.isRequired, dokumen: PropTypes.array.isRequired,
  }).isRequired,
  jumlahJenis: PropTypes.number,
  berjalan: PropTypes.string,
  onUnduh: PropTypes.func,
  onLihat: PropTypes.func,
  zip: PropTypes.shape({
    pilihan: PropTypes.object.isRequired, onPilih: PropTypes.func.isRequired, onUnduh: PropTypes.func.isRequired,
    berjalan: PropTypes.string, dikunci: PropTypes.bool,
  }),
};

export default BarisPaket;
