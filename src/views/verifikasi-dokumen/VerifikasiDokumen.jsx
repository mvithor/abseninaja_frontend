// Halaman publik `/verifikasi/:nomor` (VD-W): menjawab apakah dokumen yang diterbitkan Abseninaja asli.
// Tanpa login, tanpa menu, tanpa sidebar. Kode cek dari QR (`#kode=...`) hanya hidup di memori hook; tidak pernah
// masuk DOM, judul tab, query halaman, konsol, atau penyimpanan. Kontrak: operasional.MD backend bagian 48.6.

import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Box, Button, CircularProgress, TextField, Typography } from '@mui/material';
import { IconAlertTriangle, IconCircleCheck, IconInfoCircle } from '@tabler/icons-react';
import {
  JUDUL_HALAMAN, PESAN, formatKetikan, formatTanggalIndonesia, formatWaktuTerbit, kodeBerstrip, normalisasiKode, pesanTunggu,
} from 'src/apps/verifikasi-dokumen/aturanVerifikasi';
import { useVerifikasiDokumen } from 'src/apps/verifikasi-dokumen/useVerifikasiDokumen';

// Meta halaman selama aktif: tanpa indeks mesin pencari dan tanpa Referer pada permintaan keluar.
function usePetaHalaman() {
  useEffect(() => {
    const judulLama = document.title;
    document.title = JUDUL_HALAMAN;
    const dibuat = [['robots', 'noindex,nofollow'], ['referrer', 'no-referrer']].map(([nama, isi]) => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', nama);
      meta.setAttribute('content', isi);
      document.head.appendChild(meta);
      return meta;
    });
    return () => {
      dibuat.forEach((meta) => meta.parentNode?.removeChild(meta));
      document.title = judulLama;
    };
  }, []);
}

const gayaJudulHasil = { fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.5rem' }, lineHeight: 1.3, outline: 'none' };

function Baris({ label, children }) {
  return (
    <Box sx={{ py: 1.25, borderTop: 1, borderColor: 'divider' }}>
      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
      <Typography component="dd" variant="body1" sx={{ m: 0, overflowWrap: 'anywhere' }}>{children}</Typography>
    </Box>
  );
}

function HasilDokumen({ dokumen, judulRef }) {
  const dicabut = dokumen.status === 'DICABUT';
  const periode = `${formatTanggalIndonesia(dokumen.periode.mulai)} sampai ${formatTanggalIndonesia(dokumen.periode.selesai)}`;
  return (
    <Box>
      <Box
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5, p: 2, mb: 2, borderRadius: 1, border: 2,
          borderColor: dicabut ? 'error.main' : 'success.main',
        }}
      >
        {dicabut
          ? <IconAlertTriangle size={32} aria-hidden="true" color="currentColor" style={{ flexShrink: 0 }} />
          : <IconCircleCheck size={32} aria-hidden="true" color="currentColor" style={{ flexShrink: 0 }} />}
        <Typography component="h2" tabIndex={-1} ref={judulRef} sx={gayaJudulHasil}>
          {dicabut ? 'Dokumen telah dicabut' : 'Dokumen asli'}
        </Typography>
      </Box>
      {dicabut && (
        <Typography sx={{ mb: 2, fontWeight: 600 }}>
          Dokumen ini sudah dicabut oleh penerbit dan tidak boleh dipakai.
        </Typography>
      )}
      <Typography component="h3" variant="h6" sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>{dokumen.judul}</Typography>
      <Box component="dl" sx={{ m: 0 }}>
        <Baris label="Jenis dokumen">{dokumen.jenisLabel}</Baris>
        <Baris label="Sekolah">{dokumen.sekolah}</Baris>
        <Baris label="Periode">{periode}</Baris>
        <Baris label="Diterbitkan pada">{formatWaktuTerbit(dokumen.diterbitkanPada)}</Baris>
        <Baris label="Penerbit">
          {dokumen.penerbit.nama}
          {dokumen.penerbit.jabatan ? <Box component="span" sx={{ display: 'block', color: 'text.secondary' }}>{dokumen.penerbit.jabatan}</Box> : null}
        </Baris>
      </Box>
    </Box>
  );
}

