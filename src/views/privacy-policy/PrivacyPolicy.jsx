import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Box,
  Container,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { BAGIAN, BERLAKU, JUDUL, PERUSAHAAN } from './isiKebijakan';

// Email, telepon, dan situs menjadi tautan; teksnya tidak diubah.
const TAUTAN = {
  'halo@abseninaja.com': 'mailto:halo@abseninaja.com',
  '+62 895-0631-0124': 'tel:+6289506310124',
  'https://abseninaja.com': 'https://abseninaja.com',
};
const POLA = /(\*\*[^*]+\*\*|halo@abseninaja\.com|\+62 895-0631-0124|https:\/\/abseninaja\.com)/;

/** Teks naskah: `**tebal**` dan alamat kontak. Potongan bernomor ganjil adalah yang cocok dengan pola. */
function teks(isi) {
  return isi.split(POLA).map((potong, i) => {
    if (i % 2 === 0) return potong;
    if (potong.startsWith('**')) return <strong key={i}>{teks(potong.slice(2, -2))}</strong>;
    return <Link key={i} href={TAUTAN[potong]}>{potong}</Link>;
  });
}

const PARAGRAF = { variant: 'body1', sx: { mb: 1.5, lineHeight: 1.65 } };

// Tabel lebih dari dua kolom ditumpuk per baris di ponsel supaya halaman tidak perlu digeser menyamping.
const gayaTumpuk = (theme) => ({
  [theme.breakpoints.down('sm')]: {
    display: 'block',
    // Judul kolom tetap terbaca pembaca layar; di layar tampil sebagai label tiap sel.
    '& thead': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
    '& tbody, & tr, & td': { display: 'block' },
    '& tr': { py: 0.75, borderBottom: `1px solid ${theme.palette.divider}` },
    '& tr:last-child': { borderBottom: 0 },
    '& td': { border: 0, py: 0.5 },
    '& td::before': {
      content: 'attr(data-label)',
      display: 'block',
      fontWeight: 600,
      color: theme.palette.text.secondary,
    },
  },
});

// Peran ditulis eksplisit: mengubah `display` tabel dapat menghilangkan semantik tabel di sebagian peramban.
function Tabel({ kepala, baris, label }) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
      <Table
        size="small"
        role="table"
        aria-labelledby={label}
        sx={[
          { '& th, & td': { verticalAlign: 'top', px: 1.5 } },
          kepala.length > 2 && gayaTumpuk,
        ]}
      >
        <TableHead role="rowgroup">
          <TableRow role="row">
            {kepala.map((judul) => (
              <TableCell key={judul} role="columnheader" sx={{ fontWeight: 600 }}>{teks(judul)}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody role="rowgroup">
          {baris.map((sel) => (
            <TableRow key={sel[0]} role="row">
              {sel.map((isi, i) => (
                <TableCell key={kepala[i]} role="cell" data-label={kepala[i]}>{teks(isi)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function Blok({ blok, bagian }) {
  if (blok.h3) {
    return (
      <Typography id={blok.id} variant="h6" component="h3" sx={{ mt: 2.5, mb: 1, scrollMarginTop: 16 }}>
        {blok.h3}
      </Typography>
    );
  }
  if (blok.tabel) return <Tabel {...blok.tabel} label={bagian} />;
  if (blok.ul || blok.ol) {
    return (
      <Box component={blok.ul ? 'ul' : 'ol'} sx={{ pl: 3, mt: 0, mb: 1.5, '& li': { mb: 0.5 } }}>
        {(blok.ul || blok.ol).map((butir) => (
          <Typography key={butir} component="li" variant="body1" sx={{ lineHeight: 1.65 }}>
            {teks(butir)}
          </Typography>
        ))}
      </Box>
    );
  }
  return <Typography {...PARAGRAF}>{teks(blok.p)}</Typography>;
}

export default function PrivacyPolicy() {
  const { hash } = useLocation();

  // Halaman dimuat lazy: peramban belum menemukan jangkar saat alamat dibuka, jadi digulir sesudah isinya ada.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <Container component="main" maxWidth="md" lang="id" sx={{ py: { xs: 2, md: 6 }, px: { xs: 1.5, sm: 3 } }}>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3, md: 4 }, borderRadius: 3, overflowWrap: 'break-word' }}>
        <Typography variant="h4" component="h1" gutterBottom>{JUDUL}</Typography>
        <Typography {...PARAGRAF}>{teks(PERUSAHAAN)}</Typography>
        <Typography {...PARAGRAF}>{`Berlaku sejak: ${BERLAKU}`}</Typography>

        {BAGIAN.map(({ id, judul, isi }) => (
          <Box component="section" key={id} aria-labelledby={id}>
            <Typography id={id} variant="h5" component="h2" sx={{ mt: 4, mb: 1.5, scrollMarginTop: 16 }}>
              {judul}
            </Typography>
            {isi.map((blok, i) => <Blok key={i} blok={blok} bagian={id} />)}
          </Box>
        ))}
      </Paper>
    </Container>
  );
}
