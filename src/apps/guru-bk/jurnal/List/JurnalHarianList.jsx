import PropTypes from 'prop-types';
import {
  Box,
  Button,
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
import { IconEdit, IconEye, IconLock, IconLockOpen, IconNotebook, IconTrash } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import {
  chipAksesCatatan,
  formatTanggalPendek,
  isTindakLanjutLewat,
  statusPenangananMeta,
} from 'src/components/jurnal-bk/jurnalConfig';

const KOLOM = [
  { judul: 'No', rata: 'left' },
  { judul: 'Tanggal & Jam', rata: 'left' },
  { judul: 'Siswa', rata: 'left' },
  { judul: 'Ringkasan Masalah', rata: 'left' },
  { judul: 'Layanan', rata: 'center' },
  { judul: 'Kategori', rata: 'center' },
  { judul: 'Status', rata: 'center' },
  { judul: 'Penulis', rata: 'left' },
  { judul: 'Aksi', rata: 'center' },
];

const potongDuaBaris = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

// Daftar catatan penanganan dalam bentuk tabel (urutan dari server: terbaru dulu), seperti papan informasi lain.
const JurnalHarianList = ({
  entriList,
  hariIni,
  page,
  rowsPerPage,
  totalCount,
  handleChangePage,
  handleChangeRowsPerPage,
  isLoading,
  isError,
  errorMessage,
  emptyMessage,
  onDetail,
  onUbah,
  onHapus,
  onTambah,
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
                : entriList.length === 0
                  ? barisInfo(
                      <>
                        <IconNotebook size={40} color="#94A3B8" />
                        <Typography variant="h6">{emptyMessage}</Typography>
                        {onTambah && (
                          <Button variant="outlined" sx={{ textTransform: 'none' }} onClick={onTambah}>
                            Catat penanganan
                          </Button>
                        )}
                      </>,
                    )
                  : entriList.map((e, index) => {
                      const status = statusPenangananMeta(e.status?.kode);
                      const chipAkses = chipAksesCatatan(e);
                      const lewat = isTindakLanjutLewat(e, hariIni);
                      const tl = e.status?.kode === 'tindak_lanjut' ? e.tindak_lanjut?.tanggal : null;
                      return (
                        <TableRow key={e.id} hover>
                          <TableCell>
                            <Typography sx={{ fontSize: '1rem' }}>{baseIndex + index + 1}</Typography>
                          </TableCell>

                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            <Typography variant="body1" fontWeight={600}>{formatTanggalPendek(e.tanggal)}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {e.jam_mulai}{e.jam_selesai ? `–${e.jam_selesai}` : ''}
                              {e.tanggal === hariIni && (
                                <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}> · Hari ini</Box>
                              )}
                            </Typography>
                          </TableCell>

                          <TableCell sx={{ minWidth: 160 }}>
                            {(e.siswa || []).map((s) => (
                              <Box key={s.id} sx={{ mb: 0.25 }}>
                                <Typography variant="body1" fontWeight={600}>{s.nama}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                  {s.kelas?.nama || '-'} · {teksNis(s.nis)}
                                </Typography>
                              </Box>
                            ))}
                          </TableCell>

                          <TableCell sx={{ minWidth: 240, maxWidth: 360 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                              <Typography variant="body1" fontWeight={600}>{e.judul}</Typography>
                              {e.rahasia && (
                                <Tooltip title={e.terbatas ? 'Catatan rahasia milik BK lain; isi tidak ditampilkan' : 'Catatan rahasia'}>
                                  <Chip size="small" icon={<IconLock size={14} />} label="Rahasia" variant="outlined" />
                                </Tooltip>
                              )}
                              {chipAkses && (
                                <Chip size="small" icon={<IconLockOpen size={14} />} label={chipAkses.label} color={chipAkses.color} variant="outlined" />
                              )}
                            </Box>
                            {e.terbatas ? (
                              <Typography variant="body2" color="text.secondary" fontStyle="italic" sx={{ mt: 0.5 }}>
                                Isi hanya dapat dibaca penulis atau koordinator yang diberi izin.
                              </Typography>
                            ) : (
                              e.tindakan && (
                                <Typography variant="body2" color="text.secondary" sx={{ ...potongDuaBaris, mt: 0.5 }}>
                                  <strong>Tindakan:</strong> {e.tindakan}
                                </Typography>
                              )
                            )}
                          </TableCell>

                          <TableCell align="center">
                            <Typography variant="body2">{e.jenis_layanan?.label}</Typography>
                          </TableCell>

                          <TableCell align="center">
                            <Chip size="small" variant="outlined" label={e.kategori?.label} />
                          </TableCell>

                          <TableCell align="center" sx={{ minWidth: 150 }}>
                            <Chip size="small" color={status.color} label={status.label} />
                            {tl && (
                              <Typography
                                variant="body2"
                                sx={{ mt: 0.5, fontWeight: 600, color: lewat ? 'error.dark' : 'warning.dark' }}
                              >
                                {lewat ? 'Terlewat' : 'Tindak lanjut'}: {formatTanggalPendek(tl)}
                              </Typography>
                            )}
                          </TableCell>

                          <TableCell sx={{ minWidth: 140 }}>
                            <Typography variant="body2">{e.bk?.nama || '-'}</Typography>
                          </TableCell>

                          <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                            <Tooltip title="Lihat Detail">
                              <IconButton onClick={() => onDetail(e)}>
                                <IconEye width={18} />
                              </IconButton>
                            </Tooltip>
                            {e.bisa_ubah && onUbah && (
                              <Tooltip title="Ubah">
                                <IconButton onClick={() => onUbah(e)}>
                                  <IconEdit width={18} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {e.bisa_ubah && onHapus && (
                              <Tooltip title="Hapus">
                                <IconButton onClick={() => onHapus(e)}>
                                  <IconTrash width={18} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
          </TableBody>

          <TableFooter>
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[10, 25, 50, { label: 'All', value: -1 }]}
                colSpan={KOLOM.length}
                count={totalCount}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                ActionsComponent={TablePaginationActions}
                labelRowsPerPage="Rows per page:"
              />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    </Paper>
  );
};

JurnalHarianList.propTypes = {
  entriList: PropTypes.array.isRequired,
  hariIni: PropTypes.string,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  errorMessage: PropTypes.string,
  emptyMessage: PropTypes.string,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
  onTambah: PropTypes.func,
};

export default JurnalHarianList;
