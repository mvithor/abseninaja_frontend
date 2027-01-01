// Tabel per jam (.sx-t) dan susunan kartunya di ponsel. Baris memakai grid supaya kolom status dan aksi tidak pernah
// lebih sempit daripada isinya, dan `content-visibility` bisa dipakai untuk daftar panjang.
import { HURUF_ISI, HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { LEBAR_SEDANG, PONSEL, fokus } from './gayaDasar.js';

// Perbandingan kolom rancangan (12, 19, 24, 15, 11, 19) dengan lebar paling sempit per kolom.
const KOLOM = 'minmax(112px, 12fr) minmax(0, 19fr) minmax(0, 24fr) minmax(176px, 15fr) minmax(64px, 11fr) minmax(232px, 19fr)';
const KOLOM_SEDANG = 'minmax(112px, 12fr) minmax(0, 19fr) minmax(0, 24fr) minmax(172px, 18fr) minmax(64px, 11fr) minmax(224px, 19fr)';

export function gayaTabel(t) {
  const w = t.admin.warna;
  const m = t.admin.merek;
  const garis = `1px solid ${w.garis}`;
  const terpotong = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
  const tepi = (warna) => `inset 3px 0 0 ${warna}`;
  const TEPI = {
    lewat: tepi(t.admin.status.terlambat), berlangsung: tepi(m[500]), nonaktif: tepi(w.garisKontrol),
  };
  return {
    '& .sx-tw': { overflowX: 'auto', [PONSEL]: { overflowX: 'visible' } },
    '& .sx-t': { display: 'block', width: '100%', minWidth: 880, borderCollapse: 'collapse', [PONSEL]: { minWidth: 0 } },
    '& .sx-t thead, & .sx-t tbody, & .sx-t tr': { display: 'block' },
    '& .sx-t th, & .sx-t td': { m: 0, p: 0, textAlign: 'left', fontWeight: 400 },

    '& .sx-t thead tr, & .sx-t tr.sx-r': {
      display: 'grid', gridTemplateColumns: KOLOM, alignItems: 'center', [LEBAR_SEDANG]: { gridTemplateColumns: KOLOM_SEDANG },
    },
    '& .sx-t thead th': {
      display: 'flex', alignItems: 'center', height: 48, p: '0 20px', background: w.kabut, fontFamily: HURUF_ISI,
      fontWeight: 600, fontSize: '14px', lineHeight: 1.4, color: w.tinta700,
    },
    '& .sx-t thead th.sx-n': { justifyContent: 'flex-end' },

    '& .sx-t tr.sx-g th': { display: 'block', p: '24px 20px 14px' },
    '& .sx-t tbody + tbody tr.sx-g th': { pt: '36px' },
    '& .sx-t tbody.sx-bk + tbody tr.sx-g th': { pt: '20px' },
    '& .sx-gh': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' },
    '& .sx-gt': {
      display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
      '& b': { fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '15px', lineHeight: 1.4, color: w.tinta900 },
    },
    '& .sx-jk, & .sx-gn2': { fontSize: '15px', lineHeight: 1.4, color: w.tinta500 },

    '& .sx-t tbody.sx-bk td': { display: 'block', p: '20px 20px 4px' },
    '& .sx-br': {
      display: 'flex', alignItems: 'center', gap: '10px', color: w.tinta500, fontSize: '15px',
      '&::before, &::after': { content: '""', flex: 1, height: '1px', background: w.garis },
      '& svg': { flex: '0 0 16px' },
    },
    '& .sx-tt': { color: w.garisKontrol },

    // Tinggi perkiraan baris di luar layar, supaya ratusan sesi tidak digambar sekaligus.
    // Sel meregang setinggi baris supaya garisnya tetap lurus saat satu nama turun baris.
    '& .sx-t tr.sx-r': { cursor: 'pointer', alignItems: 'stretch', contentVisibility: 'auto', containIntrinsicSize: 'auto 61px' },
    '& .sx-t tr.sx-r td': {
      display: 'flex', alignItems: 'center', minWidth: 0, minHeight: 60, p: '6px 20px', borderTop: garis, fontSize: '14px',
      color: w.tinta900,
    },
    '& .sx-t tr.sx-r:hover td': { background: w.kabut },
    '& .sx-t tr.sx-r td:first-of-type': { boxShadow: 'inset 3px 0 0 transparent' },
    ...Object.fromEntries(Object.entries(TEPI).map(([jenis, bayang]) => (
      [`& .sx-t tr.sx-r-${jenis} td:first-of-type`, { boxShadow: bayang }]
    ))),
    // "Jurnal belum" turun ke bawah status bila kolomnya tidak cukup lebar.
    '& .sx-t tr.sx-r td.sx-st': { flexWrap: 'wrap', alignContent: 'center', gap: '2px 6px' },
    '& .sx-t td.sx-kl b': { fontWeight: 600, ...terpotong },
    '& .sx-potong': { minWidth: 0, ...terpotong },
    // Nama mapel dan guru dibaca utuh; baris yang namanya muat tampil seperti biasa.
    '& .sx-t td.sx-mp .sx-potong, & .sx-t td.sx-gr .sx-potong': { whiteSpace: 'normal', overflowWrap: 'break-word' },
    '& .sx-gc': { display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 },
    // Nama pengganti di bawah nama guru; boleh turun baris supaya semua nama terbaca.
    '& .sx-gn': { display: 'flex', flexDirection: 'column', minWidth: 0 },
    '& .sx-pg': { fontSize: '13px', lineHeight: 1.4, color: w.tinta500, overflowWrap: 'anywhere' },
    '& .sx-av': {
      flex: '0 0 28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28,
      borderRadius: '50%', background: m[100], color: m[800], fontWeight: 600, fontSize: '13px', lineHeight: 1,
    },
    '& .sx-t tr.sx-r td.sx-hd': { justifyContent: 'flex-end', whiteSpace: 'nowrap', '& b': { fontWeight: 600, mr: '4px' } },
    '& .sx-t tr.sx-r td.sx-kosong': { color: w.tinta500, fontSize: '15px' },
    '& .sx-t tr.sx-r td.sx-ak': { justifyContent: 'flex-end', gap: '4px', p: '6px 20px 6px 0', whiteSpace: 'nowrap' },
    '& .sx-ib': {
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 44px', width: 44, height: 44,
      m: 0, p: 0, border: 0, borderRadius: '12px', background: 'transparent', color: w.tinta700,
      '&:hover': { background: w.kabut },
    },
    '& .sx-t tr.sx-mr td': { display: 'block', p: '6px 20px 16px' },

    [PONSEL]: {
      '& .sx-t thead': { display: 'none' },
      '& .sx-t tr.sx-g th, & .sx-t tbody + tbody tr.sx-g th, & .sx-t tbody.sx-bk + tbody tr.sx-g th': { p: '24px 14px 12px' },
      '& .sx-br .sx-tt': { display: 'none' },
      '& .sx-t tr.sx-r': {
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gridTemplateAreas: '"kl st" "mp mp" "gr gr" "hd ak"', gap: '6px 12px',
        p: '16px 14px 16px 17px', borderTop: garis, containIntrinsicSize: 'auto 160px',
      },
      '& .sx-t tr.sx-r td': { minHeight: 0, p: 0, borderTop: 0 },
      '& .sx-t tr.sx-r:hover': { background: w.kabut },
      '& .sx-t tr.sx-r td:first-of-type': { boxShadow: 'none' },
      ...Object.fromEntries(Object.entries(TEPI).flatMap(([jenis, bayang]) => [
        [`& .sx-t tr.sx-r-${jenis}`, { boxShadow: bayang }],
        [`& .sx-t tr.sx-r-${jenis} td:first-of-type`, { boxShadow: 'none' }],
      ])),
      '& .sx-t tr.sx-r td.sx-kl': { gridArea: 'kl' },
      '& .sx-t tr.sx-r td.sx-st': { gridArea: 'st', justifyContent: 'flex-end' },
      '& .sx-t tr.sx-r td.sx-mp': { gridArea: 'mp' },
      '& .sx-t tr.sx-r td.sx-gr': { gridArea: 'gr', mt: '2px' },
      '& .sx-t tr.sx-r td.sx-hd': { gridArea: 'hd', justifyContent: 'flex-start', mt: '8px' },
      '& .sx-t tr.sx-r td.sx-hd.sx-kosong': { display: 'none' },
      '& .sx-t tr.sx-r td.sx-ak': { gridArea: 'ak', p: 0, mt: '8px' },
      // Tombol rincian disembunyikan seperti rancangan, tetapi tetap bisa dicapai pembaca layar dan papan ketik.
      '& .sx-t tr.sx-r .sx-ib:not(:focus-visible)': {
        position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', flexBasis: 'auto',
      },
      '& .sx-t tbody.sx-bk td': { p: '14px 14px 2px' },
      '& .sx-t tr.sx-mr td': { p: '4px 14px 16px' },
    },
    '& .sx-t tr.sx-r .sx-ib:focus-visible': fokus(t),
  };
}
