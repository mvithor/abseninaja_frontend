import PropTypes from 'prop-types';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Typography } from '@mui/material';
import { IconLock } from '@tabler/icons-react';
import { formatTanggalPanjang, formatTanggalPendek, statusPenangananMeta } from './jurnalConfig';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useEffect, useRef, useState } from 'react';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import AksesRahasiaPanel from './AksesRahasiaPanel';
import { useIsiCatatan } from './useIsiCatatan';

const Bagian = ({ judul, children }) => (
  <Box sx={{ mb: 2 }}>
    <Typography variant="subtitle2" color="text.secondary">{judul}</Typography>
    <Typography variant="body1" component="div" sx={{ whiteSpace: 'pre-line' }}>{children || '-'}</Typography>
  </Box>
);

Bagian.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

// `entri` dari daftar hanya menentukan catatan mana yang dibuka (id). Judul, murid, dan isinya baru tampil sesudah server
// menjawab sukses pada pembukaan ini, disembunyikan bila pemeriksaan ulang gagal, dan kosong bila ditolak.
//
// Bila lingkup (sekolah, persona) berganti selagi dialog terbuka, dialog menutup.
const PenangananDetailDialog = ({ entri: entriPembuka, timezone, onClose, onUbah }) => {
  const generasi = useGenerasiSesi();
  const generasiBuka = useRef(null);
  if (!entriPembuka) generasiBuka.current = null;
  else if (generasiBuka.current === null) generasiBuka.current = generasi;
  const lingkupSama = generasiBuka.current === null || generasiBuka.current === generasi;
  const entriAwal = lingkupSama ? entriPembuka : null;
  useEffect(() => { if (entriPembuka && !lingkupSama) onClose?.(); }, [entriPembuka, lingkupSama, onClose]);
  const { data, ditolak, gagal, cobaLagi } = useIsiCatatan({ id: entriAwal?.id, generasi: generasiBuka.current });
  const entri = entriAwal ? data || null : null;
  const status = statusPenangananMeta(entri?.status?.kode);
  // Alasan izin baca yang sedang diketik bertahan walau isi dialog disembunyikan oleh pemeriksaan ulang yang gagal.
  const [draf, setDraf] = useState({ id: null, teks: '' });

  return (
    <Dialog open={Boolean(entriAwal)} onClose={onClose} fullWidth maxWidth="sm">
      {entriAwal && ditolak && (
        <>
          <DialogContent dividers>
            <Alert severity="warning" icon={<IconLock size={20} />}>
              Catatan ini tidak lagi dapat dibuka. Izin baca mungkin sudah dicabut atau catatan sudah dihapus.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={onClose}>Tutup</Button>
          </DialogActions>
        </>
      )}
      {entriAwal && !ditolak && !entri && (
        <>
          <DialogContent dividers>
            {gagal ? (
              <Alert severity="error" action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba lagi</Button>}>
                Isi catatan gagal dimuat.
              </Alert>
            ) : (
              <Typography variant="body2" color="text.secondary">Memuat isi catatan...</Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={onClose}>Tutup</Button>
          </DialogActions>
        </>
      )}
      {entri && (
        <>
          <DialogTitle>
            {entri.judul}
            <Typography variant="body2" color="text.secondary">
              {formatTanggalPanjang(entri.tanggal)} · {entri.jam_mulai}{entri.jam_selesai ? `–${entri.jam_selesai}` : ''}
            </Typography>
          </DialogTitle>
          <DialogContent dividers>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
              <Chip size="small" label={entri.jenis_layanan?.label} />
              <Chip size="small" variant="outlined" label={entri.kategori?.label} />
              <Chip size="small" color={status.color} label={status.label} />
              {entri.rahasia && <Chip size="small" variant="outlined" icon={<IconLock size={14} />} label="Rahasia" />}
            </Box>

            <Bagian judul="Murid">
              {(entri.siswa || []).map((s) => `${s.nama} · ${s.kelas?.nama || '-'} · ${teksNis(s.nis)}`).join('\n')}
            </Bagian>

            {entri.terbatas && (
              <Alert severity="info" icon={<IconLock size={20} />} sx={{ mb: 2 }}>
                Catatan ini bersifat rahasia. Uraian, tindakan, dan hasil hanya dapat dibaca oleh {entri.bk?.nama}, atau
                koordinator BK yang sudah diberi izin olehnya.
              </Alert>
            )}
            <AksesRahasiaPanel
              entri={entri}
              timezone={timezone}
              alasan={draf.id === entri.id ? draf.teks : ''}
              onAlasan={(teks) => setDraf({ id: entri.id, teks })}
            />
            {!entri.terbatas && (
              <>
                <Bagian judul="Uraian / kronologi masalah">{entri.uraian}</Bagian>
                <Bagian judul="Tindakan / layanan yang diberikan">{entri.tindakan}</Bagian>
                <Bagian judul="Hasil">{entri.hasil}</Bagian>
              </>
            )}

            {entri.tindak_lanjut && (
              <Bagian judul={entri.status?.kode === 'dirujuk' ? 'Rujukan' : 'Rencana tindak lanjut'}>
                {[entri.tindak_lanjut.rencana, entri.tindak_lanjut.tanggal && `Tanggal: ${formatTanggalPendek(entri.tindak_lanjut.tanggal)}`]
                  .filter(Boolean)
                  .join('\n') || (entri.terbatas ? '(rahasia)' : '-')}
              </Bagian>
            )}

            <Divider sx={{ my: 1 }} />
            <Typography variant="caption" color="text.secondary">
              Dicatat oleh {entri.bk?.nama} · {formatTanggalWaktu(entri.dibuat_pada, timezone)}
              {entri.diubah_pada && ` · diubah ${formatTanggalWaktu(entri.diubah_pada, timezone)}`}
            </Typography>
          </DialogContent>
          <DialogActions>
            {entri.bisa_ubah && onUbah && <Button onClick={() => onUbah(entri)}>Ubah</Button>}
            <Button variant="contained" onClick={onClose}>Tutup</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};

PenangananDetailDialog.propTypes = {
  entri: PropTypes.object,
  timezone: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
};

export default PenangananDetailDialog;
