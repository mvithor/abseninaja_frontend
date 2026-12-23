import { HURUF_ISI, warnaDesain } from 'src/apps/wali/pantau/warna';

/** Tombol rancangan: `utama` terisi, `lunak` berlatar merek muda, `polos` tanpa latar. */
export const gayaTombol = (jenis) => (theme) => {
  const w = warnaDesain(theme);
  const warna = {
    utama: { bgcolor: w.merek, color: '#fff', '&:hover': { bgcolor: 'primary.dark', color: '#fff' } },
    lunak: { bgcolor: w.merek100, color: w.merekTeks, '&:hover': { bgcolor: w.merek100, color: w.merekTeks } },
    polos: { bgcolor: 'transparent', color: w.teksKuat, '&:hover': { bgcolor: w.kabut, color: w.teksKuat } },
  }[jenis];
  return { minHeight: 44, minWidth: jenis === 'polos' ? 88 : 120, px: '16px', borderRadius: '12px', fontFamily: HURUF_ISI, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', ...warna };
};

export const gayaIsian = (theme) => {
  const w = warnaDesain(theme);
  return {
    width: '100%', boxSizing: 'border-box', height: 48, px: '12px', border: `1px solid ${w.garisKontrol}`, borderRadius: '12px',
    bgcolor: w.kertas, color: w.teks, fontFamily: HURUF_ISI, fontSize: 15, lineHeight: 1.5,
    '&:focus': { outline: `2px solid ${w.merek}`, outlineOffset: 1, borderColor: w.merek },
    '&[aria-invalid="true"]': { borderColor: w.galatTeks },
  };
};

export const gayaKisiIsian = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: '18px', sm: '20px 16px' }, alignItems: 'start' };
