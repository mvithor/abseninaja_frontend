import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { IconLock } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, useToken } from 'src/apps/guru-bk/tampilan/tokenBk';
import { formatTanggalPanjang, formatTanggalPendek, statusPenangananMeta } from './jurnalConfig';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useEffect, useRef, useState } from 'react';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import AksesRahasiaPanel from './AksesRahasiaPanel';
import { useIsiCatatan } from './useIsiCatatan';

const Bagian = ({ judul, children }) => {
  const t = useToken();
  return (
    <Box sx={{ mb: '20px', borderRadius: '0px' }}>
      <Box component="h4" sx={{ m: '0 0 8px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>{judul}</Box>
      <Box sx={{ fontSize: 14, lineHeight: 1.75, whiteSpace: 'pre-line', overflowWrap: 'anywhere', borderRadius: '0px' }}>{children || '-'}</Box>
    </Box>
  );
};

Bagian.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

/** Cangkang dialog rancangan: 640px, lembar dari bawah di 720px. Warna token BK, jadi berlaku di semua portal BK. */
const gayaDialog = (t) => ({
  [PONSEL_BK]: { '& .MuiDialog-container': { alignItems: 'flex-end' } },
  '& .MuiDialog-paper': {
    maxWidth: 640,
    borderRadius: `${RADIUS}px`,
    bgcolor: t.kertas,
    backgroundImage: 'none',
    color: t.t9,
    fontFamily: FONT_ISI,
    [PONSEL_BK]: { width: '100%', maxWidth: '100%', maxHeight: '92%', m: 0, borderRadius: `${RADIUS}px ${RADIUS}px 0 0` },
  },
  '& .MuiDialogTitle-root': { font: `600 18px/1.4 ${FONT_JUDUL}`, p: '24px 24px 16px', overflowWrap: 'anywhere' },
  '& .MuiDialogContent-root': { p: '16px 24px' },
  '& .MuiDialogActions-root': { p: '16px 24px 24px', gap: '12px', [PONSEL_BK]: { p: '12px 18px calc(16px + env(safe-area-inset-bottom))' } },
  '& .MuiDialogActions-root > :not(style) ~ :not(style)': { ml: 0 },
  '& .MuiDialogActions-root .MuiButton-root': { minHeight: 40, px: '20px', borderRadius: `${RADIUS}px`, font: `600 15px/1 ${FONT_ISI}`, textTransform: 'none', [KASAR_BK]: { minHeight: 44 }, [PONSEL_BK]: { flex: '1 1 0' } },
  '& .MuiDialogActions-root .MuiButton-contained': { bgcolor: t.tombolIsi, color: '#fff', boxShadow: 'none', '&:hover': { bgcolor: t.tombolTekan, boxShadow: 'none' } },
  '& .MuiDialogActions-root .MuiButton-text': { border: `1px solid ${t.m500}`, color: t.m600, '&:hover': { bgcolor: t.m50 } },
});

// `entri` dari daftar hanya menentukan catatan mana yang dibuka (id). Judul, murid, dan isinya baru tampil sesudah server
// menjawab sukses pada pembukaan ini, disembunyikan bila pemeriksaan ulang gagal, dan kosong bila ditolak.
//
// Bila lingkup (sekolah, persona) berganti selagi dialog terbuka, dialog menutup.
const PenangananDetailDialog = ({ entri: entriPembuka, timezone, onClose, onUbah }) => {
  const t = useToken();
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
    <Dialog open={Boolean(entriAwal)} onClose={onClose} fullWidth maxWidth="sm" sx={gayaDialog(t)}>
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
            <Box component="span" sx={{ display: 'block', mt: '2px', font: `400 15px/1.6 ${FONT_ISI}`, color: t.t5 }}>
              {formatTanggalPanjang(entri.tanggal)} · {entri.jam_mulai}{entri.jam_selesai ? ` – ${entri.jam_selesai}` : ''}
            </Box>
          </DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', mb: '20px', fontSize: 14, color: t.t5, borderRadius: '0px' }}>
              <Box component="b" sx={{ color: t.t9, font: `600 13px/1.6 ${FONT_ISI}` }}>{status.label}</Box>
              <span>{entri.jenis_layanan?.label}</span>
              <span>{entri.kategori?.label}</span>
              {entri.rahasia && (
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: t.t7 }}>
                  <IconLock size={12} aria-hidden="true" /> Rahasia
                </Box>
              )}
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
                <Bagian judul="Uraian dan kronologi">{entri.uraian}</Bagian>
                <Bagian judul="Tindakan dan layanan yang diberikan">{entri.tindakan}</Bagian>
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

            <Box sx={{ fontSize: 14, lineHeight: 1.7, color: t.t5, borderRadius: '0px' }}>
              Dicatat oleh {entri.bk?.nama} · {formatTanggalWaktu(entri.dibuat_pada, timezone)}
              {entri.diubah_pada && ` · diubah ${formatTanggalWaktu(entri.diubah_pada, timezone)}`}
            </Box>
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
