import { memo } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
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
import { IconRefresh, IconUserCheck, IconUserX } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatWaktu } from 'src/apps/admin-sekolah/persona-penugasan/penugasan';
import {
  aksiBarisMuridTidakDiSekolah,
  metaStatusMuridTidakDiSekolah,
  teksAlasanMuridBaris,
} from './muridTidakDiSekolah';

const IKON_AKSI = Object.freeze({ ulang: IconRefresh, keluarkan: IconUserX, aktifkan: IconUserCheck });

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

/**
 * `keadaan` berasal dari `keadaanTampilDaftarMuridTidakDiSekolah`: tabel tidak pernah menyatakan "tidak ada murid"
 * saat luring atau saat data saringan baru belum dijawab server.
 */
const MuridTidakDiSekolahTable = ({
  keadaan,
  total,
  page,
  rowsPerPage,
  adaSaringanAktif = false,
  handleChangePage,
  handleChangeRowsPerPage,
  handleAksi,
  timeZone,
}) => (
  <Paper variant="outlined">
    {keadaan.basi && keadaan.pesan && (
      <Alert severity="warning" sx={{ borderRadius: 0 }}>{keadaan.pesan}</Alert>
    )}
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
          {keadaan.jenis === 'memuat' ? (
            <PesanTengah><CircularProgress /></PesanTengah>
          ) : keadaan.jenis === 'luring' ? (
            <PesanTengah>
              <Typography color="warning.main" variant="body1" fontWeight={600}>
                {keadaan.pesan}
              </Typography>
            </PesanTengah>
          ) : keadaan.jenis === 'galat' ? (
            <PesanTengah>
              <Typography color="error" variant="body1" fontWeight={600}>
                {keadaan.pesan}
              </Typography>
            </PesanTengah>
          ) : keadaan.baris.length === 0 ? (
            <PesanTengah>
              <Typography variant="body1" color="text.secondary">
                {adaSaringanAktif
                  ? 'Tidak ada murid yang cocok dengan pencarian atau saringan saat ini.'
                  : 'Tidak ada murid berstatus nonaktif sementara atau keluar dari sekolah.'}
              </Typography>
            </PesanTengah>
          ) : (
            keadaan.baris.map((item, index) => {
              const meta = metaStatusMuridTidakDiSekolah(item.status);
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
                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                      {aksiBarisMuridTidakDiSekolah(item).map((aksi) => {
                        const Ikon = IKON_AKSI[aksi.ikon];
                        return (
                          <Tooltip key={`${aksi.jenis}-${aksi.tindakan ?? ''}`} title={aksi.label} placement="bottom">
                            <IconButton onClick={() => handleAksi(item, aksi)} aria-label={aksi.ariaLabel}>
                              <Ikon width={18} />
                            </IconButton>
                          </Tooltip>
                        );
                      })}
                    </Box>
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
  keadaan: PropTypes.shape({
    jenis: PropTypes.string.isRequired,
    baris: PropTypes.array.isRequired,
    basi: PropTypes.bool,
    pesan: PropTypes.string,
  }).isRequired,
  total: PropTypes.number.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  adaSaringanAktif: PropTypes.bool,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleAksi: PropTypes.func.isRequired,
  timeZone: PropTypes.string,
};

export default memo(MuridTidakDiSekolahTable);