const ID_KODE = 'kode-cek';
const ID_BANTUAN = 'kode-cek-bantuan';

function FormKode({
  nilai, setNilai, terkunci, sisaTunggu, onPeriksa,
}) {
  const [galat, setGalat] = useState('');
  const inputRef = useRef(null);
  const kirim = (peristiwa) => {
    peristiwa.preventDefault();
    if (terkunci) return;
    const tolak = (pesan) => {
      setGalat(pesan);
      // Fokus kembali ke kolom agar pembaca layar mengumumkan galatnya lewat `aria-describedby` dan `role="alert"`.
      inputRef.current?.focus();
    };
    if (normalisasiKode(nilai) === '') { tolak(PESAN.kodeKosong); return; }
    const kode = kodeBerstrip(nilai);
    if (kode === null) { tolak(PESAN.kodeBentuk); return; }
    setGalat('');
    setNilai('');
    onPeriksa(kode);
  };
  const ada = galat !== '';
  return (
    <Box component="form" onSubmit={kirim} noValidate displayPrint="none" sx={{ mt: 2 }}>
      <TextField
        id={ID_KODE}
        label="Kode cek"
        value={nilai}
        onChange={(peristiwa) => setNilai(formatKetikan(peristiwa.target.value))}
        error={ada}
        placeholder="ABCD-EFGH-JKMN"
        autoComplete="off"
        fullWidth
        inputRef={inputRef}
        slotProps={{
          htmlInput: {
            autoComplete: 'off',
            autoCapitalize: 'characters',
            autoCorrect: 'off',
            spellCheck: false,
            maxLength: 14,
            'aria-invalid': ada,
            'aria-describedby': ID_BANTUAN,
            style: { fontFamily: 'monospace', letterSpacing: '0.08em' },
          },
        }}
      />
      <Typography
        id={ID_BANTUAN}
        role={ada ? 'alert' : undefined}
        variant="body2"
        color="text.secondary"
        sx={{ mt: 0.75, fontWeight: ada ? 600 : 400, color: ada ? 'text.primary' : undefined }}
      >
        {galat || 'Tercetak di halaman terakhir PDF, berformat ABCD-EFGH-JKMN.'}
      </Typography>
      {sisaTunggu > 0 && <Typography sx={{ mt: 1.5 }}>{pesanTunggu(sisaTunggu)}</Typography>}
      <Button type="submit" variant="contained" fullWidth disabled={terkunci} sx={{ mt: 2 }}>Periksa</Button>
    </Box>
  );
}

