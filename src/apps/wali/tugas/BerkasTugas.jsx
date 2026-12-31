// Daftar lampiran tugas dan pop up pratinjaunya. Berkas terkontrol diambil dengan token pemantauan (axiosMobile); berkas
// lama dan tautan dibuka langsung dari alamatnya.
import { useEffect, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Dialog } from '@mui/material';
import {
  IconDownload, IconExternalLink, IconEye, IconFileText, IconLink, IconMinus, IconPhoto, IconPlus, IconX,
} from '@tabler/icons-react';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import useObjectUrl from 'src/hooks/useObjectUrl';
import { MEDIA } from 'src/theme/admin/token';
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob, unduhBerkas } from 'src/utils/unduhBerkas';
import { berkasTugas } from './dataTugas';

const IKON_JENIS = { gambar: IconPhoto, pdf: IconFileText, lain: IconFileText, tautan: IconLink };
const PERBESARAN = [75, 100, 125, 150];

/** Menyimpan berkas ke perangkat. Melempar galat bila gagal. */
const unduhLampiran = async (b) => {
  if (b.privat) return unduhBerkas(b.privat, { klien: axiosMobile });
  const respons = await fetch(b.url);
  if (!respons.ok) throw Object.assign(new Error('Unduhan gagal'), { response: { status: respons.status } });
  return picuUnduhBlob(await respons.blob(), b.nama);
};

const useUnduh = (b) => {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const unduh = async () => {
    setSibuk(true);
    setGalat('');
    try {
      await unduhLampiran(b);
    } catch (err) {
      setGalat((await ekstrakGalatUnduh(err)).pesan);
    } finally {
      setSibuk(false);
    }
  };
  return { sibuk, galat, unduh };
};

