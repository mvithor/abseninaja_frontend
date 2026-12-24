// Pop up dokumen arsip (.dlg.wval.ar-dlg): pratinjau PDF, rincian, unduhan, dan riwayat versi. Galat unduhan tampil di
// dalam pop up karena toast disembunyikan selama ada dialog.
import { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Dialog } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import PdfViewer from '../../../components/perangkat-ajar/PdfViewer.jsx';
import { pesanGalatFile, unduhFile } from '../../../components/perangkat-ajar/perangkatAjarApi.js';
import { WAKA_API } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';
import { BAYANGAN_MENU, LATAR_GELAP_DIALOG } from '../../../theme/admin/token.js';
import { VARIABEL } from '../../kepala-sekolah/desain/variabel.js';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import LabelStatus from '../tampilan/LabelStatus.jsx';
import { KeadaanGagal, Rangka } from '../tampilan/Keadaan.jsx';
import { formatUkuran, peristiwaRiwayat, tanggalDokumen } from './aturanArsip.js';
import LembarPdf from './LembarPdf.jsx';
import '../tampilan/waka.css';
import './arsip.css';

const LAYAR_PENUH = '@media (max-width:900px)';
const IKON_RIWAYAT = Object.freeze({ D: 'check', M: 'jam', R: 'revisi', U: 'unggah' });

const BerkasVersi = ({ berkas, label, sibuk, onUnduh }) => (
  <div className="wte-f">
    <span className="wte-fn">
      <IkonWaka nama="buku" />
      <span><b>{berkas.nama}</b><small>{berkas.ukuran}</small></span>
    </span>
    <button type="button" className="wib" aria-label={label} disabled={sibuk} onClick={onUnduh}>
      <IkonWaka nama="unduh" />
    </button>
  </div>
);
BerkasVersi.propTypes = {
  berkas: PropTypes.object.isRequired, label: PropTypes.string.isRequired, sibuk: PropTypes.bool.isRequired,
  onUnduh: PropTypes.func.isRequired,
};

