// Jejak halaman di atas judul, dibaca dari menu samping. Induk menu bukan halaman: kliknya membuka kelompok itu di menu.
import { Fragment } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { styled } from '@mui/material';
import { MEDIA } from '../../theme/admin/token.js';
import { RUTE_GANTI_SANDI, rapikanJalur } from '../../theme/admin/rute.js';
import { jejakMenu } from './jejakMenu.js';

const Jejak = styled('nav')(({ theme }) => ({
  display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', marginBottom: 28,
  fontFamily: theme.typography.fontFamily, fontSize: '0.8125rem', lineHeight: 1.6, color: theme.admin.warna.tinta500,
  '& a, & button': {
    display: 'inline-flex', alignItems: 'center', minHeight: 24, padding: 0, border: 0, background: 'transparent',
    font: 'inherit', color: theme.admin.warna.tinta500, textDecoration: 'none', cursor: 'pointer',
  },
  '& a:hover, & button:hover': { color: theme.admin.merek[600], textDecoration: 'underline' },
  '& a:focus-visible, & button:focus-visible': { outline: `2px solid ${theme.admin.merek[500]}`, outlineOffset: 2 },
  '& i': { fontStyle: 'normal', color: theme.admin.warna.garisKontrol },
  '& b': { fontWeight: 600, color: theme.admin.warna.tinta900 },
  [`@media ${MEDIA.ponsel}`]: { marginBottom: 18 },
  '@media print': { display: 'none' },
}));

// Halaman di luar menu samping: jejaknya hanya nama halamannya.
const LUAR_MENU = Object.freeze({ [RUTE_GANTI_SANDI]: 'Ganti Password' });

const JejakHalaman = ({ menuItems, jalur, onBukaInduk }) => {
  let { simpul, persis } = jejakMenu(menuItems, jalur);
  const luar = rapikanJalur(jalur).toLowerCase();
  if (simpul.length === 0 && Object.hasOwn(LUAR_MENU, luar)) [simpul, persis] = [[{ id: luar, title: LUAR_MENU[luar] }], true];
  if (simpul.length === 0) return null;
  return (
    <Jejak aria-label="Jejak halaman">
      {simpul.map((n, i) => {
        if (i < simpul.length - 1) {
          return (
            <Fragment key={n.id}>
              <button type="button" onClick={() => onBukaInduk(n.id)}>{n.title}</button>
              <i aria-hidden="true">/</i>
            </Fragment>
          );
        }
        // Di subhalaman (tambah, edit, rincian) nama terakhir menjadi tautan kembali ke daftarnya.
        return persis ? <b key={n.id} aria-current="page">{n.title}</b> : <Link key={n.id} to={n.href}>{n.title}</Link>;
      })}
    </Jejak>
  );
};

JejakHalaman.propTypes = {
  menuItems: PropTypes.array.isRequired, jalur: PropTypes.string.isRequired, onBukaInduk: PropTypes.func.isRequired,
};

export default JejakHalaman;