/** Alamat untuk pratinjau: alamat lama apa adanya, atau object URL dari berkas terkontrol. */
const useSumberPratinjau = (b) => {
  const [hasil, setHasil] = useState({ blob: null, galat: '' });
  const [coba, setCoba] = useState(0);
  const { privat } = b;
  const unduh = privat?.unduh;
  useEffect(() => {
    if (!privat) return undefined;
    const pengontrol = new AbortController();
    setHasil({ blob: null, galat: '' });
    ambilBlobBerkas(privat, { klien: axiosMobile, untukPratinjau: true, signal: pengontrol.signal })
      .then((r) => !pengontrol.signal.aborted && setHasil({ blob: r.blob, galat: '' }))
      .catch(async (err) => {
        const info = await ekstrakGalatUnduh(err);
        if (!pengontrol.signal.aborted && !info.dibatalkan) setHasil({ blob: null, galat: info.pesan });
      });
    return () => pengontrol.abort();
    // `privat` objek baru tiap render; alamatnya yang menentukan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unduh, coba]);
  const objek = useObjectUrl(hasil.blob);
  return { src: privat ? objek : b.url, galat: hasil.galat, ulang: () => setCoba((n) => n + 1) };
};

export const Pratinjau = ({ b, pemilik, onTutup }) => {
  const idJudul = useId();
  const [z, setZ] = useState(100);
  const { src, galat, ulang } = useSumberPratinjau(b);
  const { sibuk, galat: galatUnduh, unduh } = useUnduh(b);
  const K = IKON_JENIS[b.jenis];
  const langkah = (n) => setZ((lama) => PERBESARAN[Math.min(PERBESARAN.length - 1, Math.max(0, PERBESARAN.indexOf(lama) + n))]);

  let isi = <p className="tkv-n" role="status">Memuat pratinjau berkas...</p>;
  if (galat) {
    isi = (
      <div className="kosong" role="alert">
        <span>{galat}</span>
        <button type="button" className="btn" onClick={ulang}>Coba lagi</button>
      </div>
    );
  } else if (src && b.jenis === 'gambar') {
    isi = <div className="tkpgw" style={{ '--z': z / 100 }}><img src={src} alt={b.nama} /></div>;
  } else if (src) {
    isi = <iframe src={src} title={b.nama} />;
  }

  return (
    <Dialog
      open
      onClose={onTutup}
      aria-labelledby={idJudul}
      sx={{ [`@media ${MEDIA.ponsel}`]: { '& .MuiDialog-container': { alignItems: 'flex-end' } } }}
      slotProps={{
        paper: {
          className: 'bw tgs-w',
          sx: {
            ...VARIABEL, m: 0, width: 'min(920px, calc(100vw - 48px))', maxWidth: 'none', height: 'min(840px, calc(100vh - 48px))',
            maxHeight: 'none', borderRadius: '20px', overflow: 'hidden',
            [`@media ${MEDIA.ponsel}`]: { width: '100%', height: '92vh', borderRadius: '12px 12px 0 0' },
          },
        },
      }}
    >
      <div className="tkv-h">
        <span className="fi" aria-hidden="true"><K size={20} stroke={1.8} /></span>
        <div className="tx">
          <h2 id={idJudul} title={b.nama}>{b.nama}</h2>
          <p>{[b.ket, pemilik].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" className="ib" onClick={onTutup} aria-label="Tutup pratinjau"><IconX size={20} aria-hidden="true" /></button>
      </div>
      {b.jenis === 'gambar' && (
        <div className="tkv-bar">
          <span className="pn">Gambar</span>
          <div className="zm">
            <button type="button" className="ib" aria-label="Perkecil" disabled={z <= PERBESARAN[0]} onClick={() => langkah(-1)}><IconMinus size={18} aria-hidden="true" /></button>
            <span aria-live="polite">{`${z}%`}</span>
            <button type="button" className="ib" aria-label="Perbesar" disabled={z >= PERBESARAN.at(-1)} onClick={() => langkah(1)}><IconPlus size={18} aria-hidden="true" /></button>
          </div>
        </div>
      )}
      <div className="tkv-s" tabIndex={0} role="region" aria-label="Isi berkas">{isi}</div>
      {b.jenis === 'pdf' && <p className="tkv-n">Bila pratinjau PDF tidak tampil di ponsel, gunakan tombol Unduh.</p>}
      {galatUnduh && <p className="tkv-n" role="alert">{galatUnduh}</p>}
      <div className="dlg-f">
        <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
        {b.url && <a className="btn" href={b.url} target="_blank" rel="noopener noreferrer"><IconExternalLink size={16} aria-hidden="true" />Buka di tab baru</a>}
        <button type="button" className="btn pri" onClick={unduh} disabled={sibuk}><IconDownload size={16} aria-hidden="true" />{sibuk ? 'Mengunduh...' : 'Unduh'}</button>
      </div>
    </Dialog>
  );
};
Pratinjau.propTypes = { b: PropTypes.object.isRequired, pemilik: PropTypes.string, onTutup: PropTypes.func.isRequired };

export const BarisBerkas = ({ b, onLihat }) => {
  const { sibuk, galat, unduh } = useUnduh(b);
  const K = IKON_JENIS[b.jenis];
  const terbuka = Boolean(b.url || b.privat);
  return (
    <li className="tkfi">
      <span className="fi" aria-hidden="true"><K size={20} stroke={1.8} /></span>
      <span className="fx">
        <b title={b.nama}>{b.nama}</b>
        <small>{terbuka ? b.ket : 'Berkas belum dapat dibuka'}</small>
        {galat && <small className="galat" role="alert">{galat}</small>}
      </span>
      {terbuka && (
        <span className="fa">
          {b.jenis === 'tautan' ? (
            <a className="fb" href={b.url} target="_blank" rel="noopener noreferrer">
              <IconExternalLink size={16} aria-hidden="true" />Buka tautan<span className="vh">{`: ${b.nama}`}</span>
            </a>
          ) : (
            <>
              {b.jenis !== 'lain' && (
                <button type="button" className="fb" onClick={() => onLihat(b)}>
                  <IconEye size={16} aria-hidden="true" />Lihat<span className="vh">{`: ${b.nama}`}</span>
                </button>
              )}
              <button type="button" className="fb" onClick={unduh} disabled={sibuk}>
                <IconDownload size={16} aria-hidden="true" />{sibuk ? 'Mengunduh...' : 'Unduh'}<span className="vh">{`: ${b.nama}`}</span>
              </button>
            </>
          )}
        </span>
      )}
    </li>
  );
};
BarisBerkas.propTypes = { b: PropTypes.object.isRequired, onLihat: PropTypes.func.isRequired };

export const DaftarBerkas = ({ items, pemilik }) => {
  const [lihat, setLihat] = useState(null);
  return (
    <>
      <ul className="fls">{items.map((l) => <BarisBerkas key={l.id} b={berkasTugas(l)} onLihat={setLihat} />)}</ul>
      {lihat && <Pratinjau b={lihat} pemilik={pemilik} onTutup={() => setLihat(null)} />}
    </>
  );
};
DaftarBerkas.propTypes = { items: PropTypes.array.isRequired, pemilik: PropTypes.string };
