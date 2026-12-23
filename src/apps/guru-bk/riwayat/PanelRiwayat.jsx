import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import {
  IconAlertTriangle,
  IconCalendarPlus,
  IconDownload,
  IconLock,
  IconMapSearch,
  IconPlus,
  IconUsers,
} from '@tabler/icons-react';
import { dimensiMeta, labelJenisKelamin, teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalPendek } from 'src/components/jurnal-bk/jurnalConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import LinimasaJurnal from '../jurnal/LinimasaJurnal';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { ChipFaktor, KeadaanKosongBk, TombolUtama } from '../tampilan/potonganBk';

const TombolGaris = ({ onClick, icon: Ikon, children, ariaLabel }) => {
  const t = useToken();
  const Icon = Ikon;
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={ariaLabel}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        minHeight: 40,
        px: children ? '16px' : 0,
        width: children ? 'auto' : 40,
        border: `1px solid ${t.m500}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        color: t.m600,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        '&:hover': { bgcolor: t.m50 },
      }}
    >
      {Icon && <Icon size={16} />}
      {children}
    </ButtonBase>
  );
};

TombolGaris.propTypes = {
  onClick: PropTypes.func,
  icon: PropTypes.elementType,
  children: PropTypes.node,
  ariaLabel: PropTypes.string,
};

/**
 * Panel kanan Riwayat Murid (prototipe): identitas murid, aksi cepat, tiga angka ringkas,
 * saringan kategori, lalu linimasa penanganan yang dikelompokkan per bulan.
 */
const PanelRiwayat = ({
  siswa,
  ringkasan,
  penanganan,
  kategori,
  onKategori,
  isLoading,
  kosong,
  ditolak,
  gagal,
  onCobaLagi,
  hariIni,
  onCatat,
  onJadwalkan,
  onProfil,
  onUnduh,
  onDetail,
  onUbah,
  onHapus,
}) => {
  const t = useToken();

  if (kosong) {
    return (
      <Box sx={{ p: { xs: '16px', sm: '24px' } }}>
        <KeadaanKosongBk icon={IconUsers} judul="Pilih murid di daftar sebelah">
          Riwayat penanganan tiap murid dihimpun dari catatan Jurnal Harian.
        </KeadaanKosongBk>
      </Box>
    );
  }

  if (ditolak || gagal) {
    return (
      <Box sx={{ p: { xs: '16px', sm: '24px' } }}>
        <KeadaanKosongBk
          icon={ditolak ? IconLock : IconAlertTriangle}
          judul={ditolak ? 'Data murid tidak dapat dibuka' : 'Riwayat gagal dimuat'}
          aksiLabel={ditolak ? undefined : 'Coba lagi'}
          onAksi={onCobaLagi}
        >
          {ditolak
            ? 'Murid ini sudah tidak berada di kelas tanggung jawab akun ini. Pilih murid lain di daftar.'
            : 'Periksa koneksi lalu coba lagi.'}
        </KeadaanKosongBk>
      </Box>
    );
  }

  if (isLoading || !siswa) {
    return (
      <Box sx={{ p: { xs: '16px', sm: '24px' }, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Skeleton variant="rounded" height={96} sx={{ borderRadius: `${RADIUS}px` }} />
        <Skeleton variant="rounded" height={72} sx={{ borderRadius: `${RADIUS}px` }} />
        <Skeleton variant="rounded" height={220} sx={{ borderRadius: `${RADIUS}px` }} />
      </Box>
    );
  }

  const terakhir = penanganan?.[0]?.tanggal;
  const tindakTerbuka = (penanganan || []).filter((e) => e.status?.kode === 'tindak_lanjut').length;
  const perKategori = ringkasan?.per_kategori || [];

  return (
    <Box sx={{ p: { xs: '16px', sm: '24px' }, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '16px', mb: '12px' }}>
        <Box
          aria-hidden
          sx={{ flex: '0 0 56px', height: 56, borderRadius: '28px', bgcolor: t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 18px/1 ${FONT_ISI}` }}
        >
          {inisial(siswa.nama)}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Box component="h2" sx={{ m: 0, font: `600 22px/1.3 ${FONT_JUDUL}`, color: t.t9 }}>
            {siswa.nama}
          </Box>
          <Box sx={{ mt: '2px', fontSize: 15, color: t.t5 }}>
            {teksNis(siswa.nis)} · {siswa.kelas?.nama || '-'} · {labelJenisKelamin(siswa.jenis_kelamin)}
          </Box>
        </Box>
      </Box>

      {siswa.perhatian?.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mb: '16px' }}>
          {siswa.perhatian.map((f) => (
            <ChipFaktor key={f.dimensi} icon={dimensiMeta(f.dimensi)?.icon}>
              {dimensiMeta(f.dimensi)?.label || f.dimensi}
            </ChipFaktor>
          ))}
        </Box>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px', mb: '20px' }}>
        <TombolUtama icon={IconPlus} onClick={onCatat}>
          Catat Penanganan
        </TombolUtama>
        <TombolGaris icon={IconCalendarPlus} onClick={onJadwalkan}>
          Jadwalkan Konseling
        </TombolGaris>
        <TombolGaris icon={IconMapSearch} onClick={onProfil}>
          Profil Pemetaan
        </TombolGaris>
        <TombolGaris icon={IconDownload} onClick={onUnduh} ariaLabel="Unduh profil murid" />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: '12px 24px',
          p: '20px 24px',
          borderRadius: `${RADIUS}px`,
          bgcolor: t.kabut,
          mb: '24px',
        }}
      >
        {[
          { nilai: ringkasan?.total ?? 0, label: 'Penanganan' },
          { nilai: tindakTerbuka, label: 'Tindak lanjut terbuka' },
          { nilai: terakhir ? formatTanggalPendek(terakhir) : '-', label: 'Terakhir ditangani' },
        ].map((m) => (
          <Box key={m.label} sx={{ minWidth: 0 }}>
            <Box component="b" sx={{ display: 'block', font: `600 24px/1.3 ${FONT_JUDUL}`, color: t.t9 }}>
              {m.nilai}
            </Box>
            <Box sx={{ fontSize: 14, color: t.t5 }}>{m.label}</Box>
          </Box>
        ))}
      </Box>

      <Box component="h3" sx={{ m: '0 0 12px', font: `600 15px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
        Linimasa penanganan
      </Box>

      {perKategori.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mb: '20px' }}>
          {[{ kode: '', label: 'Semua', jumlah: ringkasan?.total ?? 0 }, ...perKategori].map((k) => {
            const aktif = kategori === k.kode;
            return (
              <ButtonBase
                key={k.kode || 'semua'}
                onClick={() => onKategori(aktif ? '' : k.kode)}
                aria-pressed={aktif}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  minHeight: 40,
                  pl: '16px',
                  pr: '8px',
                  border: `1px solid ${aktif ? t.m300 : t.garis}`,
                  borderRadius: '8px',
                  bgcolor: aktif ? t.m100 : t.kertas,
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                  '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                }}
              >
                {k.label}
                <Box
                  component="b"
                  sx={{ minWidth: 28, p: '4px 6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: aktif ? t.kertas : t.kabut, color: t.t9, font: `600 12px/1.2 ${FONT_ISI}`, textAlign: 'center' }}
                >
                  {k.jumlah}
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      )}

      <LinimasaJurnal
        perBulan
        tanpaNama
        entriList={penanganan || []}
        total={penanganan?.length || 0}
        hariIni={hariIni}
        adaSaringan={Boolean(kategori)}
        onDetail={onDetail}
        onUbah={onUbah}
        onHapus={onHapus}
        onTambah={onCatat}
        onMuatLagi={() => {}}
      />
    </Box>
  );
};

PanelRiwayat.propTypes = {
  siswa: PropTypes.object,
  ringkasan: PropTypes.object,
  penanganan: PropTypes.array,
  kategori: PropTypes.string,
  onKategori: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  kosong: PropTypes.bool,
  ditolak: PropTypes.bool,
  gagal: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  hariIni: PropTypes.string.isRequired,
  onCatat: PropTypes.func.isRequired,
  onJadwalkan: PropTypes.func.isRequired,
  onProfil: PropTypes.func.isRequired,
  onUnduh: PropTypes.func.isRequired,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
};

export default PanelRiwayat;
