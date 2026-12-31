// "Berlaku Untuk" pada formulir agenda: semua sekolah, tingkat, kelas, atau gabungan. Aturannya di aturanCakupan.
// Sekolah besar (ratusan kelas): kelompok kelas tertutup sehingga kotak centangnya tidak digambar sebelum dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, FormGroup, FormHelperText, MenuItem, TextField,
} from '@mui/material';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import {
  MODE_CAKUPAN, cariKelas, pakaiKelas, pakaiTingkat, ringkasanPilihan,
} from 'src/apps/agenda-akademik/aturanCakupan';

/** Sampai sejumlah ini semua kelas langsung terlihat. */
const KELAS_LANGSUNG_TAMPIL = 40;

const SX_DAFTAR = { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', columnGap: 1 };

const ubahAnggota = (daftar, ids, pilih) => (
  pilih ? [...new Set([...daftar, ...ids])] : daftar.filter((id) => !ids.includes(id))
);

const PemilihCakupan = ({
  cakupan, sasaran, memuat = false, galat = '', galatPilihan, tanpaSasaran = false, onUbah, onMuatUlang,
}) => {
  const [cari, setCari] = useState('');
  const [buka, setBuka] = useState({});
  const { mode } = cakupan;
  const tingkat = sasaran.tingkat.filter((t) => t.id !== null);
  const jumlahKelas = sasaran.tingkat.reduce((jumlah, t) => jumlah + t.kelas.length, 0);
  const kelompok = pakaiKelas(mode) ? cariKelas(sasaran, cari) : [];
  const tingkatTanpaKelas = pakaiKelas(mode) && !cari.trim() ? tingkat.filter((t) => t.kelas.length === 0) : [];
  const terpilihKelas = new Set(cakupan.kelas_ids);
  const tingkatPenuh = new Set(pakaiTingkat(mode) ? cakupan.tingkat_ids : []);

  const ubah = (bidang, ids, pilih) => onUbah((lama) => ({ ...lama, [bidang]: ubahAnggota(lama[bidang], ids, pilih) }));

  return (
    <Box>
      <CustomFormLabel id="label-agenda-cakupan" sx={{ mt: 1.85 }}>Berlaku Untuk</CustomFormLabel>
      <CustomSelect
        labelId="label-agenda-cakupan"
        name="cakupan"
        value={mode}
        onChange={(e) => onUbah((lama) => ({ ...lama, mode: e.target.value }))}
        error={Boolean(galatPilihan)}
        fullWidth
      >
        {MODE_CAKUPAN.map((m) => <MenuItem key={m.nilai} value={m.nilai}>{m.label}</MenuItem>)}
      </CustomSelect>
      <FormHelperText error={Boolean(galatPilihan)} role={galatPilihan ? 'alert' : undefined}>
        {galatPilihan ?? ringkasanPilihan(cakupan, sasaran)}
      </FormHelperText>

      {tanpaSasaran ? (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Tingkat atau kelas agenda ini sudah dihapus, jadi agenda tidak berlaku untuk siapa pun. Pilih sasaran baru.
        </Alert>
      ) : null}

      {mode !== 'semua' && memuat ? <CircularProgress size={24} aria-label="Memuat tingkat dan kelas" sx={{ mt: 1 }} /> : null}
      {mode !== 'semua' && galat ? (
        <Alert severity="error" sx={{ mt: 1 }} action={<Button color="inherit" size="small" onClick={onMuatUlang}>Coba lagi</Button>}>
          {galat}
        </Alert>
      ) : null}
      {mode !== 'semua' && !memuat && !galat && tingkat.length === 0 ? (
        <Alert severity="info" sx={{ mt: 1 }}>Belum ada tingkat kelas. Tambahkan dulu di menu Tingkat.</Alert>
      ) : null}

      {pakaiTingkat(mode) && tingkat.length > 0 ? (
        <FormGroup sx={SX_DAFTAR} role="group" aria-label="Pilih tingkat">
          {tingkat.map((t) => (
            <FormControlLabel
              key={t.id}
              label={`Tingkat ${t.nama}`}
              control={(
                <Checkbox
                  checked={tingkatPenuh.has(t.id)}
                  onChange={(e) => ubah('tingkat_ids', [t.id], e.target.checked)}
                />
              )}
            />
          ))}
        </FormGroup>
      ) : null}

      {tingkatTanpaKelas.map((t) => (
        <FormHelperText key={t.id}>{`${t.nama}: Belum ada kelas pada tingkat ini`}</FormHelperText>
      ))}

      {pakaiKelas(mode) && jumlahKelas > 0 ? (
        <Box sx={{ mt: 1 }}>
          <TextField
            size="small"
            fullWidth
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            label="Cari kelas"
          />
          <Box sx={{ maxHeight: 260, overflowY: 'auto', mt: 1 }}>
            {kelompok.length === 0 ? <FormHelperText>Tidak ada kelas yang cocok.</FormHelperText> : null}
            {kelompok.map((t) => {
              const ids = t.kelas.map((k) => k.id);
              const lewatTingkat = t.id !== null && tingkatPenuh.has(t.id);
              const dipilih = lewatTingkat ? ids.length : ids.filter((id) => terpilihKelas.has(id)).length;
              const terbuka = Boolean(cari.trim()) || (buka[t.id] ?? jumlahKelas <= KELAS_LANGSUNG_TAMPIL);
              return (
                <Box key={t.id ?? 'lain'}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <FormControlLabel
                      label={`Semua kelas ${t.nama}${cari.trim() ? ' yang cocok' : ''} (${dipilih}/${ids.length})`}
                      control={(
                        <Checkbox
                          checked={dipilih === ids.length}
                          indeterminate={dipilih > 0 && dipilih < ids.length}
                          disabled={lewatTingkat}
                          onChange={(e) => ubah('kelas_ids', ids, e.target.checked)}
                        />
                      )}
                    />
                    {cari.trim() ? null : (
                      <Button
                        type="button"
                        size="small"
                        aria-expanded={terbuka}
                        aria-label={`${terbuka ? 'Tutup' : 'Lihat'} daftar kelas ${t.nama}`}
                        onClick={() => setBuka((lama) => ({ ...lama, [t.id]: !terbuka }))}
                      >
                        {terbuka ? 'Tutup' : 'Lihat'}
                      </Button>
                    )}
                  </Box>
                  {terbuka ? (
                    <FormGroup sx={{ ...SX_DAFTAR, pl: 3 }}>
                      {t.kelas.map((k) => (
                        <FormControlLabel
                          key={k.id}
                          label={k.nama}
                          control={(
                            <Checkbox
                              size="small"
                              checked={lewatTingkat || terpilihKelas.has(k.id)}
                              disabled={lewatTingkat}
                              onChange={(e) => ubah('kelas_ids', [k.id], e.target.checked)}
                            />
                          )}
                        />
                      ))}
                    </FormGroup>
                  ) : null}
                </Box>
              );
            })}
          </Box>
          <FormHelperText>Kelas yang dibuat nanti tidak ikut. Untuk seluruh tingkat, pilih tingkatnya.</FormHelperText>
        </Box>
      ) : null}
    </Box>
  );
};

PemilihCakupan.propTypes = {
  cakupan: PropTypes.shape({
    mode: PropTypes.string.isRequired, tingkat_ids: PropTypes.array.isRequired, kelas_ids: PropTypes.array.isRequired,
  }).isRequired,
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }).isRequired,
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  galatPilihan: PropTypes.string,
  tanpaSasaran: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onMuatUlang: PropTypes.func,
};

export default PemilihCakupan;
