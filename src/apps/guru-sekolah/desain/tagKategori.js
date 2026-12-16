// Rupa kategori dokumen pada rancangan: nada tag (ph-tg), ikon, dan kelas sel matriks. Label dari kamus statusGuru.
import { KATEGORI } from '../../../components/perangkat-ajar/statusGuru.js';

export const RUPA = Object.freeze({
  [KATEGORI.DISETUJUI]: { nada: 'm', ikon: 'chk', sel: 'dis', pola: 'var(--m600)' },
  [KATEGORI.MENUNGGU]: { nada: null, ikon: 'clk', sel: 'men', pola: 'var(--m300)' },
  [KATEGORI.PERLU_REVISI]: {
    nada: 'ms', ikon: 'alt', sel: 'per', pola: 'repeating-linear-gradient(135deg,var(--m500) 0 3px,var(--m200) 3px 6px)',
  },
  [KATEGORI.BELUM_UNGGAH]: { nada: null, ikon: 'upl', sel: 'bel', pola: 'var(--gr)' },
  [KATEGORI.TERKUNCI]: { nada: 'ms', ikon: 'lock', sel: 'lock' },
  [KATEGORI.KUNCI_DIBUKA]: { nada: null, ikon: 'upl', sel: 'bel' },
  [KATEGORI.DRAF_BELUM_DIKIRIM]: { nada: null, ikon: 'doc', sel: 'bel' },
  [KATEGORI.DRAF_PERBAIKAN]: { nada: 'ms', ikon: 'alt', sel: 'per' },
});

const LATAR = { ms: 'var(--m100)', m: 'var(--m50)' };
const TEKS = { ms: 'var(--m800)', m: 'var(--m700)' };
export const gayaTag = (nada) => ({ background: LATAR[nada] ?? 'var(--kb)', color: TEKS[nada] ?? 'var(--t7)' });
