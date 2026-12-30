import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from '@mui/material';
import { formatRupiah } from '../../../admin-kantin/kantin';
import { BATAS_TUNAI, cariMurid, totalSaldo } from './saldoTunai';

const TombolCatat = ({ item, sedangDicatat, onCatat, ...lain }) => (
  <Button size="small" variant="outlined" disabled={sedangDicatat} onClick={() => onCatat(item)} {...lain}>
    {sedangDicatat ? 'Sedang dicatat...' : 'Catat pengembalian tunai'}
  </Button>
);

TombolCatat.propTypes = {
  item: PropTypes.object.isRequired,
  sedangDicatat: PropTypes.bool.isRequired,
  onCatat: PropTypes.func.isRequired,
};

const TIDAK_COCOK = 'Tidak ada murid yang cocok dengan pencarian.';

const TabelSaldoTunai = ({ murid, sedangDicatat, onCatat }) => {
  const [kata, setKata] = useState('');
  const [halaman, setHalaman] = useState(0);

  const cocok = cariMurid(murid, kata);
  // Daftar dapat menyusut sesudah pencatatan: halaman yang sudah tidak ada mundur ke halaman terakhir.
  const halamanTampil = Math.min(halaman, Math.max(0, Math.ceil(cocok.length / BATAS_TUNAI.PER_HALAMAN) - 1));
  const awal = halamanTampil * BATAS_TUNAI.PER_HALAMAN;
  const tampil = cocok.slice(awal, awal + BATAS_TUNAI.PER_HALAMAN);

  return (
    <>
      <Typography sx={{ mb: 2 }}>
        Jumlah murid: <strong>{murid.length.toLocaleString('id-ID')}</strong>. Total saldo: <strong>{formatRupiah(totalSaldo(murid))}</strong>.
      </Typography>
      <TextField
        label="Cari nama atau NISN"
        size="small"
        value={kata}
        onChange={(e) => {
          setKata(e.target.value);
          setHalaman(0);
        }}
        sx={{ mb: 2, width: { xs: '100%', sm: 320 } }}
      />
      <Paper variant="outlined">
        {/* Layar lebar: tabel */}
        <TableContainer sx={{ display: { xs: 'none', sm: 'block' } }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Nama</TableCell>
                <TableCell>NISN</TableCell>
                <TableCell align="right">Saldo</TableCell>
                <TableCell align="center">Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cocok.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">{TIDAK_COCOK}</TableCell>
                </TableRow>
              )}
              {tampil.map((item) => (
                <TableRow key={item.siswa_id}>
                  <TableCell>{item.nama_siswa || '-'}</TableCell>
                  <TableCell>{item.nis || '-'}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(item.saldo)}</TableCell>
                  <TableCell align="center">
                    <TombolCatat item={item} sedangDicatat={sedangDicatat.includes(item.siswa_id)} onCatat={onCatat} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Layar sempit: satu baris bertumpuk per murid, supaya tombolnya terlihat tanpa menggeser */}
        {/* borderRadius 0: tema memberi radius ke setiap .MuiBox-root, yang membuat garis pemisah melengkung. */}
        <Box component="ul" sx={{ display: { xs: 'block', sm: 'none' }, listStyle: 'none', m: 0, p: 0, borderRadius: 0 }}>
          {cocok.length === 0 && <Box component="li" sx={{ p: 2, textAlign: 'center' }}>{TIDAK_COCOK}</Box>}
          {tampil.map((item) => (
            <Box component="li" key={item.siswa_id} sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
              <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.nama_siswa || '-'}</Typography>
              <Typography variant="body2">NISN: {item.nis || '-'}</Typography>
              <Typography variant="body2">Saldo: <strong>{formatRupiah(item.saldo)}</strong></Typography>
              <TombolCatat
                item={item}
                sedangDicatat={sedangDicatat.includes(item.siswa_id)}
                onCatat={onCatat}
                fullWidth
                sx={{ mt: 1, whiteSpace: 'nowrap' }}
              />
            </Box>
          ))}
        </Box>
        <TablePagination
          component="div"
          rowsPerPageOptions={[BATAS_TUNAI.PER_HALAMAN]}
          rowsPerPage={BATAS_TUNAI.PER_HALAMAN}
          count={cocok.length}
          page={halamanTampil}
          onPageChange={(_e, tujuan) => setHalaman(tujuan)}
        />
      </Paper>
    </>
  );
};

TabelSaldoTunai.propTypes = {
  murid: PropTypes.array.isRequired,
  sedangDicatat: PropTypes.arrayOf(PropTypes.string).isRequired,
  onCatat: PropTypes.func.isRequired,
};

export default TabelSaldoTunai;
