// Tabel di wadah lebar, daftar bertumpuk di wadah sempit (pola TabelPengumuman), dengan halaman di sisi layar: seluruh
// baris sudah diterima dari satu permintaan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Pagination, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';

export const PER_HALAMAN = 20;

/** `kolom`: { judul, isi(baris), lebar? }. Kolom pertama menjadi judul baris pada tampilan sempit. */
const DaftarResponsif = ({ label, satuan, kolom, baris, kunci, aksi, ambang = 640 }) => {
  const [halaman, setHalaman] = useState(1);
  const jumlahHalaman = Math.max(1, Math.ceil(baris.length / PER_HALAMAN));
  const kini = Math.min(halaman, jumlahHalaman);
  const awal = (kini - 1) * PER_HALAMAN;
  const tampil = baris.slice(awal, awal + PER_HALAMAN);
  const sempit = `@container (max-width: ${ambang}px)`;
  const [utama, ...lain] = kolom;

  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box sx={{ [sempit]: { display: 'none' } }}>
        <Table size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {kolom.map((k) => <TableCell key={k.judul} sx={{ height: 40, px: 1, width: k.lebar }}>{k.judul}</TableCell>)}
              {aksi && <TableCell align="right" sx={{ height: 40, px: 1 }}>Aksi</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {tampil.map((b) => (
              <TableRow key={kunci(b)} sx={{ '& td': { px: 1, py: 1.5, verticalAlign: 'top', overflowWrap: 'anywhere' } }}>
                {kolom.map((k) => <TableCell key={k.judul}>{k.isi(b)}</TableCell>)}
                {aksi && <TableCell align="right">{aksi(b) ?? '-'}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      <Box component="ul" aria-label={label} sx={{ display: 'none', listStyle: 'none', m: 0, p: 0, [sempit]: { display: 'block' } }}>
        {tampil.map((b, i) => (
          // CSS global membulatkan setiap .MuiBox-root: tanpa borderRadius 0 garis pemisah ikut melengkung.
          <Box component="li" key={kunci(b)} sx={{ py: 1.5, borderTop: i ? '1px solid' : 0, borderColor: 'divider', borderRadius: 0, overflowWrap: 'anywhere' }}>
            {utama.isi(b)}
            {lain.map((k) => (
              <Box key={k.judul} sx={{ mt: 1 }}>
                <Typography variant="caption" component="p" color="textSecondary">{k.judul}</Typography>
                {k.isi(b)}
              </Box>
            ))}
            {Boolean(aksi?.(b)) && <Box sx={{ mt: 1.5 }}>{aksi(b)}</Box>}
          </Box>
        ))}
      </Box>

      {jumlahHalaman > 1 && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, pt: 2 }}>
          <Typography variant="body2" color="textSecondary">
            {`${awal + 1} sampai ${awal + tampil.length} dari ${baris.length} ${satuan}`}
          </Typography>
          <Pagination count={jumlahHalaman} page={kini} onChange={(_, p) => setHalaman(p)} shape="rounded" color="primary" siblingCount={0} />
        </Box>
      )}
    </Box>
  );
};

DaftarResponsif.propTypes = {
  label: PropTypes.string.isRequired,
  satuan: PropTypes.string.isRequired,
  kolom: PropTypes.arrayOf(PropTypes.shape({
    judul: PropTypes.string.isRequired, isi: PropTypes.func.isRequired, lebar: PropTypes.string,
  })).isRequired,
  baris: PropTypes.arrayOf(PropTypes.object).isRequired,
  kunci: PropTypes.func.isRequired,
  aksi: PropTypes.func,
  ambang: PropTypes.number,
};

export default DaftarResponsif;
