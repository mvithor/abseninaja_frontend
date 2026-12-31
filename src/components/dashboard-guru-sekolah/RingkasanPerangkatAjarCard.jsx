import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { IconLock } from '@tabler/icons-react';
import KartuDasbor from 'src/components/glass/KartuDasbor';
import GrafikKolom, { BarisTooltip } from 'src/components/glass/GrafikKolom';
import { SEGMEN_STATUS, warnaStatus } from 'src/components/dashboard-waka-kurikulum/wakaUi';

const persen = (n, total) => (total ? Math.round((n / total) * 100) : 0);

/** Angka besar dengan "/total" dipudarkan + chip persen (meniru angka utama referensi). */
const AngkaUtama = ({ label, nilai, total, baik }) => (
  <Box>
    <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }}>{label}</Typography>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
      <Typography component="p" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.02em' }}>
        {nilai}
        <Box component="span" sx={{ color: 'text.disabled', fontWeight: 500 }}>/{total}</Box>
      </Typography>
      <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 600, color: '#fff', bgcolor: baik ? '#4CAF50' : '#F0623A' }}>
        {persen(nilai, total)}%
      </Box>
    </Box>
  </Box>
);

AngkaUtama.propTypes = { label: PropTypes.string, nilai: PropTypes.number, total: PropTypes.number, baik: PropTypes.bool };

// Progres perangkat ajar guru per jenis dokumen (grafik kolom gaya referensi): bagian bawah = sudah diunggah,
// atas = belum. Kolom yang disorot menampilkan rincian status.
const RingkasanPerangkatAjarCard = ({ ringkasan, semesterLabel, onLihatSemua }) => {
  const mode = useTheme().palette.mode;
  const { jumlah, perJenis } = ringkasan;
  const [sorot, setSorot] = useState('');
  const terunggah = jumlah.total - jumlah.belum_unggah;
  const bawaan = perJenis.reduce((a, b) => (b.belum_unggah > (a?.belum_unggah ?? -1) ? b : a), null);
  const aktif = sorot || bawaan?.jenis?.kode || '';

  return (
    <KartuDasbor
      title="Perangkat Ajar Saya"
      subtitle={semesterLabel ? `Progres unggahan ${semesterLabel}` : 'Progres unggahan semester aktif'}
      panahLabel="Kelola perangkat ajar"
      onPanah={onLihatSemua}
    >
      <Box sx={{ display: 'flex', gap: { xs: 3, sm: 6 }, flexWrap: 'wrap', mb: 3 }}>
        <AngkaUtama label="Sudah diunggah" nilai={terunggah} total={jumlah.total} baik={terunggah === jumlah.total} />
        <AngkaUtama label="Disetujui Waka" nilai={jumlah.disetujui} total={jumlah.total} baik />
      </Box>

      <GrafikKolom
        ariaLabel="Progres per jenis perangkat ajar"
        aktif={aktif}
        onSorot={setSorot}
        kolom={perJenis.map((p) => {
          const sudah = p.total - p.belum_unggah;
          return {
            kode: p.jenis?.kode,
            label: p.jenis?.label_singkat || p.jenis?.label,
            ariaLabel: `${p.jenis?.label}: ${sudah} dari ${p.total} dokumen diunggah, ${p.disetujui} disetujui`,
            segmen: [
              { nilai: sudah, peran: 'utama' },
              { nilai: p.belum_unggah, peran: 'sisa' },
            ],
          };
        })}
        renderTooltip={(k) => {
          const p = perJenis.find((x) => x.jenis?.kode === k.kode) || {};
          return SEGMEN_STATUS.map((s) => (
            <BarisTooltip key={s.kode} warna={warnaStatus(s.dasar, mode)} nilai={p[s.kode] || 0} teks={s.label.toLowerCase()} />
          ));
        }}
      />

      {jumlah.terkunci > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2.5, color: 'error.dark' }}>
          <IconLock size={18} aria-hidden />
          <Typography variant="body2" sx={{ color: 'inherit', fontWeight: 500 }}>
            {jumlah.terkunci} dokumen terkunci karena tenggat sudah lewat. Hubungi Waka Kurikulum bila perlu dibuka.
          </Typography>
        </Box>
      )}
    </KartuDasbor>
  );
};

RingkasanPerangkatAjarCard.propTypes = {
  ringkasan: PropTypes.object.isRequired,
  semesterLabel: PropTypes.string,
  onLihatSemua: PropTypes.func.isRequired,
};

export default RingkasanPerangkatAjarCard;
