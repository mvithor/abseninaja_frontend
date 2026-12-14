// Dialog "Buat pengumuman" (hal 10 sampai 13). Keputusan isian ada di aturan.js; komponen ini hanya menyambungnya.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Autocomplete, Box, Button, Checkbox, CircularProgress, FormControlLabel, MenuItem, Radio, RadioGroup, TextField,
  Typography, useTheme,
} from '@mui/material';
import { IconCheck } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import CustomSelect from '../../../components/forms/theme-elements/CustomSelect.jsx';
import IsianJamString from '../../../components/forms/pemilih/IsianJamString.jsx';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import useDebouncedValue from '../../../hooks/useDebouncedValue.js';
import { TZ_LABEL, useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { opsiKelasDropdown, opsiTingkat } from '../opsiDropdown.js';
import {
  CAKUPAN, MAKS_HARI_JADWAL, MAKS_ISI, MAKS_JUDUL, MAKS_KELAS, TUJUAN, bentukBadan, formatWaktu, galatBatas, hariIni,
  isianAwal, keIsoSekolah, paramPratinjau, periksaPilihan, petaGalat, pilihanTampil, sasaranGalat, teksPratinjau,
  validasiIsian,
} from './aturan.js';
import { KUNCI_DAFTAR, kirimPengumuman, opsiPratinjau } from './api.js';
import DialogDasbor from '../dasbor/umum/DialogDasbor.jsx';
import { GalatIsian } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';

const PILIHAN = { display: 'flex', flexWrap: 'wrap', columnGap: 1, '& .MuiFormControlLabel-root': { minHeight: 44 } };
const KELOMPOK = { border: 0, m: 0, p: 0, minWidth: 0 };
const LEGENDA = { p: 0, mb: 0.25, typography: 'subtitle2' };

const Label = ({ untuk, id, children }) => (
  <Typography component={untuk ? 'label' : 'div'} htmlFor={untuk} id={id} variant="subtitle2" sx={{ display: 'block', mb: 0.75 }}>
    {children}
  </Typography>
);
Label.propTypes = { untuk: PropTypes.string, id: PropTypes.string, children: PropTypes.node.isRequired };

/** Galat di kiri, hitungan karakter di kanan. */
const BarisBawah = ({ id, galat, panjang, maks }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
    <Box sx={{ minWidth: 0 }}><GalatIsian id={id} pesan={galat} /></Box>
    <Typography variant="caption" sx={{ mt: 0.5, ml: 'auto', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }} color="textSecondary">
      {panjang}/{maks}
    </Typography>
  </Box>
);
BarisBawah.propTypes = { id: PropTypes.string, galat: PropTypes.string, panjang: PropTypes.number.isRequired, maks: PropTypes.number.isRequired };

/** Gagal memuat pilihan tingkat atau kelas: pesan dan tombol coba lagi. */
const GalatPilihan = ({ kueri, pesan }) => {
  // Saat luring kueri dijeda TanStack: bukan galat, tetapi daftarnya juga tidak akan datang.
  if (kueri.fetchStatus === 'paused' && !kueri.data) return <GalatIsian pesan="Sedang luring. Daftar dimuat saat tersambung lagi." />;
  if (!kueri.isError) return null;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <GalatIsian pesan={pesan} />
      <Button size="small" variant="text" onClick={() => kueri.refetch()} sx={AREA_SENTUH}>Coba lagi</Button>
    </Box>
  );
};
GalatPilihan.propTypes = { kueri: PropTypes.object.isRequired, pesan: PropTypes.string.isRequired };

