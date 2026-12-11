// Bagian "Perangkat ajar" pada halaman Arsip guru (kontrak backend 28.11): pemilih tahun, daftar dokumen per
// semester, dan unduhan PDF serta Word versi terkirim. Satu GET per tahun yang dipilih; unduhan hanya saat diklik.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Chip, CircularProgress, MenuItem, Stack, Typography,
} from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import ChildCard from 'src/components/shared/ChildCard';
import {
  formatTersedia, galatDaftarPerangkat, kelompokPerSemesterPerangkat, kunciUnduhPerangkat, labelTahunPerangkat,
  ruteBelumAda, sasaranDokumen, tampilanStatus, tanggalUnggah, ukuranTerbaca, uraiArsipPerangkat,
  URL_ARSIP_PERANGKAT,
} from './arsipPerangkat';
import { GAYA_GALAT_DAFTAR } from './gayaGalatDaftar';
import useUnduhPerangkat from './useUnduhPerangkat';

export const KUNCI_KUERI_PERANGKAT = 'guru-arsip-perangkat';
const ID_JUDUL = 'judul-arsip-perangkat';
const ID_TAHUN = 'arsip-perangkat-tahun';
const ID_LABEL_TAHUN = `${ID_TAHUN}-label`;
const LARIK_KOSONG = Object.freeze([]);
// `id` null = tahun bawaan server; memilih tahun bawaan lagi memakai tembolok yang sama.
const PILIHAN_AWAL = Object.freeze({ id: null, bawaan: null, catatan: null });

const Kosong = ({ children }) => (
  <Typography align="center" sx={{ py: 4 }}>{children}</Typography>
);

Kosong.propTypes = { children: PropTypes.node };

const rincianVersi = (dokumen) => {
  if (!dokumen.versi) return 'Belum ada versi terkirim';
  const tanggal = tanggalUnggah(dokumen.diunggah);
  return tanggal ? `Versi ${dokumen.versi}, diunggah ${tanggal}` : `Versi ${dokumen.versi}`;
};

// Satu dokumen dengan tombol unduhnya. Tanpa hook: seluruh keadaan dipegang PerangkatArsip.
const KartuPerangkat = ({ dokumen, berjalan, onUnduh, pemberitahuan }) => {
  const status = tampilanStatus(dokumen.status);
  const format = formatTersedia(dokumen);
  const sasaran = sasaranDokumen(dokumen);
  // Ukuran yang tidak terbaca tidak ditampilkan sama sekali, bukan label format tanpa angka.
  const ukuran = format
    .map((f) => {
      const besar = ukuranTerbaca(dokumen[f.kunci]);
      return besar ? `${f.label} ${besar}` : '';
    })
    .filter(Boolean)
    .join(' · ');

  return (
    <ChildCard>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
          {dokumen.jenis}
        </Typography>
        <Chip size="small" variant="outlined" color={status.warna} label={status.label} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        {`${dokumen.mapel} · Kelas ${dokumen.kelas}`}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{rincianVersi(dokumen)}</Typography>
      {format.length > 0 ? (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {format.map((f) => {
              // Tombol yang berjalan tidak di-`disabled` supaya fokus papan ketik tetap; klik ulang diabaikan.
              const sedang = berjalan === kunciUnduhPerangkat(dokumen, f.kunci);
              return (
                <Button
                  key={f.kunci}
                  data-unduh={f.kunci}
                  size="small"
                  variant="outlined"
                  startIcon={sedang ? <CircularProgress size={16} /> : <IconDownload size={16} />}
                  disabled={Boolean(berjalan) && !sedang}
                  aria-disabled={sedang || undefined}
                  onClick={() => onUnduh(dokumen, f.kunci)}
                  aria-label={`${sedang ? 'Mengunduh' : 'Unduh'} ${f.label} ${sasaran}`}
                >
                  {`${sedang ? 'Mengunduh' : 'Unduh'} ${f.label}`}
                </Button>
              );
            })}
          </Box>
          {ukuran && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{ukuran}</Typography>
          )}
        </>
      ) : (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          Belum ada berkas yang dapat diunduh.
        </Typography>
      )}
      {pemberitahuan}
    </ChildCard>
  );
};

