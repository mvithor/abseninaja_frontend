import PropTypes from 'prop-types';
import {
  Box, Button, Chip, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer, TableFooter, TableHead,
  TablePagination, TableRow, Typography,
} from '@mui/material';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatWaktu } from 'src/apps/admin-sekolah/persona-penugasan/penugasan';
import { metaStatus, PILIHAN_BARIS, teksHasil } from '../salinSas.js';

const JUDUL_KOLOM = ['No', 'Kelas dan mapel', 'Guru lama', 'Guru baru', 'Jumlah nilai', 'Diminta', 'Status', 'Aksi'];
const KOLOM = JUDUL_KOLOM.length;

const Teks = ({ children }) => <Typography sx={{ fontSize: '1rem' }}>{children}</Typography>;

Teks.propTypes = { children: PropTypes.node };

const Kecil = ({ children }) => (
  <Typography variant="caption" color="text.secondary" display="block">{children}</Typography>
);

Kecil.propTypes = { children: PropTypes.node };

const PesanTengah = ({ children }) => (
  <TableRow>
    <TableCell colSpan={KOLOM}>
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px', textAlign: 'center' }}>
        {children}
      </Box>
    </TableCell>
  </TableRow>
);

PesanTengah.propTypes = { children: PropTypes.node };

const Keputusan = ({ item, timeZone }) => {
  const hasil = teksHasil(item.hasil);
  return (
    <>
      {item.diputus_pada && (
        <Kecil>{formatWaktu(item.diputus_pada, timeZone)} oleh {item.diputus_oleh || '-'}</Kecil>
      )}
      {item.alasan_tolak && <Kecil>Alasan: {item.alasan_tolak}</Kecil>}
      {hasil && <Kecil>Hasil: {hasil}</Kecil>}
    </>
  );
};

Keputusan.propTypes = { item: PropTypes.object.isRequired, timeZone: PropTypes.string };

const SalinSasTable = ({
  daftar, total, page, rowsPerPage, onPageChange, onRowsPerPageChange, onSetujui, onTolak, timeZone, isLoading, kosong,
}) => (
  <Paper variant="outlined">
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {JUDUL_KOLOM.map((judul) => (
              <TableCell key={judul} align={judul === 'No' ? 'left' : 'center'}>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>{judul}</Typography>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {isLoading && <PesanTengah><CircularProgress aria-label="Memuat permintaan" /></PesanTengah>}
          {!isLoading && daftar.length === 0 && (
            <PesanTengah><Typography variant="h6">{kosong}</Typography></PesanTengah>
          )}
          {!isLoading && daftar.map((item, index) => {
            const status = metaStatus(item.status);
            return (
              <TableRow key={item.id}>
                <TableCell><Teks>{page * rowsPerPage + index + 1}</Teks></TableCell>
                <TableCell align="center">
                  <Teks>{item.kelas}</Teks>
                  <Kecil>{item.mapel}</Kecil>
                </TableCell>
                <TableCell align="center"><Teks>{item.guru_lama || '-'}</Teks></TableCell>
                <TableCell align="center"><Teks>{item.guru_baru}</Teks></TableCell>
                <TableCell align="center"><Teks>{item.jumlah_nilai}</Teks></TableCell>
                <TableCell align="center"><Teks>{formatWaktu(item.diminta_pada, timeZone)}</Teks></TableCell>
                <TableCell align="center">
                  <Chip
                    label={status.label}
                    sx={{ borderRadius: '8px', backgroundColor: status.bg, color: status.color, fontWeight: 600 }}
                  />
                  <Keputusan item={item} timeZone={timeZone} />
                </TableCell>
                <TableCell align="center">
                  {item.status === 'MENUNGGU' ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                      <Button size="small" variant="contained" onClick={() => onSetujui(item)}>Setujui</Button>
                      <Button size="small" variant="outlined" color="error" onClick={() => onTolak(item)}>Tolak</Button>
                    </Box>
                  ) : (
                    <Typography color="text.secondary">-</Typography>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TablePagination
              rowsPerPageOptions={PILIHAN_BARIS}
              colSpan={KOLOM}
              count={total}
              rowsPerPage={rowsPerPage}
              // Halaman yang baru habis sesudah keputusan dijepit sampai induk mundur.
              page={Math.min(page, Math.max(0, Math.ceil(total / rowsPerPage) - 1))}
              onPageChange={onPageChange}
              onRowsPerPageChange={onRowsPerPageChange}
              ActionsComponent={TablePaginationActions}
            />
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  </Paper>
);

SalinSasTable.propTypes = {
  daftar: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onRowsPerPageChange: PropTypes.func.isRequired,
  onSetujui: PropTypes.func.isRequired,
  onTolak: PropTypes.func.isRequired,
  timeZone: PropTypes.string,
  isLoading: PropTypes.bool.isRequired,
  kosong: PropTypes.string.isRequired,
};

export default SalinSasTable;
