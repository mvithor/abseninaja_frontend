// Riwayat versi satu dokumen menurut rancangan Waka (garis waktu): tiap versi memuat unggahan dan keputusan validasinya.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import DialogWaka from '../../tampilan/DialogWaka.jsx';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import LabelStatus from '../../tampilan/LabelStatus.jsx';
import { KeadaanGagal, KeadaanKosong, Rangka } from '../../tampilan/Keadaan.jsx';
import { pesanGalatFile, unduhFile } from '../../../../components/perangkat-ajar/perangkatAjarApi.js';
import { formatTanggalWaktu, formatUkuranFile, WAKA_API } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';
import axiosInstance from '../../../../utils/axiosInstance.js';
import { peristiwaRiwayat } from './peristiwaRiwayat.js';
import './riwayat.css';

const IKON = { D: 'check', M: 'jam', R: 'revisi', U: 'unggah' };

const RiwayatWaka = ({ dokumenId, sub, namaGuru, timezone, onTutup }) => {
  const [mengunduh, setMengunduh] = useState(null);
  const [galatUnduh, setGalatUnduh] = useState('');
  // Penjaga sinkron per versi: klik ganda sebelum render berikutnya tetap satu unduhan.
  const berjalanRef = useRef(new Set());
  const { data: riwayat, isLoading, isError, refetch, fetchStatus } = useQuery({
    queryKey: ['perangkat-ajar-riwayat', WAKA_API, dokumenId],
    queryFn: async () => {
      const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/dokumen/${dokumenId}/riwayat`);
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
    enabled: Boolean(dokumenId),
  });
  const peristiwa = peristiwaRiwayat(riwayat || []);

  const unduh = async (item, berkas) => {
    const kunci = `${item.versi}-${berkas || 'pdf'}`;
    if (berjalanRef.current.has(kunci)) return;
    berjalanRef.current.add(kunci);
    setMengunduh(kunci);
    setGalatUnduh('');
    const lampiran = berkas ? `&berkas=${berkas}` : '';
    try {
      await unduhFile(
        `${WAKA_API}/perangkat-ajar/dokumen/${dokumenId}/file?versi=${item.versi}${lampiran}`,
        berkas ? item.word.nama : item.nama_file,
      );
    } catch (err) {
      setGalatUnduh(await pesanGalatFile(err, 'File gagal diunduh. Silakan coba lagi.'));
    } finally {
      berjalanRef.current.delete(kunci);
      setMengunduh(null);
    }
  };

  const barisBerkas = (nama, ukuran, label, kunci, onUnduh) => (
    <div className="wte-f">
      <span className="wte-fn">
        <IkonWaka nama="buku" />
        <span>
          <b>{nama || '-'}</b>
          <small>{formatUkuranFile(ukuran)}</small>
        </span>
      </span>
      <button type="button" className="wib" onClick={onUnduh} disabled={mengunduh === kunci} aria-label={label}>
        <IkonWaka nama="unduh" />
      </button>
    </div>
  );

  let isi;
  if (isLoading) {
    isi = (
      <div className="wskl">
        <Rangka />
        <Rangka />
        <span className="vh" role="status">Memuat riwayat</span>
      </div>
    );
  } else if (isError || (fetchStatus === 'paused' && !riwayat)) {
    isi = <KeadaanGagal judul="Riwayat gagal dimuat" pesan="Silakan coba lagi." onUlang={() => refetch()} />;
  } else if (peristiwa.length === 0) {
    isi = <KeadaanKosong judul="Belum ada versi yang diunggah" ikon="buku" />;
  } else {
    isi = (
      <ol className="wtm">
        {peristiwa.map((e) => (
          <li className="wte" key={`${e.versi}-${e.jenis}`}>
            <span className={`wte-n n${e.jenis}`} aria-hidden="true"><IkonWaka nama={IKON[e.jenis]} s={16} w={2} /></span>
            <div className="wte-c">
              <div className="wte-h">
                <b>{e.judul}</b>
                <span className="wte-v">Versi {e.versi}</span>
                {e.terbaru && <span className="wte-v baru">Terbaru</span>}
                {e.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
              </div>
              <p className="wte-m">
                {e.jenis === 'U' && `${namaGuru || '-'} · ${formatTanggalWaktu(e.pada, timezone)}`}
                {e.jenis === 'M' && 'Belum diperiksa oleh Waka Kurikulum'}
                {(e.jenis === 'D' || e.jenis === 'R') && `${e.oleh || '-'} · ${formatTanggalWaktu(e.pada, timezone)}`}
              </p>
              {e.catatan && <p className="wte-q">{e.catatan}</p>}
              {e.jenis === 'U' && barisBerkas(
                e.item.nama_file, e.item.ukuran, `Unduh versi ${e.versi}`, `${e.versi}-pdf`, () => unduh(e.item),
              )}
              {/* Lampiran Word hanya dikirim server yang mendukungnya. */}
              {e.jenis === 'U' && e.item.word && barisBerkas(
                e.item.word.nama, e.item.word.ukuran, `Unduh Word versi ${e.versi}`, `${e.versi}-word`,
                () => unduh(e.item, 'word'),
              )}
            </div>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <DialogWaka
      buka
      garis
      lebar={600}
      judul="Riwayat versi"
      sub={sub}
      onTutup={onTutup}
      kaki={<button type="button" className="dabt lunak wk-tutup" onClick={onTutup}>Tutup</button>}
    >
      {galatUnduh && <p className="werr" role="alert">{galatUnduh}</p>}
      {isi}
    </DialogWaka>
  );
};

RiwayatWaka.propTypes = {
  dokumenId: PropTypes.string.isRequired,
  sub: PropTypes.string.isRequired,
  namaGuru: PropTypes.string,
  timezone: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
};

export default RiwayatWaka;
