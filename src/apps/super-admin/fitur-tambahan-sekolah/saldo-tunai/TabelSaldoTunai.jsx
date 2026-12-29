import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from '@mui/material';
import { formatRupiah } from '../../../admin-kantin/kantin';
import { BATAS_TUNAI, cariMurid, totalSaldo } from './saldoTunai';

const TabelSaldoTunai = ({ murid, sedangDicatat, onCatat }) => {
  const [kata, setKata] = useState('');
  const [halaman, setHalaman] = useState(0);

  const cocok = cariMurid(murid, kata);
  // Daftar dapat menyusut sesudah pencatatan: halaman yang sudah tidak ada mundur ke halaman terakhir.
  const halamanTampil = Math.min(halaman, Math.max(0, Math.ceil(cocok.length / BATAS_TUNAI.PER_HALAMAN) - 1));
  const awal = halamanTampil * BATAS_TUNAI.PER_HALAMAN;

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
        <TableContainer>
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
                  <TableCell colSpan={4} align="center">Tidak ada murid yang cocok dengan pencarian.</TableCell>
                </TableRow>
              )}
              {cocok.slice(awal, awal + BATAS_TUNAI.PER_HALAMAN).map((item) => (
                <TableRow key={item.siswa_id}>
                  <TableCell>{item.nama_siswa || '-'}</TableCell>
                  <TableCell>{item.nis || '-'}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(item.saldo)}</TableCell>
                  <TableCell align="center">
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={sedangDicatat.includes(item.siswa_id)}
                      onClick={() => onCatat(item)}
                    >
                      {sedangDicatat.includes(item.siswa_id) ? 'Sedang dicatat...' : 'Catat pengembalian tunai'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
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
