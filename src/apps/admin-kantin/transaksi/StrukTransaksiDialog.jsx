import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { IconPrinter } from '@tabler/icons-react';
import { formatRupiah, formatWaktu, metaJenisTransaksi } from '../kantin';

const BarisInfo = ({ label, nilai }) => (
  <Box
    sx={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: 1,
      py: 0.5,
      minWidth: 0,
    }}
  >
    <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
      {label}
    </Typography>
    <Typography
      variant="body2"
      fontWeight={600}
      sx={{ textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere', ml: 'auto' }}
    >
      {nilai}
    </Typography>
  </Box>
);

BarisInfo.propTypes = {
  label: PropTypes.string.isRequired,
  nilai: PropTypes.node,
};

const StrukTransaksiDialog = ({
  buka,
  transaksi,
  isLoading = false,
  judul = 'Detail Struk Transaksi',
  timeZone = 'Asia/Jakarta',
  aksiTambahan = null,
  onTutup,
}) => {
  const jenis = metaJenisTransaksi(transaksi?.jenis_transaksi, transaksi?.tipe_mutasi);
  const items = Array.isArray(transaksi?.items) ? transaksi.items : [];

  const handleCetakStruk = () => {
    if (!transaksi) return;
    const jendela = window.open('', '_blank', 'width=360,height=640');
    if (!jendela) return;
    const doc = jendela.document;
    doc.title = `Struk ${transaksi.kode_transaksi || 'EduPay'}`;
    const style = doc.createElement('style');
    style.textContent =
      '@page{size:80mm auto;margin:4mm;}' +
      'body{font-family:Consolas,"Courier New",monospace;font-size:12px;margin:0;padding:8px;max-width:300px;}' +
      'h1{font-size:14px;text-align:center;margin:0 0 4px;}' +
      '.tengah{text-align:center;margin:2px 0;}' +
      '.garis{border-top:1px dashed currentColor;margin:8px 0;}' +
      '.baris{display:flex;justify-content:space-between;gap:8px;margin:3px 0;}' +
      '.tebal{font-weight:700;}';
    doc.head.appendChild(style);
    const tambahBaris = (parent, kiri, kanan, tebal = false) => {
      const div = doc.createElement('div');
      div.className = tebal ? 'baris tebal' : 'baris';
      const s1 = doc.createElement('span');
      s1.textContent = kiri;
      const s2 = doc.createElement('span');
      s2.textContent = kanan;
      div.append(s1, s2);
      parent.appendChild(div);
    };
    const tambahGaris = (parent) => {
      const hr = doc.createElement('div');
      hr.className = 'garis';
      parent.appendChild(hr);
    };
    const h1 = doc.createElement('h1');
    h1.textContent = transaksi.kantin?.nama_kantin || 'EDUPAY KANTIN SEKOLAH';
    const sub1 = doc.createElement('div');
    sub1.className = 'tengah';
    sub1.textContent = transaksi.kode_transaksi || '-';
    const sub2 = doc.createElement('div');
    sub2.className = 'tengah';
    sub2.textContent = formatWaktu(transaksi.dibuat_pada, timeZone);
    doc.body.append(h1, sub1, sub2);
    tambahGaris(doc.body);
    if (transaksi.siswa) {
      tambahBaris(doc.body, 'Murid', transaksi.siswa.nama || '-');
      if (transaksi.siswa.nis) tambahBaris(doc.body, 'NISN', String(transaksi.siswa.nis));
    }
    tambahBaris(doc.body, 'Jenis', jenis.label);
    if (items.length > 0) {
      tambahGaris(doc.body);
      for (const it of items) {
        tambahBaris(doc.body, `${it.nama_menu_snapshot} x${it.jumlah}`, formatRupiah(it.subtotal));
      }
    }
    tambahGaris(doc.body);
    tambahBaris(doc.body, 'Total', `${jenis.tanda}${formatRupiah(transaksi.nominal)}`, true);
    tambahBaris(doc.body, 'Saldo Akhir', formatRupiah(transaksi.saldo_sesudah));
    if (transaksi.catatan) tambahBaris(doc.body, 'Catatan', transaksi.catatan);
    tambahGaris(doc.body);
    const tutup = doc.createElement('div');
    tutup.className = 'tengah';
    tutup.textContent = 'Terima kasih - EduPay Cashless';
    doc.body.appendChild(tutup);
    jendela.focus();
    jendela.print();
  };

  return (
    <Dialog open={buka} onClose={onTutup} maxWidth="sm" fullWidth aria-labelledby="judul-struk-kantin">
      <DialogTitle id="judul-struk-kantin">{judul}</DialogTitle>
      <DialogContent dividers>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress />
          </Box>
        ) : !transaksi ? (
          <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
            Data transaksi tidak tersedia.
          </Typography>
        ) : (
          <Stack spacing={2}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, minWidth: 0 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                  {transaksi.kode_transaksi}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatWaktu(transaksi.dibuat_pada, timeZone)}
                </Typography>
              </Box>
              <Chip label={jenis.label} color={jenis.color} size="small" />
            </Box>

            {transaksi.reversal && (
              <Alert severity="warning">
                Transaksi ini telah dibatalkan (reversal): <strong>{transaksi.reversal.kode_transaksi}</strong> pada{' '}
                {formatWaktu(transaksi.reversal.dibuat_pada, timeZone)}.
              </Alert>
            )}

            <Paper variant="outlined" sx={{ p: 2 }}>
              {transaksi.siswa && (
                <BarisInfo
                  label="Murid"
                  nilai={`${transaksi.siswa.nama || '-'}${transaksi.siswa.nis ? ` (NISN ${transaksi.siswa.nis})` : ''}`}
                />
              )}
              {transaksi.kantin?.nama_kantin && (
                <BarisInfo label="Unit Kantin" nilai={transaksi.kantin.nama_kantin} />
              )}
              <BarisInfo label="Nominal" nilai={`${jenis.tanda}${formatRupiah(transaksi.nominal)}`} />
              <BarisInfo label="Saldo Sebelum" nilai={formatRupiah(transaksi.saldo_sebelum)} />
              <BarisInfo label="Saldo Sesudah" nilai={formatRupiah(transaksi.saldo_sesudah)} />
              {transaksi.catatan && <BarisInfo label="Catatan" nilai={transaksi.catatan} />}
            </Paper>

            {items.length > 0 && (
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Rincian Pesanan ({items.length} item)
                </Typography>
                <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
                  <Table size="small" sx={{ '& th, & td': { px: { xs: 1, sm: 2 } } }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Menu</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Harga</TableCell>
                        <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>Qty</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Subtotal</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {items.map((it) => (
                        <TableRow key={it.id || `${it.menu_id}-${it.nama_menu_snapshot}`}>
                          <TableCell sx={{ overflowWrap: 'anywhere' }}>{it.nama_menu_snapshot}</TableCell>
                          <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(it.harga_satuan)}</TableCell>
                          <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>{it.jumlah}</TableCell>
                          <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(it.subtotal)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell colSpan={3}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            Total Belanja
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {formatRupiah(transaksi.nominal)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ gap: 1, flexWrap: 'wrap' }}>
        {aksiTambahan}
        {transaksi && !isLoading && (
          <Button onClick={handleCetakStruk} variant="outlined" startIcon={<IconPrinter size={16} />}>
            Cetak Struk
          </Button>
        )}
        <Button onClick={onTutup} variant="contained">
          Tutup
        </Button>
      </DialogActions>
    </Dialog>
  );
};

StrukTransaksiDialog.propTypes = {
  buka: PropTypes.bool.isRequired,
  transaksi: PropTypes.object,
  isLoading: PropTypes.bool,
  judul: PropTypes.string,
  timeZone: PropTypes.string,
  aksiTambahan: PropTypes.node,
  onTutup: PropTypes.func.isRequired,
};

export default StrukTransaksiDialog;
