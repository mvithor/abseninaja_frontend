import PropTypes from 'prop-types';
import {
  Typography,
  TableHead,
  Table,
  TableBody,
  Tooltip,
  TableCell,
  TablePagination,
  TableRow,
  TableFooter,
  IconButton,
  TableContainer,
  Box,
  Paper,
  CircularProgress
} from '@mui/material';
import { IconEdit, IconTrash } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../../../../components/ui/Keadaan.jsx';
import KolomJam from '../../penyusunan-jadwal/KolomJam.jsx';

/** Dua tampilan: `hari` (kolom per hari, rancangan) dan `daftar` (tabel dengan cari, saringan, dan urutan). */
const WaktuTable = ({
  tampilan = 'daftar',
  kolom = null,
  onTambah,
  onUlang,
  waktu,
  page,
  rowsPerPage,
  totalCount,                 
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  handleDelete,
  bisaHapus = true,
  isLoading,
  isError,
  errorMessage,
}) => {
  if (tampilan === 'hari') {
    if (isLoading) return <KeadaanMuat teks="Memuat jam pelajaran" />;
    if (isError) return <KeadaanGagal judul="Jam pelajaran belum dapat dimuat" pesan={errorMessage} onUlang={onUlang} />;
    if (!kolom?.length) {
      return (
        <KeadaanKosong ikon="jam" judul="Belum ada jam pelajaran" teks="Atur jam belajar dan istirahat tiap hari.">
          <button type="button" className="dabt utama" onClick={() => onTambah('')}>Tambah jam</button>
        </KeadaanKosong>
      );
    }
    return <KolomJam hari={kolom} onUbah={handleEdit} onTambah={onTambah} />;
  }

  const baseIndex = rowsPerPage === -1 ? 0 : page * rowsPerPage;

  return (
    <Paper variant='outlined'>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>No</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Jam Mulai</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Jam Selesai</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Kategori</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Hari</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <CircularProgress />
                  </Box>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <Typography color="error" variant="h6">
                      {errorMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (waktu?.length || 0) === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px', textAlign: 'center' }}>
                    <Typography variant="h6">Tidak ada waktu tersedia</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              waktu.map((waktuSekolah, index) => (
                <TableRow key={waktuSekolah.id || index}>
                  <TableCell>
                    <Typography sx={{ fontSize: '1rem' }}>{baseIndex + index + 1}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>{waktuSekolah?.jam_mulai || '-'}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>{waktuSekolah?.jam_selesai || '-'}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>{waktuSekolah?.kategori_waktu || '-'}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>{waktuSekolah?.hari || '-'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <Tooltip title="Edit" placement="bottom">
                        <IconButton onClick={() => handleEdit(waktuSekolah.id)}>
                          <IconEdit width={18} />
                        </IconButton>
                      </Tooltip>
                      {bisaHapus && (
                        <Tooltip title="Hapus" placement="bottom">
                          <IconButton onClick={() => handleDelete(waktuSekolah.id)}>
                            <IconTrash width={18} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>

          <TableFooter>
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                colSpan={6}
                count={totalCount}                 // ← total dari server
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                ActionsComponent={TablePaginationActions}
              />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    </Paper>
  );
};

WaktuTable.propTypes = {
  tampilan: PropTypes.oneOf(['hari', 'daftar']),
  kolom: PropTypes.array,
  onTambah: PropTypes.func,
  onUlang: PropTypes.func,
  waktu: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired, 
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  bisaHapus: PropTypes.bool,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string,
};

export default WaktuTable;
