import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast.js';

/**
 * Meneruskan kabar halaman ke toast. Dipasang DI DALAM HalamanBk, karena penyedia toast ada di sana. Tiap kabar punya
 * nomor `n` sehingga dikirim tepat satu kali.
 */
const KabarToast = ({ kabar }) => {
  const toast = useToast();
  const terkirim = useRef(0);
  useEffect(() => {
    if (!kabar || kabar.n === terkirim.current) return;
    terkirim.current = kabar.n;
    toast({ judul: kabar.judul, teks: kabar.teks, jenis: kabar.jenis });
  }, [kabar, toast]);
  return null;
};

KabarToast.propTypes = {
  kabar: PropTypes.shape({ n: PropTypes.number, judul: PropTypes.string, teks: PropTypes.string, jenis: PropTypes.string }),
};

export default KabarToast;