const Riwayat = ({ dokumen, zona, onUnduhVersi, sibuk }) => {
  const { data, isLoading, isError, refetch, fetchStatus } = useQuery({
    queryKey: ['perangkat-ajar-riwayat', WAKA_API, dokumen.dokumen_id],
    queryFn: async () => {
      const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/dokumen/${dokumen.dokumen_id}/riwayat`);
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  if (isLoading) {
    return (
      <div className="wskl">
        <Rangka /><Rangka />
        <span className="vh" role="status">Memuat riwayat versi</span>
      </div>
    );
  }
  // Luring: kueri ditahan tanpa galat, jangan terbaca sebagai "belum ada versi".
  if (isError || (fetchStatus === 'paused' && !data)) return <KeadaanGagal judul="Riwayat gagal dimuat" onUlang={() => refetch()} />;
  const peristiwa = peristiwaRiwayat(data ?? [], dokumen.guru?.nama, zona);
  if (peristiwa.length === 0) return <p className="wte-m">Belum ada versi yang diunggah</p>;
  const banyakVersi = (data?.length ?? 0) > 1;

  return (
    <ol className="wtm">
      {peristiwa.map((p, i) => (
        <li className="wte" key={p.kunci}>
          <span className={`wte-n n${p.rupa}`} aria-hidden="true"><IkonWaka nama={IKON_RIWAYAT[p.rupa]} s={16} w={2} /></span>
          <div className="wte-c">
            <div className="wte-h">
              <b>{p.judul}</b>
              <span className="wte-v">{`Versi ${p.versi}`}</span>
              {i === 0 && banyakVersi && <span className="wte-v baru">Terbaru</span>}
              {p.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
            </div>
            <p className="wte-m">{p.keterangan}</p>
            {p.catatan && <p className="wte-q">{p.catatan}</p>}
            {p.berkas && <BerkasVersi berkas={p.berkas} label={`Unduh versi ${p.versi}`} sibuk={sibuk} onUnduh={() => onUnduhVersi(p.versi, p.berkas.nama)} />}
            {p.word && (
              <BerkasVersi
                berkas={p.word}
                label={`Unduh Word versi ${p.versi}`}
                sibuk={sibuk}
                onUnduh={() => onUnduhVersi(p.versi, p.word.nama, 'word')}
              />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
};

Riwayat.propTypes = {
  dokumen: PropTypes.object.isRequired, zona: PropTypes.string,
  onUnduhVersi: PropTypes.func.isRequired, sibuk: PropTypes.bool.isRequired,
};

const DialogDokumen = ({ dokumen, zona, onTutup }) => {
  const id = useId();
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState('');
  const d = dokumen;
  const label = d.jenis?.label || 'Dokumen';
  const nama = d.jenis?.label_singkat && d.jenis.label_singkat !== label ? `${label} (${d.jenis.label_singkat})` : label;
  const sub = [d.guru?.nama || '-', d.mapel?.nama, d.kelas?.nama].filter(Boolean).join(' · ');
  const urlFile = `${WAKA_API}/perangkat-ajar/dokumen/${d.dokumen_id}/file`;
  const namaFile = d.file?.nama;
  const tanggal = tanggalDokumen(d, zona);
  const word = d.word;
  const pdfnya = [urlFile, namaFile];
  const wordnya = [`${urlFile}?berkas=word`, word?.nama];

  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu unduhan.
  const mengunduhRef = useRef(false);

  // `berkas`: satu atau beberapa [alamat, nama cadangan], diunduh berurutan.
  const unduh = async (...berkas) => {
    if (mengunduhRef.current) return;
    mengunduhRef.current = true;
    setSedang(true);
    setGalat('');
    try {
      for (const [url, cadangan] of berkas) await unduhFile(url, cadangan);
    } catch (err) {
      setGalat(await pesanGalatFile(err, 'File gagal diunduh. Silakan coba lagi.'));
    } finally {
      mengunduhRef.current = false;
      setSedang(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onTutup}
      maxWidth={false}
      aria-labelledby={id}
      slotProps={{
        backdrop: { sx: { backgroundColor: LATAR_GELAP_DIALOG } },
        paper: {
          className: 'ui wk ar-dlg',
          style: VARIABEL,
          sx: {
            m: 0, width: 'calc(100vw - 32px)', maxWidth: 'none', height: 'calc(100dvh - 32px)', maxHeight: 'none',
            display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '20px', boxShadow: BAYANGAN_MENU,
            [LAYAR_PENUH]: { width: '100%', height: '100dvh', borderRadius: 0 },
          },
        },
      }}
    >
      <div className="dlg-h">
        <div>
          <h2 id={id}>{nama}</h2>
          <p>{sub}</p>
        </div>
        <span className="wval-s">
          <LabelStatus status={d.status} />
          {d.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
        </span>
        <button type="button" className="wib" onClick={onTutup} aria-label="Tutup">
          <IkonWaka nama="x" s={20} w={2} />
        </button>
      </div>
      <div className="wval-b">
        <div className="wpv">
          <div className="wpv-t"><span className="wpv-n">{namaFile || nama}</span></div>
          <div className="wpv-s">
            <PdfViewer fileUrl={urlFile} judul={`${nama} · ${sub}`} tampilan="view=FitH&navpanes=0" sx={{ flex: 1, minHeight: 0 }} />
          </div>
        </div>
        <div className="wsd">
          <dl className="wif">
            <dt>Semester</dt><dd>{d.semester?.label || '-'}</dd>
            <dt>NIP</dt><dd>{d.guru?.nip || '-'}</dd>
            <dt>Versi</dt><dd>{`v${d.versi_terakhir}`}</dd>
            <dt>{tanggal.arti}</dt><dd>{tanggal.teks}</dd>
          </dl>
          <section className="ar-bk" aria-labelledby={`${id}-berkas`}>
            <h3 id={`${id}-berkas`}>Berkas</h3>
            <ul>
              <li>
                <LembarPdf />
                <span className="ar-fn">
                  <b>{namaFile || '-'}</b>
                  <small>{`PDF · ${formatUkuran(d.file?.ukuran)}`}</small>
                </span>
                {word && (
                  <button type="button" className="dabt lunak" aria-label="Unduh berkas PDF" disabled={sedang} onClick={() => unduh(pdfnya)}>
                    Unduh
                  </button>
                )}
              </li>
              {word && (
                <li>
                  <LembarPdf word />
                  <span className="ar-fn">
                    <b>{word.nama || '-'}</b>
                    <small>{`Word · ${formatUkuran(word.ukuran)}`}</small>
                  </span>
                  <button type="button" className="dabt lunak" aria-label="Unduh berkas Word" disabled={sedang} onClick={() => unduh(wordnya)}>
                    Unduh
                  </button>
                </li>
              )}
            </ul>
          </section>
          <section className="ar-rw" aria-labelledby={`${id}-riwayat`}>
            <h3 id={`${id}-riwayat`}>Riwayat versi</h3>
            <Riwayat
              dokumen={d}
              zona={zona}
              sibuk={sedang}
              onUnduhVersi={(versi, namaVersi, berkas) => unduh(
                [`${urlFile}?versi=${versi}${berkas ? `&berkas=${berkas}` : ''}`, namaVersi],
              )}
            />
          </section>
          <div className="wsd-f">
            {galat && <p className="ar-galat" role="alert">{galat}</p>}
            <button type="button" className="dabt lunak wk-tutup" onClick={onTutup}>Tutup</button>
            <button
              type="button"
              className="dabt utama"
              disabled={sedang}
              onClick={() => (word ? unduh(pdfnya, wordnya) : unduh(pdfnya))}
            >
              <IkonWaka nama="unduh" />
              {sedang ? 'Mengunduh...' : word ? 'Unduh keduanya' : 'Unduh PDF'}
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

DialogDokumen.propTypes = { dokumen: PropTypes.object.isRequired, zona: PropTypes.string, onTutup: PropTypes.func.isRequired };

export default DialogDokumen;