function Halaman({ nomor, klien }) {
  usePetaHalaman();
  const {
    fase, dokumen, pesan, asal, nomorBenar, terkunci, sisaDetik, fokus, periksa, cobaLagi,
  } = useVerifikasiDokumen({ nomor, klien });
  const judulRef = useRef(null);
  const [nilaiKode, setNilaiKode] = useState('');
  const propForm = {
    nilai: nilaiKode, setNilai: setNilaiKode, onPeriksa: periksa, sisaTunggu: sisaDetik,
  };

  // Sesudah jawaban (atau penolakan karena tenggat): fokus ke judul hasil atau pesan galat.
  useEffect(() => {
    if (fokus > 0) judulRef.current?.focus();
  }, [fokus]);

  const memuat = fase === 'memuat';
  const tunggu = fase === 'tunggu';
  const tungguAktif = tunggu && terkunci;

  let isi = null;
  if (fase === 'ok') {
    isi = <HasilDokumen dokumen={dokumen} judulRef={judulRef} />;
  } else if (fase === 'tidak-ditemukan') {
    isi = (
      <>
        <Box role="alert" sx={{ display: 'flex', gap: 1.5, p: 2, borderRadius: 1, border: 2, borderColor: 'error.main' }}>
          <IconAlertTriangle size={28} aria-hidden="true" color="currentColor" style={{ flexShrink: 0 }} />
          <Typography component="h2" tabIndex={-1} ref={judulRef} sx={{ ...gayaJudulHasil, fontSize: '1.125rem' }}>{PESAN.tidakDitemukan}</Typography>
        </Box>
        {nomorBenar && <FormKode {...propForm} terkunci={terkunci} />}
      </>
    );
  } else if (fase === 'sibuk' || fase === 'galat' || tunggu) {
    const judul = tunggu ? 'Terlalu banyak pemeriksaan' : (fase === 'sibuk' ? PESAN.sibuk : pesan);
    isi = (
      <>
        <Box role="alert" sx={{ display: 'flex', gap: 1.5, p: 2, borderRadius: 1, border: 2, borderColor: 'warning.main' }}>
          <IconAlertTriangle size={28} aria-hidden="true" color="currentColor" style={{ flexShrink: 0 }} />
          <Typography component="h2" tabIndex={-1} ref={judulRef} sx={{ ...gayaJudulHasil, fontSize: '1.125rem' }}>{judul}</Typography>
        </Box>
        {tunggu && (
          <Typography sx={{ mt: 1.5 }}>{tungguAktif ? pesanTunggu(sisaDetik) : 'Waktu tunggu selesai. Pemeriksaan dapat diulang.'}</Typography>
        )}
        <Button variant="contained" fullWidth onClick={cobaLagi} disabled={tungguAktif} displayPrint="none" sx={{ mt: 2 }}>
          {tungguAktif ? `Coba lagi dalam ${sisaDetik} detik` : 'Coba lagi'}
        </Button>
      </>
    );
  } else if (fase === 'form') {
    isi = (
      <>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
          <IconInfoCircle size={24} aria-hidden="true" color="currentColor" style={{ flexShrink: 0, marginTop: 2 }} />
          <Typography>Masukkan kode cek untuk memeriksa keaslian dokumen ini.</Typography>
        </Box>
        <FormKode {...propForm} terkunci={terkunci} />
      </>
    );
  } else if (memuat && asal === 'formulir') {
    // Dikirim dari formulir: formulir tetap tampak, tombolnya terkunci selama menunggu jawaban.
    isi = <FormKode {...propForm} terkunci />;
  }

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: { xs: 'flex-start', sm: 'center' },
        p: { xs: 2, sm: 3 }, bgcolor: 'background.default', color: 'text.primary', boxSizing: 'border-box',
        '@media print': { minHeight: 'auto', p: 0, bgcolor: '#fff', color: '#000' },
      }}
    >
      <Box
        sx={{
          width: '100%', maxWidth: 560, minWidth: 0, p: { xs: 2, sm: 3 }, borderRadius: 2, border: 1, borderColor: 'divider',
          bgcolor: 'background.paper', boxSizing: 'border-box',
          '@media print': { maxWidth: 'none', border: 0, p: 0, bgcolor: '#fff' },
        }}
      >
        <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>{JUDUL_HALAMAN}</Typography>
        {nomorBenar && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
            Nomor dokumen: <Box component="span" sx={{ fontFamily: 'monospace' }}>{nomor}</Box>
          </Typography>
        )}
        <Box role="status" aria-live="polite" sx={{ minHeight: memuat ? 40 : 0 }}>
          {memuat && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <CircularProgress size={20} aria-hidden="true" />
              <Typography>Memeriksa dokumen</Typography>
            </Box>
          )}
        </Box>
        {isi}
        <Box displayPrint="none" sx={{ mt: 3, textAlign: 'center' }}>
          <Typography component={RouterLink} to="/" variant="body2" sx={{ color: 'text.secondary' }}>Kembali ke beranda</Typography>
        </Box>
      </Box>
    </Box>
  );
}

const VerifikasiDokumen = ({ klien }) => {
  const { nomor } = useParams();
  // `key`: berpindah ke nomor lain memasang ulang halaman (state dan permintaan lama dibuang). Tautan baru untuk nomor yang
  // SAMA ditangani hook lewat penangkapKode, tanpa pemasangan ulang.
  return <Halaman key={nomor} nomor={nomor ?? ''} klien={klien} />;
};

export default VerifikasiDokumen;