KartuPerangkat.propTypes = {
  dokumen: PropTypes.shape({
    dokumen_id: PropTypes.string.isRequired,
    jenis: PropTypes.string.isRequired,
    mapel: PropTypes.string.isRequired,
    kelas: PropTypes.string.isRequired,
    status: PropTypes.string,
    versi: PropTypes.number,
    diunggah: PropTypes.string,
  }).isRequired,
  berjalan: PropTypes.string,
  onUnduh: PropTypes.func.isRequired,
  pemberitahuan: PropTypes.node,
};

const PerangkatArsip = () => {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  // Keduanya milik satu akun: bila akun berganti selagi halaman terpasang, isinya tidak dipakai lagi.
  const [pilihanTersimpan, setPilihanTersimpan] = useState({ pemilik: userId, ...PILIHAN_AWAL });
  const [tahunTersimpan, setTahunTersimpan] = useState({ pemilik: userId, isi: LARIK_KOSONG });
  const pilihan = pilihanTersimpan.pemilik === userId ? pilihanTersimpan : PILIHAN_AWAL;
  const daftarTahun = tahunTersimpan.pemilik === userId ? tahunTersimpan.isi : LARIK_KOSONG;
  const setPilihan = (isi) => setPilihanTersimpan({ pemilik: userId, ...PILIHAN_AWAL, ...isi });
  const {
    berjalan, galat, tutupGalat, batalkan, unduh,
  } = useUnduhPerangkat(userId);

  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: [KUNCI_KUERI_PERANGKAT, userId, pilihan.id],
    queryFn: async ({ signal }) => {
      const params = pilihan.id ? { tahun_ajaran_id: pilihan.id } : undefined;
      return uraiArsipPerangkat((await axiosInstance.get(URL_ARSIP_PERANGKAT, { params, signal })).data);
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
    networkMode: 'always',
  });

  const galatDaftar = isError ? galatDaftarPerangkat(error) : null;

  // 403 = akses dicabut: persona disegarkan, lalu pagar rute mengarahkan ke portal yang masih dipegang.
  const ditolak = galatDaftar?.jenis === 'ditolak';
  useEffect(() => {
    if (ditolak) queryClient.invalidateQueries({ queryKey: ['konteks'] });
  }, [ditolak, queryClient]);

  // Tahun yang bukan pilihan (404 berkode): kembali ke tahun bawaan server, bukan halaman galat.
  if (galatDaftar?.jenis === 'tahun' && pilihan.id !== null) {
    setPilihan({ bawaan: pilihan.bawaan, catatan: `${galatDaftar.pesan} Ditampilkan tahun ajaran bawaan.` });
  }

  // Disimpan terpisah supaya pemilih tahun tidak hilang selama memuat atau saat galat.
  if (data && data.tahunAjaran !== daftarTahun) setTahunTersimpan({ pemilik: userId, isi: data.tahunAjaran });

  const dokumenTampil = isPending || isError ? LARIK_KOSONG : data.dokumen;
  const tahunTampil = pilihan.id ?? data?.dipilih ?? pilihan.bawaan ?? '';

  const pilihTahun = (id) => {
    const bawaan = pilihan.bawaan ?? data?.dipilih ?? null;
    batalkan();
    setPilihan({ bawaan, id: id === bawaan ? null : id });
  };

  const kembaliKeBawaan = () => {
    batalkan();
    setPilihan({ bawaan: pilihan.bawaan });
  };

  // Pesan tampil di kartu asalnya; bila kartunya tidak sedang tampil, di atas daftar.
  const pemberitahuan = galat && (
    <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={tutupGalat} sx={{ mt: 1.5 }}>
      {galat.pesan}
    </AlertOtomatis>
  );
  const adaKartuAsal = Boolean(galat) && dokumenTampil.some((d) => d.dokumen_id === galat.asal);

  if (isError && ruteBelumAda(error)) return null;

  const isi = () => {
    if (isPending) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress aria-label="Memuat daftar perangkat ajar" />
        </Box>
      );
    }
    if (isError) {
      const tombol = {
        umum: ['Coba lagi', () => refetch()],
        tahun: ['Coba lagi', () => refetch()],
        // Permintaan tahun bawaan sendiri yang ditolak: kembali ke bawaan tidak mengubah apa pun, jadi diulang.
        parameter: pilihan.id === null ? ['Coba lagi', () => refetch()] : ['Tampilkan tahun bawaan', kembaliKeBawaan],
      }[galatDaftar.jenis];
      return (
        <Alert
          severity="error"
          sx={GAYA_GALAT_DAFTAR}
          action={tombol ? (
            <Button color="inherit" size="small" onClick={tombol[1]} sx={{ whiteSpace: 'nowrap' }}>{tombol[0]}</Button>
          ) : undefined}
        >
          {galatDaftar.pesan}
        </Alert>
      );
    }
    if (!data.dipilih || !data.tahunAjaran.length) return <Kosong>Belum ada perangkat ajar yang diunggah.</Kosong>;
    if (!dokumenTampil.length) return <Kosong>Belum ada perangkat ajar pada tahun ajaran ini.</Kosong>;
    return (
      <Stack spacing={3}>
        {kelompokPerSemesterPerangkat(dokumenTampil).map((kelompok) => (
          <Box key={kelompok.id}>
            <Typography variant="h6" component="h3" sx={{ mb: 1, overflowWrap: 'anywhere' }}>{kelompok.judul}</Typography>
            <Stack spacing={2}>
              {kelompok.dokumen.map((dokumen) => (
                <KartuPerangkat
                  key={dokumen.dokumen_id}
                  dokumen={dokumen}
                  berjalan={berjalan}
                  onUnduh={unduh}
                  pemberitahuan={adaKartuAsal && galat.asal === dokumen.dokumen_id ? pemberitahuan : null}
                />
              ))}
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  };

  return (
    <Box component="section" aria-labelledby={ID_JUDUL}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography id={ID_JUDUL} variant="h5" component="h2">Perangkat ajar</Typography>
          <Typography variant="body2" color="text.secondary">
            Perangkat ajar yang pernah diunggah, versi terkirim terakhir dalam bentuk PDF dan Word.
          </Typography>
        </Box>
        {daftarTahun.length > 0 && (
          <Box sx={{ minWidth: 220, width: { xs: '100%', sm: 'auto' } }}>
            <CustomFormLabel id={ID_LABEL_TAHUN} htmlFor={ID_TAHUN} sx={{ mt: 0 }}>Tahun ajaran perangkat ajar</CustomFormLabel>
            <CustomSelect
              id={ID_TAHUN}
              labelId={ID_LABEL_TAHUN}
              size="small"
              fullWidth
              value={daftarTahun.some((t) => t.id === tahunTampil) ? tahunTampil : ''}
              onChange={(e) => pilihTahun(e.target.value)}
            >
              {daftarTahun.map((tahun) => (
                <MenuItem key={tahun.id} value={tahun.id}>{labelTahunPerangkat(tahun)}</MenuItem>
              ))}
            </CustomSelect>
          </Box>
        )}
      </Box>
      {pilihan.catatan && (
        <AlertOtomatis severity="info" tombolTutup onTutup={() => setPilihan({ id: pilihan.id, bawaan: pilihan.bawaan })} sx={{ mb: 2 }}>
          {pilihan.catatan}
        </AlertOtomatis>
      )}
      {!adaKartuAsal && pemberitahuan}
      {isi()}
    </Box>
  );
};

export default PerangkatArsip;
