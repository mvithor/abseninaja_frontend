import { memo } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { IconUserCheck } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatWaktu } from 'src/apps/admin-sekolah/persona-penugasan/penugasan';
import {
  metaStatusMuridTidakDiSekolah,
  teksAlasanMuridBaris,
} from './muridTidakDiSekolah';

const KOLOM = 7;
const UKURAN_HALAMAN = [10, 25, 50, 100];

const PesanTengah = ({ children }) => (
  <TableRow>
    <TableCell colSpan={KOLOM}>
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px', textAlign: 'center', px: 2 }}>
        {children}
      </Box>
    </TableCell>
  </TableRow>
);
PesanTengah.propTypes = { children: PropTypes.node };

const Judul = ({ children, align = 'center' }) => (
  <TableCell align={align}>
    <Typography variant="h6" sx={{ fontSize: '0.95rem' }}>{children}</Typography>
  </TableCell>
);
Judul.propTypes = { children: PropTypes.node, align: PropTypes.string };

const MuridTidakDiSekolahTable = ({
  data,
  total,
  page,
  rowsPerPage,
  adaSaringanAktif = false,
  handleChangePage,
  handleChangeRowsPerPage,
  handleAktifkan,
  timeZone,
  isLoading,
  isError,
  errorMessage,
}) => (
  <Paper variant="outlined">
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <Judul align="left">No</Judul>
            <Judul align="left">Murid</Judul>
            <Judul>Status</Judul>
            <Judul align="left">Alasan &amp; Catatan</Judul>
            <Judul>Kelas Terakhir</Judul>
            <Judul>Tanggal &amp; Pelaku</Judul>
            <Judul>Aksi</Judul>
          </TableRow>
        </TableHead>
        <TableBody>
          {isLoading ? (
            <PesanTengah><CircularProgress /></PesanTengah>
          ) : isError ? (
            <PesanTengah>
              <Typography color="error" variant="body1" fontWeight={600}>
                {errorMessage}
              </Typography>
            </PesanTengah>
          ) : data.length === 0 ? (
            <PesanTengah>
              <Typography variant="body1" color="text.secondary">
                {adaSaringanAktif
                  ? 'Tidak ada murid yang cocok dengan pencarian atau saringan saat ini.'
                  : 'Tidak ada murid berstatus nonaktif sementara atau keluar dari sekolah.'}
              </Typography>
            </PesanTengah>
          ) : (
            data.map((item, index) => {
              const meta = metaStatusMuridTidakDiSekolah(item.status);
              const labelAksi = item.status === 'mutasi_keluar' ? 'Terima kembali' : 'Aktifkan kembali';
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <Typography sx={{ fontSize: '0.95rem' }}>{page * rowsPerPage + index + 1}</Typography>
                  </TableCell>
                  <TableCell align="left">
                    <Typography sx={{ fontSize: '0.95rem', fontWeight: 500 }}>{item.nama || '-'}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {item.nis ? `NISN ${item.nis}` : 'Tanpa NISN'}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      label={meta.label}
                      color={meta.warna}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="left" sx={{ maxWidth: 280 }}>
                    <Typography sx={{ fontSize: '0.95rem' }}>{teksAlasanMuridBaris(item)}</Typography>
                    {item.catatan_nonaktif && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                      >
                        {item.catatan_nonaktif}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '0.95rem' }}>{item.kelas_terakhir || '-'}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '0.95rem' }}>
                      {formatWaktu(item.nonaktif_pada, timeZone)}
                    </Typography>
                    {item.dinonaktifkan_oleh && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        oleh {item.dinonaktifkan_oleh}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title={labelAksi} placement="bottom">
                      <IconButton
                        onClick={() => handleAktifkan(item)}
                        aria-label={`${labelAksi} ${item.nama || 'murid'}`}
                      >
                        <IconUserCheck width={18} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TablePagination
              rowsPerPageOptions={UKURAN_HALAMAN}
              colSpan={KOLOM}
              count={total}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={handleChangePage}
              onRowsPerPageChange={handleChangeRowsPerPage}
              ActionsComponent={TablePaginationActions}
              labelRowsPerPage="Baris per halaman:"
            />
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  </Paper>
);

MuridTidakDiSekolahTable.propTypes = {
  data: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  adaSaringanAktif: PropTypes.bool,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleAktifkan: PropTypes.func.isRequired,
  timeZone: PropTypes.string,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string,
};

export default memo(MuridTidakDiSekolahTable);
