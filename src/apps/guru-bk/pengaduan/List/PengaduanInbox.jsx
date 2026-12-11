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
import { IconAlertOctagon, IconEye, IconInbox, IconMessage, IconUser } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { metaStatusPengaduan, metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';

const KOLOM = [
  { judul: 'No', rata: 'left' },
  { judul: 'Masuk', rata: 'left' },
  { judul: 'Pengaduan', rata: 'left' },
  { judul: 'Urgensi', rata: 'center' },
  { judul: 'Status', rata: 'center' },
  { judul: 'Penanggung Jawab', rata: 'left' },
  { judul: 'Pesan', rata: 'center' },
  { judul: 'Aksi', rata: 'center' },
];

const potongDuaBaris = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

// Kotak masuk pengaduan dalam bentuk tabel (urutan dari server: aktif paling mendesak dulu).
// Darurat ditandai garis kiri tebal + ikon + chip terisi, bukan warna saja. Identitas pelapor tidak pernah ada.
const PengaduanInbox = ({
  rows,
  timezone,
  page,
  rowsPerPage,
  totalCount,
  handleChangePage,
  handleChangeRowsPerPage,
  isLoading,
  isError,
  errorMessage,
  emptyMessage,
  onBuka,
}) => {
  const baseIndex = rowsPerPage === -1 ? 0 : page * rowsPerPage;

  const barisInfo = (children) => (
    <TableRow>
      <TableCell colSpan={KOLOM.length}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100px', textAlign: 'center', gap: 1.5 }}>
          {children}
        </Box>
      </TableCell>
    </TableRow>
  );

  return (
    <Paper variant="outlined">
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              {KOLOM.map((k) => (
                <TableCell key={k.judul} align={k.rata}>
                  <Typography variant="h6" sx={{ fontSize: '1rem', whiteSpace: 'nowrap' }}>{k.judul}</Typography>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading
              ? barisInfo(<CircularProgress />)
              : isError
                ? barisInfo(<Typography color="error" variant="h6">{errorMessage}</Typography>)
                : rows.length === 0
                  ? barisInfo(
                      <>
                        <IconInbox size={40} color="#94A3B8" />
                        <Typography variant="h6" sx={{ maxWidth: 480 }}>{emptyMessage}</Typography>
                      </>,
                    )
                  : rows.map((p, index) => {
                      const urgensi = metaUrgensi(p.urgensi?.kode);
                      const status = metaStatusPengaduan(p.status?.kode);
                      const darurat = p.urgensi?.kode === 'darurat';
                      const baru = p.status?.kode === 'baru';
                      return (
                        <TableRow
                          key={p.id}
                          hover
                          onClick={() => onBuka(p)}
                          sx={{
                            cursor: 'pointer',
                            // Garis kiri: darurat (merah) > baru (primer). Tambahan bagi chip, bukan satu-satunya penanda.
                            '& > td:first-of-type': {
                              boxShadow: (theme) =>
                                darurat
                                  ? `inset 4px 0 0 ${theme.palette.error.strong}`
                                  : baru
                                    ? `inset 4px 0 0 ${theme.palette.primary.main}`
                                    : 'none',
                            },
                          }}
                        >
                          <TableCell>
                            <Typography sx={{ fontSize: '1rem' }}>{baseIndex + index + 1}</Typography>
                          </TableCell>

                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            <Typography variant="body1" fontWeight={baru ? 700 : 600}>{waktuRelatif(p.dibuat_pada)}</Typography>
                            <Typography variant="body2" color="text.secondary">{formatTanggalWaktu(p.dibuat_pada, timezone)}</Typography>
                          </TableCell>

                          <TableCell sx={{ minWidth: 280, maxWidth: 420 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                              {darurat && (
                                <Box component="span" aria-hidden sx={{ display: 'inline-flex', color: 'error.dark' }}>
                                  <IconAlertOctagon size={18} />
                                </Box>
                              )}
                              <Typography variant="body1" fontWeight={baru ? 700 : 600}>{p.kategori?.label}</Typography>
                            </Box>
                            <Typography variant="body2" color="text.secondary" sx={{ ...potongDuaBaris, mt: 0.25 }}>
                              {p.cuplikan}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                              {p.kode_tiket}
                              {p.tingkat ? ` · Tingkat ${p.tingkat}` : ''}
                            </Typography>
                          </TableCell>

                          <TableCell align="center">
                            <Chip
                              size="small"
                              label={urgensi.label}
                              color={urgensi.color}
                              variant={darurat ? 'filled' : 'outlined'}
                              icon={darurat ? <IconAlertOctagon size={15} /> : undefined}
                            />
                          </TableCell>

                          <TableCell align="center">
                            <Chip size="small" label={status.label} color={status.color} variant="outlined" />
                          </TableCell>

                          <TableCell sx={{ minWidth: 160 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.primary' }}>
                              {/* Teks peringatan memakai warna teks tema; penanda warna cukup di ikon. */}
                              <Box component="span" sx={{ display: 'flex', color: p.ditugaskan_ke ? 'inherit' : 'warning.main' }}>
                                <IconUser size={15} />
                              </Box>
                              <Typography variant="body2" sx={{ fontWeight: p.ditugaskan_ke ? 400 : 600, color: 'inherit' }}>
                                {p.ditugaskan_ke?.nama || 'Belum ditugaskan'}
                              </Typography>
                            </Box>
                          </TableCell>

                          <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                              <IconMessage size={16} />
                              <Typography variant="body2" color="inherit">{p.jumlah_pesan}</Typography>
                            </Box>
                            {p.menunggu_balasan && (
                              <Box sx={{ mt: 0.5 }}>
                                <Chip size="small" color="error" variant="outlined" label="Pesan baru" />
                              </Box>
                            )}
                          </TableCell>

                          <TableCell align="center">
                            <Tooltip title="Lihat Detail">
                              <IconButton
                                aria-label={`Buka pengaduan ${p.kode_tiket}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onBuka(p);
                                }}
                              >
                                <IconEye width={18} />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
          </TableBody>

          <TableFooter>
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                colSpan={KOLOM.length}
                count={totalCount}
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

PengaduanInbox.propTypes = {
  rows: PropTypes.array.isRequired,
  timezone: PropTypes.string,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  errorMessage: PropTypes.string,
  emptyMessage: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
};

export default PengaduanInbox;
