import { useEffect, useState } from 'react';
import { ambilPdfUntukPratinjau, pesanGalatFile } from './perangkatAjarApi';
import { KODE_BUKAN_PDF } from './berkasPdf';

// Memuat PDF terlindungi token sebagai object URL untuk <iframe>. Hanya PDF sungguhan (tipe `application/pdf` dan tanda
// `%PDF-`) yang dipasang; berkas lain menghasilkan `kodeGalat: 'BUKAN_PDF'` agar penampil menawarkan unduhan.
// Object URL dicabut saat `aktif` jadi false, file berganti, atau komponen dilepas.
export const usePdfObjectUrl = (fileUrl, aktif = true) => {
  const [objectUrl, setObjectUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [kodeGalat, setKodeGalat] = useState('');
  const [statusGalat, setStatusGalat] = useState(null);

  useEffect(() => {
    if (!aktif || !fileUrl) return undefined;

    let dibatalkan = false;
    let urlDibuat = null;
    setIsLoading(true);
    setError('');
    setKodeGalat('');
    setStatusGalat(null);

    ambilPdfUntukPratinjau(fileUrl)
      .then(({ blob }) => {
        if (dibatalkan) return;
        urlDibuat = URL.createObjectURL(blob);
        setObjectUrl(urlDibuat);
      })
      .catch(async (err) => {
        const bukanPdf = err?.kode === KODE_BUKAN_PDF;
        const pesan = bukanPdf ? err.message : await pesanGalatFile(err, 'File tidak dapat dimuat. Silakan coba lagi.');
        if (dibatalkan) return;
        setError(pesan);
        setKodeGalat(bukanPdf ? KODE_BUKAN_PDF : '');
        setStatusGalat(err?.response?.status ?? null);
      })
      .finally(() => {
        if (!dibatalkan) setIsLoading(false);
      });

    return () => {
      dibatalkan = true;
      if (urlDibuat) URL.revokeObjectURL(urlDibuat);
      setObjectUrl(null);
    };
  }, [aktif, fileUrl]);

  return { objectUrl, isLoading, error, kodeGalat, statusGalat };
};