const DialogBuatPengumuman = ({ open, onClose, penyimpanKunci, onBerhasil }) => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const zona = useSchoolTimezone();
  const queryClient = useQueryClient();
  const [isian, setIsian] = useState(isianAwal);
  const [sudahCoba, setSudahCoba] = useState(false);
  const [galatServer, setGalatServer] = useState(null);
  const [galatPilihan, setGalatPilihan] = useState(null);
  const [fokusGalat, setFokusGalat] = useState(0);
  const isiRef = useRef(null);
  const sedangKirim = useRef(false);

  const ubah = (perubahan) => {
    setIsian((lama) => ({ ...lama, ...perubahan }));
    setGalatServer(null);
    setGalatPilihan(null);
  };

  const tingkat = useQuery(opsiTingkat(axiosInstance, { enabled: open && isian.cakupan === 'tingkat' }));
  const kelas = useQuery(opsiKelasDropdown(axiosInstance, { enabled: open && isian.cakupan === 'kelas' }));

  // Ditunda sebagai teks supaya objek baru dengan isi sama tidak mengulang penundaan.
  const paramKini = JSON.stringify(paramPratinjau({ ...isian, ...pilihanTampil(isian, { tingkat: tingkat.data, kelas: kelas.data }) }));
  const paramTunda = useDebouncedValue(paramKini, 400);
  const param = JSON.parse(paramTunda);
  const pratinjau = useQuery({ ...opsiPratinjau(axiosInstance, param), enabled: open && param !== null });

  const mutasi = useMutation(jagaMutasiSesi({
    mutationFn: ({ badan, kunci }) => kirimPengumuman(axiosInstance, badan, kunci),
    onSuccess: (data, { badan }) => {
      penyimpanKunci.lepas(badan);
      queryClient.invalidateQueries({ queryKey: [...KUNCI_DAFTAR] });
      onBerhasil(badan, data);
    },
    onError: (galat, { badan }) => {
      const hasil = petaGalat(galat, 'kirim');
      if (hasil.gantiKunci) penyimpanKunci.lepas(badan);
      if (hasil.muatUlang) queryClient.invalidateQueries({ queryKey: [...KUNCI_DAFTAR] });
      setGalatServer(hasil);
      if (hasil.bidang) setFokusGalat((n) => n + 1);
    },
    onSettled: () => { sedangKirim.current = false; },
  }));
  const mengirim = mutasi.isPending;

  useEffect(() => {
    if (fokusGalat === 0) return;
    const sasaran = sasaranGalat(isiRef.current);
    sasaran?.scrollIntoView?.({ block: 'nearest' });
    sasaran?.focus?.();
  }, [fokusGalat]);

  const kirim = () => {
    if (sedangKirim.current) return;
    setSudahCoba(true);
    setGalatServer(null);
    if (Object.keys(validasiIsian(isian, { zona })).length > 0) {
      setFokusGalat((n) => n + 1);
      return;
    }
    const takCocok = periksaPilihan(isian, { tingkat: tingkat.data, kelas: kelas.data });
    if (takCocok) {
      if (takCocok.perubahan) setIsian((lama) => ({ ...lama, ...takCocok.perubahan }));
      setGalatPilihan(takCocok);
      setFokusGalat((n) => n + 1);
      return;
    }
    sedangKirim.current = true;
    const badan = bentukBadan(isian, zona);
    mutasi.mutate({ badan, kunci: penyimpanKunci.untuk(badan) });
  };

  const galatLokal = sudahCoba ? validasiIsian(isian, { zona }) : galatBatas(isian, { zona });
  const galatBidang = (nama) => (
    (galatPilihan?.bidang === nama ? galatPilihan.pesan : undefined)
    ?? galatLokal[nama]
    ?? (galatServer?.bidang === nama ? galatServer.pesan : undefined)
  );
  const idGalat = (nama) => (galatBidang(nama) ? `pgm-galat-${nama}` : undefined);
  const galatUmum = galatServer && !galatServer.bidang ? galatServer.pesan : undefined;

  const terjadwal = isian.waktu === 'jadwal';
  const waktuPratinjau = terjadwal ? formatWaktu(keIsoSekolah(isian.tanggal, isian.jam, zona), zona) : '';
  const daftarKelas = Array.isArray(kelas.data) ? kelas.data : [];
  const daftarTingkat = Array.isArray(tingkat.data) ? tingkat.data : [];

  let teksPenerima = 'Pilih tujuan dan cakupan untuk melihat jumlah penerima.';
  if (isian.cakupan === 'kelas' && isian.kelasIds.length > MAKS_KELAS) teksPenerima = 'Jumlah penerima tidak dihitung selama pilihan melebihi batas.';
  else if (paramKini !== 'null') {
    if (paramKini !== paramTunda) teksPenerima = 'Menghitung penerima...';
    else if (pratinjau.fetchStatus === 'paused' && !pratinjau.data) teksPenerima = 'Sedang luring. Jumlah penerima dihitung saat tersambung lagi.';
    else if (pratinjau.isFetching) teksPenerima = 'Menghitung penerima...';
    else if (pratinjau.isError) {
      const hasil = petaGalat(pratinjau.error);
      teksPenerima = hasil.belumTersedia ? 'Jumlah penerima belum tersedia.' : hasil.pesan;
    } else if (pratinjau.data) teksPenerima = teksPratinjau(pratinjau.data);
  }

  const gayaIsian = { '& .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: theme.admin.status.alpa } };

  return (
    <DialogDasbor
      open={open}
      onClose={onClose}
      sibuk={mengirim}
      judul="Buat pengumuman"
      galat={galatUmum ? <GalatIsian pesan={galatUmum} /> : null}
      batal={<Button variant="outlined" color="inherit" onClick={onClose} disabled={mengirim} sx={{ borderColor: w.garis }}>Batal</Button>}
      utama={(
        <Button
          variant="contained"
          color="primary"
          onClick={kirim}
          disabled={mengirim}
          startIcon={mengirim ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{ '&.Mui-disabled': { opacity: 0.55, color: w.utamaTeks, backgroundColor: w.utama } }}
        >
          {terjadwal ? 'Jadwalkan' : 'Kirim pengumuman'}
        </Button>
      )}
    >
      <Box ref={isiRef} sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, pt: 0.5 }}>
        <Box>
          <Label untuk="pgm-judul">Judul</Label>
          <TextField
            id="pgm-judul"
            fullWidth
            size="small"
            autoFocus
            value={isian.judul}
            onChange={(e) => ubah({ judul: e.target.value })}
            error={Boolean(galatBidang('judul'))}
            slotProps={{ htmlInput: { maxLength: MAKS_JUDUL, 'aria-required': true, 'aria-describedby': galatBidang('judul') ? 'pgm-galat-judul' : undefined } }}
            sx={gayaIsian}
          />
          <BarisBawah id="pgm-galat-judul" galat={galatBidang('judul')} panjang={isian.judul.length} maks={MAKS_JUDUL} />
        </Box>

        <Box>
          <Label untuk="pgm-isi">Isi pengumuman</Label>
          <TextField
            id="pgm-isi"
            fullWidth
            multiline
            minRows={4}
            maxRows={10}
            value={isian.isi}
            onChange={(e) => ubah({ isi: e.target.value })}
            error={Boolean(galatBidang('isi'))}
            slotProps={{ htmlInput: { maxLength: MAKS_ISI, 'aria-required': true, 'aria-describedby': galatBidang('isi') ? 'pgm-galat-isi' : undefined } }}
            // Tema aplikasi memberi padding pada textarea di dalam root yang sudah berpadding: cukup satu.
            sx={{ ...gayaIsian, '& .MuiInputBase-inputMultiline': { p: 0 } }}
          />
          <BarisBawah id="pgm-galat-isi" galat={galatBidang('isi')} panjang={isian.isi.length} maks={MAKS_ISI} />
        </Box>

        <Box component="fieldset" sx={KELOMPOK} tabIndex={-1} data-galat={galatBidang('tujuan') ? 'true' : undefined} aria-describedby={idGalat('tujuan')}>
          <Box component="legend" sx={LEGENDA}>Tujuan</Box>
          <Box sx={PILIHAN}>
            {TUJUAN.map((t) => (
              <FormControlLabel
                key={t.nilai}
                label={t.label}
                control={(
                  <Checkbox
                    checked={isian.tujuan.includes(t.nilai)}
                    onChange={(e) => ubah({
                      tujuan: e.target.checked ? [...isian.tujuan, t.nilai] : isian.tujuan.filter((n) => n !== t.nilai),
                    })}
                  />
                )}
              />
            ))}
          </Box>
          <GalatIsian id="pgm-galat-tujuan" pesan={galatBidang('tujuan')} />
        </Box>

        <Box component="fieldset" sx={KELOMPOK} tabIndex={-1} data-galat={galatBidang('cakupan') ? 'true' : undefined} aria-describedby={idGalat('cakupan')}>
          <Box component="legend" sx={LEGENDA}>Cakupan</Box>
          <RadioGroup row name="pgm-cakupan" value={isian.cakupan} onChange={(e) => ubah({ cakupan: e.target.value, tingkatId: '', kelasIds: [] })} sx={PILIHAN}>
            {CAKUPAN.map((c) => <FormControlLabel key={c.nilai} value={c.nilai} label={c.label} control={<Radio />} />)}
          </RadioGroup>
          <GalatIsian id="pgm-galat-cakupan" pesan={galatBidang('cakupan')} />

          {isian.cakupan === 'tingkat' && (
            <Box sx={{ mt: 1 }}>
              <Label id="pgm-label-tingkat">Tingkat</Label>
              <CustomSelect
                labelId="pgm-label-tingkat"
                fullWidth
                size="small"
                displayEmpty
                value={daftarTingkat.some((t) => t.id === isian.tingkatId) ? isian.tingkatId : ''}
                onChange={(e) => ubah({ tingkatId: e.target.value })}
                error={Boolean(galatBidang('tingkat'))}
                SelectDisplayProps={{ 'aria-invalid': Boolean(galatBidang('tingkat')), 'aria-describedby': idGalat('tingkat') }}
                renderValue={(nilai) => (
                  daftarTingkat.find((t) => t.id === nilai)?.nama_tingkat ?? (tingkat.isFetching ? 'Memuat tingkat...' : 'Pilih tingkat')
                )}
                sx={{ '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: theme.admin.status.alpa } }}
              >
                {daftarTingkat.length === 0 && <MenuItem disabled value="">Belum ada tingkat</MenuItem>}
                {daftarTingkat.map((t) => <MenuItem key={t.id} value={t.id} sx={{ minHeight: 40 }}>{t.nama_tingkat}</MenuItem>)}
              </CustomSelect>
              <GalatIsian id="pgm-galat-tingkat" pesan={galatBidang('tingkat')} />
              <GalatPilihan kueri={tingkat} pesan="Daftar tingkat gagal dimuat." />
            </Box>
          )}

          {isian.cakupan === 'kelas' && (
            <Box sx={{ mt: 1 }}>
              <Label untuk="pgm-kelas">Kelas</Label>
              <Autocomplete
                id="pgm-kelas"
                multiple
                disableCloseOnSelect
                size="small"
                options={daftarKelas}
                value={daftarKelas.filter((k) => isian.kelasIds.includes(k.id))}
                onChange={(_e, dipilih) => ubah({ kelasIds: dipilih.map((k) => k.id) })}
                getOptionLabel={(k) => String(k.nama_kelas ?? '')}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                loading={kelas.isFetching}
                loadingText="Memuat kelas..."
                noOptionsText="Kelas tidak ditemukan"
                clearText="Hapus semua pilihan"
                openText="Buka daftar kelas"
                closeText="Tutup daftar kelas"
                renderOption={({ key, ...props }, k, { selected }) => (
                  <Box component="li" key={key} {...props} sx={{ minHeight: 40, justifyContent: 'space-between !important', gap: 1 }}>
                    {k.nama_kelas}
                    {selected && <IconCheck size={16} stroke={1.6} aria-hidden="true" />}
                  </Box>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    inputProps={{ ...params.inputProps, 'aria-describedby': idGalat('kelas') }}
                    placeholder={isian.kelasIds.length ? '' : 'Pilih kelas'}
                    error={Boolean(galatBidang('kelas'))}
                    sx={gayaIsian}
                  />
                )}
              />
              <GalatIsian id="pgm-galat-kelas" pesan={galatBidang('kelas')} />
              <GalatPilihan kueri={kelas} pesan="Daftar kelas gagal dimuat." />
            </Box>
          )}

          <Typography role="status" variant="caption" component="p" color="textSecondary" sx={{ mt: 1 }}>{teksPenerima}</Typography>
        </Box>

        <Box component="fieldset" sx={KELOMPOK} tabIndex={-1} data-galat={galatBidang('jadwal') ? 'true' : undefined} aria-describedby={idGalat('jadwal')}>
          <Box component="legend" sx={LEGENDA}>Waktu kirim</Box>
          <RadioGroup row name="pgm-waktu" value={isian.waktu} onChange={(e) => ubah({ waktu: e.target.value })} sx={PILIHAN}>
            <FormControlLabel value="sekarang" label="Kirim sekarang" control={<Radio />} />
            <FormControlLabel value="jadwal" label="Jadwalkan" control={<Radio />} />
          </RadioGroup>
          {terjadwal && (
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 0.5 }}>
              <Box sx={{ flex: '1 1 180px' }}>
                <Label untuk="pgm-tanggal">Tanggal</Label>
                <IsianTanggalString
                  id="pgm-tanggal"
                  nilai={isian.tanggal}
                  onChange={(tanggal) => ubah({ tanggal })}
                  minDate={ymdKeTanggal(hariIni(zona))}
                  maxDate={ymdKeTanggal(hariIni(zona, Date.now() + MAKS_HARI_JADWAL * 86400000))}
                  error={Boolean(galatBidang('jadwal'))}
                  slotProps={{ textField: { size: 'small', sx: gayaIsian } }}
                />
              </Box>
              <Box sx={{ flex: '1 1 130px' }}>
                <Label untuk="pgm-jam">Jam ({TZ_LABEL[zona] ?? zona})</Label>
                <IsianJamString
                  id="pgm-jam"
                  nilai={isian.jam}
                  onChange={(jam) => ubah({ jam })}
                  error={Boolean(galatBidang('jadwal'))}
                  slotProps={{ textField: { size: 'small', sx: gayaIsian } }}
                />
              </Box>
            </Box>
          )}
          <GalatIsian id="pgm-galat-jadwal" pesan={galatBidang('jadwal')} />
        </Box>

        <Box component="section" aria-labelledby="pgm-label-tampilan">
          <Label id="pgm-label-tampilan">Tampilan di aplikasi</Label>
          <Box sx={{ border: `1px solid ${w.garis}`, borderRadius: '12px', bgcolor: w.kabut, p: 1.5 }}>
            <Box sx={{ bgcolor: w.kertas, border: `1px solid ${w.garis}`, borderRadius: '12px', p: 1.5, overflowWrap: 'anywhere' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 1 }}>
                <Typography variant="caption" component="span" color="textSecondary">Pengumuman sekolah</Typography>
                <Typography variant="caption" component="span" color="textSecondary">
                  {terjadwal ? (waktuPratinjau || 'Terjadwal') : 'Baru saja'}
                </Typography>
              </Box>
              <Typography variant="subtitle2" component="p" sx={{ mt: 0.5, color: isian.judul.trim() ? w.tinta900 : w.tinta500 }}>
                {isian.judul.trim() || 'Judul pengumuman'}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.25, whiteSpace: 'pre-wrap', color: isian.isi.trim() ? w.tinta700 : w.tinta500 }}>
                {isian.isi.trim() || 'Isi pengumuman tampil di sini.'}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>
    </DialogDasbor>
  );
};

DialogBuatPengumuman.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  penyimpanKunci: PropTypes.shape({ untuk: PropTypes.func.isRequired, lepas: PropTypes.func.isRequired }).isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogBuatPengumuman;
