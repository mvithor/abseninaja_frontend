import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem,
} from '@mui/material';
import { rekamSesi } from 'src/utils/cacheSesi';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import KolomIsian from '../komponen/KolomIsian';
import { pesanGalat } from '../api';
import { aksesDitolak } from '../galat';
import { KEPASTIAN, kepastianSimpan } from '../kepastian';
import { tanggalSimpan } from '../saran/saran';
import { muatUlangKelas } from '../nilai-aplikasi/api';
import { kunciSalinSas, mintaSalinSas } from './api';
import {
  HASIL_SALIN, PESAN_SALIN, jumlahHasil, ruteBelumAda,
} from './salin';
import Bagian from './Bagian';

/**
 * Minta admin menyalin nilai SAS dari kelas guru sebelumnya, lalu pantau keputusannya. Jawaban GET /salin-sas dibaca
 * RdmPanel (sekali per tab dibuka); bagian ini hanya tampil bila ada sumber, permintaan, atau pesan.
 */
export default function SalinSas({
  kelasId, userId, data, galat, onMuatLagi,
}) {
  const qc = useQueryClient();
  const zona = useSchoolTimezone();
  const [pilihan, setPilihan] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState(null);

  if (ruteBelumAda(galat)) return null;
  const sumber = data?.sumber ?? [];
  const p = data?.permintaan ?? null;
  // `guru_nama` null bila kelas guru lama sudah dihapus.
  const dari = p?.guru_nama ?? 'kelas guru sebelumnya';
  const gagalBaca = galat && !data;
  if (!gagalBaca && !pesan && !p && sumber.length === 0) return null;

  const bisaMinta = sumber.length > 0 && (!p || p.status === 'DITOLAK');
  const terpilih = sumber.find((s) => String(s.kelas_mapel_id) === pilihan) ?? (sumber.length === 1 ? sumber[0] : null);

  const minta = async () => {
    setKonfirmasi(false);
    if (sibuk || !terpilih) return;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    const kunci = kunciSalinSas(userId, kelasId);
    try {
      const jawaban = await mintaSalinSas(kelasId, terpilih.kelas_mapel_id, masihSah);
      if (!masihSah()) return;
      await qc.cancelQueries({ queryKey: kunci });
      if (!masihSah()) return;
      qc.setQueryData(kunci, (lama) => lama && { ...lama, permintaan: jawaban.permintaan });
    } catch (error) {
      if (!masihSah()) return;
      const kode = error?.response?.data?.kode;
      if (!ruteBelumAda(error)) {
        setPesan(kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI
          ? { jenis: 'warning', teks: 'Koneksi terputus atau terlalu lama, jadi belum pasti apakah permintaan terkirim. Tekan Periksa ulang.' }
          : { jenis: 'error', teks: PESAN_SALIN[kode] ?? pesanGalat(error, 'Permintaan belum terkirim. Coba lagi.') });
      }
      if (aksesDitolak(error) || ['KELAS_MANUAL', 'SAS_SUDAH_DITAUTKAN'].includes(kode)) muatUlangKelas(qc, kelasId);
      // Keadaan di server mungkin sudah lain (permintaan lain menunggu, sumber hilang), jadi dibaca ulang.
      onMuatLagi();
    } finally {
      setSibuk(false);
    }
  };

  return (
    <Bagian judul="Salin nilai SAS dari kelas guru sebelumnya" keterangan="Nilai disalin sesudah admin sekolah menyetujui permintaan.">
      {gagalBaca && (
        <Alert severity="warning" action={<Button color="inherit" onClick={() => onMuatLagi()}>Coba lagi</Button>}>
          {PESAN_SALIN[galat.response?.data?.kode] ?? pesanGalat(galat, 'Status salinan nilai SAS tidak dapat dibaca.')}
        </Alert>
      )}
      {p?.status === 'MENUNGGU' && (
        <Alert severity="info">
          {`Menunggu persetujuan admin sekolah. Diminta ${tanggalSimpan(p.diminta_pada, zona)}: ${p.jumlah_nilai} nilai SAS dari ${dari}.`}
        </Alert>
      )}
      {p?.status === 'DISETUJUI' && (
        <Alert severity="success">
          {`Disetujui admin. Salinan dari ${dari}.`}
          {p.hasil && (
            <>
              <Box sx={{ mt: 0.5 }}>{`Dari ${jumlahHasil(p.hasil)} nilai SAS yang terisi di kelas guru sebelumnya:`}</Box>
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                {HASIL_SALIN.map(([kunci, label]) => <li key={kunci}>{`${label}: ${p.hasil[kunci] ?? 0}`}</li>)}
              </Box>
            </>
          )}
        </Alert>
      )}
      {p?.status === 'DITOLAK' && (
        <Alert severity="warning">
          {`Permintaan salin dari ${dari} ditolak admin.${p.alasan_tolak ? ` Alasan: ${p.alasan_tolak}` : ''}`}
        </Alert>
      )}
      {pesan && <Alert severity={pesan.jenis} onClose={() => setPesan(null)}>{pesan.teks}</Alert>}
      {bisaMinta && (
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'flex-end' }, gap: 1.5, maxWidth: 720 }}>
          <KolomIsian
            id="salin-sas-sumber"
            pilih
            label="Kelas guru sebelumnya"
            value={terpilih ? String(terpilih.kelas_mapel_id) : ''}
            onChange={(e) => setPilihan(e.target.value)}
            disabled={sibuk}
            sx={{ flex: 1 }}
          >
            <MenuItem value="" disabled>Pilih guru</MenuItem>
            {sumber.map((s) => (
              <MenuItem key={s.kelas_mapel_id} value={String(s.kelas_mapel_id)}>{`${s.guru_nama}, ${s.jumlah_nilai} nilai`}</MenuItem>
            ))}
          </KolomIsian>
          <Button variant="contained" onClick={() => setKonfirmasi(true)} disabled={!terpilih || sibuk}>
            {sibuk ? 'Mengirim' : 'Minta persetujuan admin'}
          </Button>
        </Box>
      )}
      <Dialog open={konfirmasi} onClose={() => setKonfirmasi(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Minta persetujuan admin?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {terpilih && `Admin sekolah diminta menyetujui salinan ${terpilih.jumlah_nilai} nilai SAS dari kelas ${terpilih.guru_nama} ke kelas ini.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKonfirmasi(false)}>Batal</Button>
          <Button variant="contained" onClick={minta}>Kirim permintaan</Button>
        </DialogActions>
      </Dialog>
    </Bagian>
  );
}

SalinSas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  data: PropTypes.shape({ sumber: PropTypes.array, permintaan: PropTypes.object }),
  galat: PropTypes.object,
  onMuatLagi: PropTypes.func.isRequired,
};
