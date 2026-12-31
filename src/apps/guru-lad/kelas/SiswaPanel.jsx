import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation } from '@tanstack/react-query';
import {
  Alert, Box, Button, IconButton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconPencil, IconTrash } from '@tabler/icons-react';
import {
  uraiDaftarSiswa, pisahDuplikat, kePayloadSiswa, MAKS_SISWA_PER_PERMINTAAN,
} from '../nilai/tempel';
import {
  tambahSiswa, ubahSiswa, hapusSiswa, pesanGalat,
} from '../api';
import FormDialog from '../komponen/FormDialog';
import HapusDialog from '../komponen/HapusDialog';
import JudulTab from '../komponen/JudulTab';
import KolomIsian from '../komponen/KolomIsian';
import TandaKeluar from '../komponen/TandaKeluar';
import { gayaKartu, warnaRingkasan } from '../ringkasan/gayaRingkasan';
import useSegarkanIzin from '../useSegarkanIzin';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';

/**
 * `readOnly`: kelas contoh. `kelolaMurid` false: identitas murid dikelola Abseninaja (akun sekolah atau kelas terkunci),
 * jadi tanpa tambah, ubah, dan hapus; daftar tetap dapat dibaca.
 */
export default function SiswaPanel({
  kelasId, siswa, readOnly, kelolaMurid = true, onBerubah,
}) {
  const w = warnaRingkasan(useTheme());
  const bisaTulis = !readOnly && kelolaMurid;
  const [teks, setTeks] = useState('');
  const [galat, setGalat] = useState('');
  const [ubah, setUbah] = useState(null);
  const [hapus, setHapus] = useState(null);
  const hasil = useMemo(() => uraiDaftarSiswa(teks), [teks]);
  // Baris yang identik dengan siswa yang sudah ada dilewati; NIS bentrok dengan nama berbeda diblokir.
  const pilah = useMemo(() => pisahDuplikat(hasil.rincian, siswa), [hasil, siswa]);
  const baru = useMemo(() => kePayloadSiswa(pilah.tambah), [pilah]);

  const segarkanIzin = useSegarkanIzin();
  // Galat dialog tetap diteruskan ke dialognya.
  const tolak = (error) => { segarkanIzin(error); throw error; };

  const tambah = useMutation({
    mutationFn: () => tambahSiswa(kelasId, baru),
    onSuccess: () => { setTeks(''); setGalat(''); onBerubah(); },
    onError: (error) => { segarkanIzin(error); setGalat(pesanGalat(error)); },
  });

  const terlaluBanyak = siswa.length + baru.length > MAKS_SISWA_PER_PERMINTAAN;
  const pesanTambah = galat && <AlertOtomatis severity="error" onTutup={() => setGalat('')}>{galat}</AlertOtomatis>;

  return (
    <Stack spacing={3}>
      <JudulTab
        judul="Daftar murid"
        keterangan={readOnly
          ? 'Murid di kelas ini. Kelas kasus hanya dapat dilihat.'
          : kelolaMurid
            ? 'Murid di kelas ini. Nomor urut menjadi nomor absen di semua tab.'
            : 'Murid di kelas ini. Daftar murid berasal dari Abseninaja dan diubah admin sekolah. Nomor urut menjadi nomor absen di semua tab.'}
      />
      {bisaTulis && (
        <Box sx={{ ...gayaKartu(w), p: { xs: 2, md: '20px 24px' }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ borderRadius: 0 }}>
            <Typography component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.5, color: w.ink }}>Tambah murid</Typography>
            <Typography sx={{ fontSize: 14, lineHeight: 1.5, color: w.sekunder, mt: 0.5, maxWidth: '80ch' }}>
              Tempel dari Excel: satu murid per baris, nama lalu NISN dipisah tab (NISN boleh kosong). NISN tidak boleh sama dengan murid lain di kelas ini.
            </Typography>
          </Box>
          <KolomIsian
            id="tempel-siswa"
            label="Daftar murid yang akan ditambahkan"
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            multiline
            rows={4}
            placeholder={'Ahmad Fauzi\t0012345678\nSiti Aminah\t0012345679'}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <Button
              variant="contained"
              disabled={baru.length === 0 || hasil.galat.length > 0 || pilah.bentrok.length > 0 || terlaluBanyak || tambah.isPending}
              onClick={() => tambah.mutate()}
              sx={{ boxShadow: 'none', '&.Mui-disabled': { bgcolor: w.primer, color: w.diPrimer, opacity: 0.6 } }}
            >
              {tambah.isPending ? 'Menyimpan...' : (baru.length > 0 ? `Tambah ${baru.length} murid` : 'Tambah murid')}
            </Button>
            {hasil.galat.length > 0 && (
              <Typography sx={{ fontSize: '1rem' }} color="error">
                Baris {hasil.galat.map((g) => `${g.baris} (${g.pesan})`).join(', ')}
              </Typography>
            )}
            {terlaluBanyak && (
              <Typography sx={{ fontSize: '1rem' }} color="error">
                Jumlah murid per kelas paling banyak {MAKS_SISWA_PER_PERMINTAAN}.
              </Typography>
            )}
            {pilah.dilewati.length > 0 && (
              <Typography sx={{ fontSize: '1rem', color: w.sekunder }}>
                {baru.length === 0 && pilah.bentrok.length === 0
                  ? 'Semua murid pada tempelan ini sudah ada di daftar.'
                  : `${pilah.dilewati.length} murid sudah ada di daftar dan akan dilewati.`}
              </Typography>
            )}
          </Stack>
          {pilah.bentrok.length > 0 && (
            <Alert severity="error">
              <Typography variant="body2" fontWeight={700}>
                NISN berikut sudah dipakai murid lain dengan nama berbeda. Perbaiki NISN-nya atau hapus barisnya, lalu coba lagi.
              </Typography>
              {pilah.bentrok.slice(0, 5).map((b) => (
                <Typography variant="body2" key={b.baris}>
                  {`Baris ${b.baris}: ${b.nama} memakai NISN ${b.nis}, yang sudah dipakai ${b.dipakaiOleh}${b.asal === 'daftar' ? '' : ' pada baris tempelan sebelumnya'}.`}
                </Typography>
              ))}
              {pilah.bentrok.length > 5 && (
                <Typography variant="body2">{`dan ${pilah.bentrok.length - 5} baris lainnya.`}</Typography>
              )}
            </Alert>
          )}
          {pesanTambah}
        </Box>
      )}

      {/* Izin yang baru dibaca ulang menyembunyikan formulirnya; pesan penolakannya tidak ikut hilang. */}
      {!bisaTulis && pesanTambah}

      <Box>
        {siswa.length === 0 ? (
          <Alert severity="info">Belum ada murid.</Alert>
        ) : (
          <Box sx={{ ...gayaKartu(w), overflow: 'hidden' }}>
            <TableContainer>
              <Table aria-label="Daftar murid" sx={{ '& th, & td': { px: { xs: 1.25, sm: 2 } } }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: { xs: 48, sm: 72 } }}>No</TableCell>
                    <TableCell>Nama</TableCell>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>NISN</TableCell>
                    {bisaTulis && <TableCell align="center" sx={{ width: { xs: 96, sm: 112 }, whiteSpace: 'nowrap' }}>Aksi</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {siswa.map((s) => (
                    <TableRow key={s.id} hover sx={{ '& td': { verticalAlign: 'middle' } }}>
                      <TableCell sx={{ color: w.sekunder }}>{s.urutan}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {s.nama}
                        <TandaKeluar tanggal={s.keluar_pada} />
                        {/* Di ponsel kolom NISN disembunyikan; nomornya tampil di bawah nama. */}
                        {s.nis && (
                          <Typography component="span" sx={{ display: { xs: 'block', sm: 'none' }, fontSize: '0.9375rem', fontWeight: 400, color: w.sekunder }}>
                            {`NISN ${s.nis}`}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{s.nis ?? ''}</TableCell>
                      {bisaTulis && (
                        <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title="Ubah">
                            <IconButton size="small" aria-label={`Ubah ${s.nama}`} onClick={() => setUbah(s)}>
                              <IconPencil size={20} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Hapus">
                            <IconButton size="small" aria-label={`Hapus ${s.nama}`} onClick={() => setHapus(s)}>
                              <IconTrash size={20} />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}
      </Box>

      {/* Dialog yang sedang terbuka tidak dilepas saat izin berubah, supaya pesan penolakannya terbaca. */}
      {(bisaTulis || ubah) && (
      <FormDialog
        buka={Boolean(ubah)}
        judul="Ubah murid"
        bidang={[{ kunci: 'nama', label: 'Nama', wajib: true }, { kunci: 'nis', label: 'NISN' }]}
        awal={ubah ? { nama: ubah.nama, nis: ubah.nis ?? '' } : undefined}
        onTutup={() => setUbah(null)}
        onSimpan={async (n) => {
          await ubahSiswa(kelasId, ubah.id, { nama: n.nama, nis: String(n.nis ?? '').trim() === '' ? null : n.nis }).catch(tolak);
          onBerubah();
        }}
      />
      )}
      {(bisaTulis || hapus) && (
      <HapusDialog
        buka={Boolean(hapus)}
        judul="Hapus murid"
        uraian={hapus ? `Hapus ${hapus.nama} dari kelas ini?` : ''}
        onTutup={() => setHapus(null)}
        onHapus={async (konfirmasi) => {
          await hapusSiswa(kelasId, hapus.id, konfirmasi).catch(tolak);
          onBerubah();
        }}
      />
      )}
    </Stack>
  );
}

SiswaPanel.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  siswa: PropTypes.array.isRequired,
  readOnly: PropTypes.bool,
  kelolaMurid: PropTypes.bool,
  onBerubah: PropTypes.func.isRequired,
};
