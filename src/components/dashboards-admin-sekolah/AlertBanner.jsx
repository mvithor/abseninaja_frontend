import { useState } from 'react';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';

const AlertBanner = ({ perizinanSiswaCount = 0, perizinanPegawaiCount = 0, mapelBelumDiisiCount = 0 }) => {
  const [dismissed, setDismissed] = useState(false);

  const total = perizinanSiswaCount + perizinanPegawaiCount + mapelBelumDiisiCount;
  if (dismissed || total === 0) return null;

  const parts = [];
  if (perizinanSiswaCount > 0) parts.push(`${perizinanSiswaCount} perizinan murid`);
  if (perizinanPegawaiCount > 0) parts.push(`${perizinanPegawaiCount} perizinan pegawai`);
  if (mapelBelumDiisiCount > 0) parts.push(`${mapelBelumDiisiCount} sesi mapel belum diisi (jam sudah lewat)`);

  // Peringatan menetap sampai admin menutupnya, seperti sebelumnya.
  return (
    <AlertOtomatis severity="warning" durasi={0} tombolTutup onTutup={() => setDismissed(true)} sx={{ mb: 2 }}>
      <strong>{total} hal perlu ditindaklanjuti hari ini:</strong> {parts.join(', ')}
    </AlertOtomatis>
  );
};

export default AlertBanner;
