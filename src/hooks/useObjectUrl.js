import { useEffect, useState } from 'react';

/**
 * Mengelola Object URL untuk sebuah Blob atau File.
 * Selalu mencabut URL lama (`URL.revokeObjectURL`) saat `blob` berubah atau komponen dilepas,
 * dan tidak pernah mengembalikan URL bekas milik `blob` sebelumnya.
 */
export default function useObjectUrl(blob) {
  const [entri, setEntri] = useState({ blob: null, url: null });

  useEffect(() => {
    if (!blob) {
      setEntri({ blob: null, url: null });
      return undefined;
    }

    const objectUrl = URL.createObjectURL(blob);
    setEntri({ blob, url: objectUrl });

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [blob]);

  return entri.blob === blob ? entri.url : null;
}
