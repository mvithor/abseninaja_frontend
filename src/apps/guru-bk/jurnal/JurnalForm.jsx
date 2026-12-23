import Grid from '@mui/material/Grid';
import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, FormControlLabel, MenuItem, Switch, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useTolakanMurid } from 'src/components/jurnal-bk/muridDitolak';
import { useMuridKeluar } from 'src/components/jurnal-bk/useMuridKeluar';
import PersetujuanKeluar from 'src/components/jurnal-bk/PersetujuanKeluar';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import SiswaBinaanAutocomplete from 'src/components/jurnal-bk/SiswaBinaanAutocomplete';
import { useSiswaTujuan } from 'src/components/jurnal-bk/useMuridTujuan';
import {
  hariIniDi,
  JENIS_LAYANAN,
  KATEGORI_MASALAH,
  LAYANAN_KELOMPOK,
  STATUS_PENANGANAN,
  STATUS_PENANGANAN_OPTIONS,
} from 'src/components/jurnal-bk/jurnalConfig';
import { formatTanggalYMD, parseTanggalYMD } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { PESAN_TANGGAL_TIDAK_SAH, periksaTanggalJurnal, tanggalAwalJurnal } from './tanggalJurnal';
import DaftarMuridBerubah from './DaftarMuridBerubah';

const MIN_JUDUL = 5;

// `hariIniYMD`: hari ini di zona sekolah. Catatan baru dimulai dari hari sekolah, bukan jam peramban; tanggal eksplisit
// dari sumber lain (`awal.tanggal`, mis. jadwal konseling) menimpanya.
const dariEntri = (entri, siswaAwal, awal = {}, hariIniYMD) => ({
  tanggal: tanggalAwalJurnal(entri, hariIniYMD),
  jam_mulai: entri?.jam_mulai || '',
  jam_selesai: entri?.jam_selesai || '',
  siswa: entri?.siswa || siswaAwal || [],
  jenis_layanan: entri?.jenis_layanan?.kode || 'konseling_individu',
  kategori: entri?.kategori?.kode || '',
  judul: entri?.judul || '',
  uraian: entri?.uraian || '',
  tindakan: entri?.tindakan || '',
  hasil: entri?.hasil || '',
  status: entri?.status?.kode || STATUS_PENANGANAN.SELESAI,
  rencana: entri?.tindak_lanjut?.rencana || '',
  tanggal_tl: entri?.tindak_lanjut?.tanggal ? parseTanggalYMD(entri.tindak_lanjut.tanggal) : null,
  rahasia: Boolean(entri?.rahasia),
  // Nilai awal dari sumber lain (jadwal konseling / pengaduan) untuk catatan baru.
  ...Object.fromEntries(Object.entries(awal).filter(([, v]) => v !== undefined && v !== null)),
});

