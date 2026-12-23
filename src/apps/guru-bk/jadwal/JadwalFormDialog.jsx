import Grid from '@mui/material/Grid';
import { useCallback, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import SiswaBinaanAutocomplete from 'src/components/jurnal-bk/SiswaBinaanAutocomplete';
import { useSiswaTujuan } from 'src/components/jurnal-bk/useMuridTujuan';
import { useTolakanMurid } from 'src/components/jurnal-bk/muridDitolak';
import { useMuridKeluar } from 'src/components/jurnal-bk/useMuridKeluar';
import PersetujuanKeluar from 'src/components/jurnal-bk/PersetujuanKeluar';
import { JENIS_LAYANAN } from 'src/components/jurnal-bk/jurnalConfig';
import { LOKASI_SARAN } from 'src/components/jadwal-bk/jadwalConfig';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalYMD, isKonflik, parseTanggalYMD, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { hariIniDi } from 'src/components/jurnal-bk/jurnalConfig';
import { periksaTanggalJadwal, tanggalAsliJadwal, tanggalAwalJadwal, tanggalBolehDipilih } from './tanggalJadwal';

const tambahMenit = (jam, menit) => {
  const [h, m] = jam.split(':').map(Number);
  const total = Math.min(h * 60 + m + menit, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

// Buat jadwal baru (jadwal = null) atau ubah/jadwal ulang sesi yang masih "Terjadwal".
// `awal` mengisi nilai awal untuk sesi baru: { tanggal: Date, jam_mulai, jam_selesai, siswa }. `awal.siswa` boleh datang
// belakangan atau dicabut (murid tujuan yang menunggu pemeriksaan akses). `tahanMurid`: akses murid tujuan belum terbukti
// lagi; identitas murid disembunyikan dan simpan ditahan, isian lain tetap.
const JadwalFormDialog = ({ jadwal, awal, peringatan, tahanMurid = false, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const isBaru = !jadwal;
  // Hari ini menurut zona sekolah, bukan jam peramban: nilai awal dan batas bawah pemilih memakainya.
  const zonaSekolah = useSchoolTimezone();
  const hariIniYMD = hariIniDi(zonaSekolah);
  // Tanggal lampau hanya sah bila sama dengan tanggal ASLI jadwal yang diubah (backend: `cekLewat` hanya bila tanggal berubah);
  // jadwal baru dan pemindahan tanggal memakai hari sekolah. Hari sekolah dihitung ulang saat kirim.
  const [tanggalAsli] = useState(() => tanggalAsliJadwal(jadwal));
  const [tanggalAwal] = useState(() => tanggalAwalJadwal({ jadwal, awal, hariIniYMD }));
  const batasBawah = useMemo(() => (tanggalAsli && tanggalAsli < hariIniYMD ? null : parseTanggalYMD(hariIniYMD)), [tanggalAsli, hariIniYMD]);
  const tanggalDilarang = useCallback(
    (d) => { const ymd = formatTanggalYMD(d); return ymd !== null && !tanggalBolehDipilih(ymd, { tanggalAsli, hariIniYMD }); },
    [tanggalAsli, hariIniYMD],
  );
  const [form, setForm] = useState(() => ({
    tanggal: tanggalAwal,
    jam_mulai: jadwal?.jam_mulai || awal?.jam_mulai || '09:00',
    jam_selesai: jadwal?.jam_selesai || awal?.jam_selesai || '09:45',
    siswa: jadwal?.siswa || awal?.siswa || [],
    jenis_layanan: jadwal?.jenis_layanan?.kode || 'konseling_individu',
    topik: jadwal?.topik || '',
    lokasi: jadwal?.lokasi || 'Ruang BK 1',
    catatan: jadwal?.catatan || '',
  }));
  useSiswaTujuan(awal?.siswa, setForm);
  // Murid yang sudah ditolak server tidak tampil sebagai pilihan dan tidak ikut terkirim.
  const { ids: muridDitolak } = useTolakanMurid(queryClient);
  const siswa = form.siswa.filter((s) => !muridDitolak.has(s.id));
  // Mode Ubah: murid lama yang ditolak perlu persetujuan dan tetap tersimpan (tersembunyi) di isian, supaya kembali bila
  // aksesnya terbukti lagi.
  const keluar = useMuridKeluar(jadwal?.siswa, muridDitolak);
  const dikeluarkan = form.siswa.filter((s) => muridDitolak.has(s.id) && !keluar.idLama.has(s.id)).length;
  const [error, setError] = useState('');
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const ubahMurid = (v) => set('siswa', [...v, ...form.siswa.filter((s) => muridDitolak.has(s.id) && keluar.idLama.has(s.id))]);
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamMulai = useMemo(() => hmKeTanggal(form.jam_mulai), [form.jam_mulai]);
  const jamSelesai = useMemo(() => hmKeTanggal(form.jam_selesai), [form.jam_selesai]);

  const mutation = useMutation({
    mutationFn: async (payload) =>
      (isBaru ? await axiosInstance.post(`${BK_API}/jadwal`, payload) : await axiosInstance.patch(`${BK_API}/jadwal/${jadwal.id}`, payload)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal-detail'] });
      onSuccess(res?.msg || 'Jadwal disimpan');
    },
    onError: (err) => {
      // 409 bentrok / bukan lagi "Terjadwal": kalender di belakang dialog perlu disegarkan.
      if (isKonflik(err)) queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
      setError(pesanGalat(err, 'Jadwal gagal disimpan'));
    },
  });

  const handleSimpan = () => {
    if (tahanMurid || keluar.perluSetuju) return undefined;
    if (!siswa.length) return setError('Pilih minimal satu murid');
    if (form.topik.trim().length < 3) return setError('Topik minimal 3 karakter');
    if (!form.jam_mulai || !form.jam_selesai || form.jam_selesai <= form.jam_mulai) return setError('Jam selesai harus setelah jam mulai');
    // Dievaluasi terhadap hari sekolah saat kirim; YMD yang divalidasi dipakai apa adanya pada payload.
    const { ymd: tanggalYMD, galat: galatTanggal } = periksaTanggalJadwal(form.tanggal, { tanggalAsli, hariIniYMD: hariIniDi(zonaSekolah) });
    if (galatTanggal) return setError(galatTanggal);
    setError('');
    return mutation.mutate({
      tanggal: tanggalYMD,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai,
      siswa_ids: siswa.map((s) => s.id),
      jenis_layanan: form.jenis_layanan,
      topik: form.topik.trim(),
      lokasi: form.lokasi?.trim() || null,
      catatan: form.catatan.trim() || null,
    });
  };

  return (
    <Dialog open onClose={() => !mutation.isPending && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>{isBaru ? 'Buat Jadwal Konseling' : 'Ubah Jadwal Konseling'}</DialogTitle>
      <DialogContent dividers>
        {peringatan}
        <Grid container spacing={2} rowSpacing={0}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel sx={{ mt: 0 }}>Tanggal</CustomFormLabel>
            <PemilihTanggal
              value={form.tanggal}
              onChange={(d) => set('tanggal', d)}
              minDate={batasBawah ?? undefined}
              shouldDisableDate={tanggalDilarang}
              slotProps={{ textField: { size: 'small' } }}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <CustomFormLabel sx={{ mt: 0 }}>Mulai</CustomFormLabel>
            <PemilihJam
              value={jamMulai}
              onChange={(jam) => {
                const mulai = jamKeHM(jam) ?? '';
                // Pertahankan durasi 45 menit bila jam selesai belum disesuaikan.
                setForm((p) => ({ ...p, jam_mulai: mulai, jam_selesai: mulai && p.jam_selesai <= mulai ? tambahMenit(mulai, 45) : p.jam_selesai }));
              }}
              slotProps={{ textField: { size: 'small' } }}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <CustomFormLabel sx={{ mt: 0 }}>Selesai</CustomFormLabel>
            <PemilihJam
              value={jamSelesai}
              onChange={(jam) => set('jam_selesai', jamKeHM(jam) ?? '')}
              slotProps={{ textField: { size: 'small' } }}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel>Murid</CustomFormLabel>
            {tahanMurid ? (
              <Alert severity="info">Murid disembunyikan sampai akses berhasil diperiksa.</Alert>
            ) : (
              <SiswaBinaanAutocomplete value={siswa} onChange={ubahMurid} />
            )}
            {!tahanMurid && dikeluarkan > 0 && (
              <Alert severity="warning" sx={{ mt: 1 }}>{dikeluarkan} murid dikeluarkan dari isian karena tidak lagi dapat dibuka.</Alert>
            )}
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel>Jenis layanan</CustomFormLabel>
            <CustomSelect value={form.jenis_layanan} onChange={(e) => set('jenis_layanan', e.target.value)} fullWidth size="small">
              {JENIS_LAYANAN.map((j) => <MenuItem key={j.kode} value={j.kode}>{j.label}</MenuItem>)}
            </CustomSelect>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel>Lokasi</CustomFormLabel>
            <Autocomplete
              freeSolo
              options={LOKASI_SARAN}
              value={form.lokasi}
              onInputChange={(_e, v) => set('lokasi', v)}
              renderInput={(params) => <TextField {...params} size="small" />}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel>Topik</CustomFormLabel>
            <CustomOutlinedInput
              value={form.topik}
              onChange={(e) => set('topik', e.target.value)}
              placeholder="Mis. evaluasi kesepakatan kehadiran"
              size="small"
              fullWidth
              inputProps={{ maxLength: 120 }}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel>Catatan persiapan (opsional)</CustomFormLabel>
            <CustomOutlinedInput value={form.catatan} onChange={(e) => set('catatan', e.target.value)} multiline minRows={2} fullWidth />
          </Grid>
        </Grid>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        {!tahanMurid && keluar.jumlah > 0 && (
          <PersetujuanKeluar jumlah={keluar.jumlah} objek="jadwal" disetujui={keluar.disetujui} onSetuju={keluar.setSetuju} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Batal</Button>
        <Button variant="contained" onClick={handleSimpan} disabled={mutation.isPending || tahanMurid || keluar.perluSetuju}>
          {mutation.isPending ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

JadwalFormDialog.propTypes = {
  jadwal: PropTypes.object,
  awal: PropTypes.object,
  peringatan: PropTypes.node,
  tahanMurid: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default JadwalFormDialog;
