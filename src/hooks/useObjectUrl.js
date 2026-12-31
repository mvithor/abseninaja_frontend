import { useEffect, useState } from 'react';
import { ikatObjectUrl } from '../utils/berkas';

/**
 * Mengelola Object URL untuk sebuah Blob atau File.
 * Selalu mencabut URL lama (`URL.revokeObjectURL`) saat `blob` berubah atau komponen dilepas,
 * dan tidak pernah mengembalikan URL bekas milik `blob` sebelumnya.
 */
export default function useObjectUrl(blob) {
  const [entri, setEntri] = useState({ blob: null, url: null });

  useEffect(
    () => ikatObjectUrl(blob, (url) => setEntri({ blob: url ? blob : null, url })),
    [blob]
  );

  return entri.blob === blob ? entri.url : null;
}