// Form catatan penanganan, dipakai halaman Tambah dan Ubah. Validasi dasar di FE; validasi akhir
// (siswa di lingkup BK, hak ubah) di server.
// `tahan`: akses murid atau sumber isian belum terbukti; identitas murid disembunyikan dan simpan ditahan, isian lain tetap.
// `galatKirim`: penolakan server atas kiriman terakhir, ditampilkan di dekat tombol Simpan.
// `kunciSimpan`: sumber catatan tidak bisa dicatat lagi; simpan ditahan, isian tetap terbaca.
// `bentrokMurid`: daftar murid terbaru di server bila berbeda dari saat formulir dibuka; simpan ditahan sampai pengguna
// memilih daftar mana yang dipakai, lalu `onBentrokSelesai(daftar)` menerima daftar server yang sudah diketahui itu.
const JurnalForm = ({
  entri, siswaAwal, nilaiAwal, keteranganUraian, tahan = false, galatKirim, kunciSimpan = false, bentrokMurid = null,
  onBentrokSelesai, onSubmit, onCancel, isSubmitting,
}) => {
  // "Hari ini" menurut zona waktu sekolah (server menolak tanggal masa depan dengan acuan yang sama).
  const zonaSekolah = useSchoolTimezone();
  const hariIniYMD = hariIniDi(zonaSekolah);
  const [form, setForm] = useState(() => dariEntri(entri, siswaAwal, nilaiAwal, hariIniYMD));
  useSiswaTujuan(siswaAwal, setForm);
  // Murid yang sudah ditolak server tidak tampil sebagai pilihan dan tidak ikut terkirim.
  const { ids: muridDitolak } = useTolakanMurid(useQueryClient());
  const siswa = form.siswa.filter((s) => !muridDitolak.has(s.id));
  // Mode Ubah: murid lama yang ditolak perlu persetujuan dan tetap tersimpan (tersembunyi) di isian, supaya kembali bila
  // aksesnya terbukti lagi.
  const [muridLama, setMuridLama] = useState(null);
  const keluar = useMuridKeluar(muridLama ?? entri?.siswa, muridDitolak);
  const pilihDaftar = (muat) => {
    if (muat) setForm((p) => ({ ...p, siswa: bentrokMurid }));
    setMuridLama(bentrokMurid);
    onBentrokSelesai(bentrokMurid);
  };
  const dikeluarkan = form.siswa.filter((s) => muridDitolak.has(s.id) && !keluar.idLama.has(s.id)).length;
  const ubahMurid = (v) => set('siswa', [...v, ...form.siswa.filter((s) => muridDitolak.has(s.id) && keluar.idLama.has(s.id))]);
  const [error, setError] = useState('');
  const [dicoba, setDicoba] = useState(false);
  const hariIniSekolah = useMemo(() => parseTanggalYMD(hariIniYMD), [hariIniYMD]);
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamMulai = useMemo(() => hmKeTanggal(form.jam_mulai), [form.jam_mulai]);
  const jamSelesai = useMemo(() => hmKeTanggal(form.jam_selesai), [form.jam_selesai]);

  const set = (name, value) => setForm((p) => ({ ...p, [name]: value }));
  const handleChange = (e) => set(e.target.name, e.target.value);

  const butuhTindakLanjut = form.status !== STATUS_PENANGANAN.SELESAI;
  const salah = {
    siswa: siswa.length === 0,
    kategori: !form.kategori,
    judul: form.judul.trim().length < MIN_JUDUL,
    jam_mulai: !form.jam_mulai,
    rencana: form.status === STATUS_PENANGANAN.TINDAK_LANJUT && !form.rencana.trim(),
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (tahan || kunciSimpan || bentrokMurid || keluar.perluSetuju) return;
    setDicoba(true);
    if (Object.values(salah).some(Boolean) || !form.tanggal) {
      setError('Lengkapi isian yang ditandai merah.');
      return;
    }
    // Validasi ulang terhadap hari sekolah SAAT KIRIM (formulir dapat terbuka melewati tengah malam atau memuat tanggal awal
    // dari sumber lain), bukan hasil render lama.
    const { ymd: tanggalYMD, galat: galatTanggal } = periksaTanggalJurnal(form.tanggal, hariIniDi(zonaSekolah));
    if (galatTanggal) {
      setError(galatTanggal);
      return;
    }
    // Tanggal tindak lanjut (opsional) dibentuk sekali dan dipakai apa adanya; yang diisi tetapi tidak sah ditolak.
    const tanggalTl = butuhTindakLanjut && form.tanggal_tl ? formatTanggalYMD(form.tanggal_tl) : null;
    if (butuhTindakLanjut && form.tanggal_tl && tanggalTl === null) {
      setError(PESAN_TANGGAL_TIDAK_SAH);
      return;
    }
    if (form.jam_selesai && form.jam_selesai <= form.jam_mulai) {
      setError('Jam selesai harus setelah jam mulai.');
      return;
    }
    setError('');
    onSubmit({
      tanggal: tanggalYMD,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai || null,
      siswa_ids: siswa.map((s) => s.id),
      jenis_layanan: form.jenis_layanan,
      kategori: form.kategori,
      judul: form.judul.trim(),
      uraian: form.uraian.trim() || null,
      tindakan: form.tindakan.trim() || null,
      hasil: form.hasil.trim() || null,
      status: form.status,
      tindak_lanjut: butuhTindakLanjut ? { rencana: form.rencana.trim() || null, tanggal: tanggalTl } : null,
      rahasia: form.rahasia,
    });
  };

  const tandai = (kunci) => dicoba && salah[kunci];

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: -4 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 4 }}>
          <CustomFormLabel htmlFor="tanggal" sx={{ mt: 1.85 }}>Tanggal</CustomFormLabel>
          <PemilihTanggal id="tanggal" name="tanggal" value={form.tanggal} onChange={(d) => set('tanggal', d)} maxDate={hariIniSekolah} />
        </Grid>
        <Grid size={{ xs: 6, md: 4 }}>
          <CustomFormLabel htmlFor="jam_mulai" sx={{ mt: 1.85 }}>Jam mulai</CustomFormLabel>
          <PemilihJam
            id="jam_mulai"
            name="jam_mulai"
            value={jamMulai}
            onChange={(jam) => set('jam_mulai', jamKeHM(jam) ?? '')}
            error={tandai('jam_mulai')}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 4 }}>
          <CustomFormLabel htmlFor="jam_selesai" sx={{ mt: 1.85 }}>Jam selesai (opsional)</CustomFormLabel>
          <PemilihJam
            id="jam_selesai"
            name="jam_selesai"
            value={jamSelesai}
            onChange={(jam) => set('jam_selesai', jamKeHM(jam) ?? '')}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <CustomFormLabel sx={{ mt: 1.85 }}>Murid</CustomFormLabel>
          {tahan ? (
            <Alert severity="info">Murid disembunyikan sampai akses berhasil diperiksa.</Alert>
          ) : (
            <SiswaBinaanAutocomplete value={siswa} onChange={ubahMurid} error={tandai('siswa')} />
          )}
          {!tahan && dikeluarkan > 0 && (
            <Alert severity="warning" sx={{ mt: 1 }}>{dikeluarkan} murid dikeluarkan dari isian karena tidak lagi dapat dibuka.</Alert>
          )}
          {!tahan && siswa.length > 1 && !LAYANAN_KELOMPOK.includes(form.jenis_layanan) && (
            <Typography variant="caption" color="text.primary">
              Lebih dari satu murid: pertimbangkan jenis layanan Konseling Kelompok atau Mediasi.
            </Typography>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="jenis_layanan" sx={{ mt: 1.85 }}>Jenis layanan</CustomFormLabel>
          <CustomSelect id="jenis_layanan" name="jenis_layanan" value={form.jenis_layanan} onChange={handleChange} fullWidth>
            {JENIS_LAYANAN.map((j) => <MenuItem key={j.kode} value={j.kode}>{j.label}</MenuItem>)}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="kategori" sx={{ mt: 1.85 }}>Kategori masalah</CustomFormLabel>
          <CustomSelect id="kategori" name="kategori" value={form.kategori} onChange={handleChange} fullWidth displayEmpty error={tandai('kategori')}>
            <MenuItem value="" disabled>Pilih kategori</MenuItem>
            {KATEGORI_MASALAH.map((k) => <MenuItem key={k.kode} value={k.kode}>{k.label}</MenuItem>)}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <CustomFormLabel htmlFor="judul" sx={{ mt: 1.85 }}>Ringkasan masalah</CustomFormLabel>
          <CustomOutlinedInput
            id="judul"
            name="judul"
            value={form.judul}
            onChange={handleChange}
            placeholder="Mis. Sering terlambat masuk kelas"
            error={tandai('judul')}
            inputProps={{ maxLength: 150 }}
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <CustomFormLabel htmlFor="uraian" sx={{ mt: 1.85 }}>Uraian / kronologi</CustomFormLabel>
          <CustomOutlinedInput id="uraian" name="uraian" value={form.uraian} onChange={handleChange} multiline minRows={3} fullWidth inputProps={{ maxLength: 5000 }} />
          {keteranganUraian && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {keteranganUraian}
            </Typography>
          )}
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tindakan" sx={{ mt: 1.85 }}>Tindakan / layanan yang diberikan</CustomFormLabel>
          <CustomOutlinedInput id="tindakan" name="tindakan" value={form.tindakan} onChange={handleChange} multiline minRows={3} fullWidth inputProps={{ maxLength: 5000 }} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="hasil" sx={{ mt: 1.85 }}>Hasil</CustomFormLabel>
          <CustomOutlinedInput id="hasil" name="hasil" value={form.hasil} onChange={handleChange} multiline minRows={3} fullWidth inputProps={{ maxLength: 5000 }} />
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <CustomFormLabel htmlFor="status" sx={{ mt: 1.85 }}>Status</CustomFormLabel>
          <CustomSelect id="status" name="status" value={form.status} onChange={handleChange} fullWidth>
            {STATUS_PENANGANAN_OPTIONS.map((s) => <MenuItem key={s.kode} value={s.kode}>{s.label}</MenuItem>)}
          </CustomSelect>
        </Grid>
        {butuhTindakLanjut && (
          <>
            <Grid size={{ xs: 12, md: 5 }}>
              <CustomFormLabel htmlFor="rencana" sx={{ mt: 1.85 }}>
                {form.status === STATUS_PENANGANAN.DIRUJUK ? 'Dirujuk ke' : 'Rencana tindak lanjut'}
              </CustomFormLabel>
              <CustomOutlinedInput
                id="rencana"
                name="rencana"
                value={form.rencana}
                onChange={handleChange}
                error={tandai('rencana')}
                placeholder={form.status === STATUS_PENANGANAN.DIRUJUK ? 'Mis. psikolog puskesmas' : 'Mis. sesi konseling lanjutan'}
                fullWidth
                inputProps={{ maxLength: 5000 }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <CustomFormLabel htmlFor="tanggal_tl" sx={{ mt: 1.85 }}>Tanggal (opsional)</CustomFormLabel>
              <PemilihTanggal id="tanggal_tl" name="tanggal_tl" value={form.tanggal_tl} onChange={(d) => set('tanggal_tl', d)} />
            </Grid>
          </>
        )}

        <Grid size={{ xs: 12 }}>
          <FormControlLabel
            sx={{ mt: 2 }}
            control={<Switch checked={form.rahasia} onChange={(e) => set('rahasia', e.target.checked)} />}
            label="Catatan rahasia"
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Isi catatan rahasia hanya dapat dibaca oleh penulisnya. BK lain hanya melihat ringkasan, kategori, dan status.
          </Typography>
        </Grid>
      </Grid>

      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {galatKirim && <Alert severity="error" sx={{ mt: 2 }}>{galatKirim}</Alert>}
      {!tahan && keluar.jumlah > 0 && (
        <PersetujuanKeluar jumlah={keluar.jumlah} objek="catatan" disetujui={keluar.disetujui} onSetuju={keluar.setSetuju} />
      )}

      {!tahan && bentrokMurid && (
        <DaftarMuridBerubah
          terbaru={bentrokMurid.filter((s) => !muridDitolak.has(s.id))}
          dipilih={siswa}
          onMuat={() => pilihDaftar(true)}
          onPertahankan={() => pilihDaftar(false)}
        />
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        <SubmitButton isLoading={isSubmitting} disabled={tahan || kunciSimpan || Boolean(bentrokMurid) || keluar.perluSetuju}>
          Simpan
        </SubmitButton>
        <CancelButton onClick={onCancel} disabled={isSubmitting}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

JurnalForm.propTypes = {
  entri: PropTypes.object,
  siswaAwal: PropTypes.array,
  nilaiAwal: PropTypes.object,
  keteranganUraian: PropTypes.string,
  tahan: PropTypes.bool,
  galatKirim: PropTypes.string,
  kunciSimpan: PropTypes.bool,
  bentrokMurid: PropTypes.array,
  onBentrokSelesai: PropTypes.func,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  isSubmitting: PropTypes.bool,
};

export default JurnalForm;
