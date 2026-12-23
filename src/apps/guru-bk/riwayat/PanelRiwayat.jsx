import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import {
  IconCalendarPlus,
  IconDownload,
  IconHistory,
  IconLock,
  IconMapSearch,
  IconPlus,
} from '@tabler/icons-react';
import { dimensiMeta, labelJenisKelamin, teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalPendek, STATUS_PENANGANAN } from 'src/components/jurnal-bk/jurnalConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import LinimasaJurnal from '../jurnal/LinimasaJurnal';
import BilahGalatBk from '../tampilan/BilahGalatBk';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, RADIUS_TAG, SEMPIT_BK, useToken } from '../tampilan/tokenBk';
import { ChipFaktor, KeadaanKosongBk, TombolGaris, TombolUtama } from '../tampilan/potonganBk';

/** .rv-ac .btn-s: tiga aksi sekunder mengecil di ponsel dan melepas ikonnya di layar sempit. */
const AKSI_GARIS = {
  minHeight: 40,
  px: '16px',
  fontSize: '15px',
  [PONSEL_BK]: { minHeight: 40, px: '6px', gap: '6px', fontSize: '14px', minWidth: 0, '& svg': { width: 14, height: 14, flex: '0 0 14px' } },
  [SEMPIT_BK]: { fontSize: '13px', '& svg': { display: 'none' } },
  [KASAR_BK]: { minHeight: 44 },
};

/**
 * Panel kanan Riwayat Murid (rancangan .rv-rp): identitas murid, aksi cepat, tiga angka ringkas,
 * saringan kategori, lalu linimasa penanganan yang dikelompokkan per bulan.
 */
const PanelRiwayat = ({
  siswa,
  ringkasan,
  penanganan,
  terakhir,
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
      <Box sx={{ mt: '16px', font: `400 14px/1.7 ${FONT_ISI}`, color: t.t5 }}>
        Pilih murid di daftar untuk melihat riwayatnya.
      </Box>
    );
  }

  if (ditolak) {
    return (
      <KeadaanKosongBk icon={IconLock} judul="Data murid tidak dapat dibuka">
        Murid ini sudah tidak berada di kelas tanggung jawab akun ini. Pilih murid lain di daftar.
      </KeadaanKosongBk>
    );
  }

  if (gagal) {
    return (
      <BilahGalatBk judul="Riwayat murid belum bisa dimuat" onCobaLagi={onCobaLagi}>
        Sambungan ke data terputus. Catatan yang sudah disimpan tetap aman.
      </BilahGalatBk>
    );
  }

  if (isLoading || !siswa) {
    return (
      <Box aria-busy="true" aria-label="Memuat riwayat murid" sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Skeleton variant="rounded" width="40%" height={32} sx={{ borderRadius: '8px' }} />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: '8px' }} />
        ))}
      </Box>
    );
  }

  const total = ringkasan?.total ?? 0;
  const tindakTerbuka =
    ringkasan?.per_status?.find((s) => s.kode === STATUS_PENANGANAN.TINDAK_LANJUT)?.jumlah ?? 0;
  const perKategori = (ringkasan?.per_kategori || []).filter((k) => k.jumlah > 0);
  const labelKategori = perKategori.find((k) => k.kode === kategori)?.label || kategori;
  const daftar = penanganan || [];

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          gap: '16px 20px',
          alignItems: 'start',
          mb: '28px',
          [PONSEL_BK]: { gap: '12px 14px', mb: '20px' },
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 56,
            height: 56,
            borderRadius: '28px',
            bgcolor: t.m100,
            color: t.m800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: `600 18px/1 ${FONT_ISI}`,
            [PONSEL_BK]: { width: 44, height: 44, fontSize: '15px' },
          }}
        >
          {inisial(siswa.nama)}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0, [PONSEL_BK]: { gap: '6px' } }}>
          <Box component="h2" sx={{ m: 0, font: `600 20px/1.4 ${FONT_JUDUL}`, color: t.t9, overflowWrap: 'anywhere', [PONSEL_BK]: { fontSize: '17px' } }}>
            {siswa.nama}
          </Box>
          <Box sx={{ fontSize: 15, lineHeight: 1.6, color: t.t5, [PONSEL_BK]: { fontSize: '14px' } }}>
            {teksNis(siswa.nis)} · {siswa.kelas?.nama || '-'} · {labelJenisKelamin(siswa.jenis_kelamin)}
          </Box>
          {siswa.perhatian?.length > 0 ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mt: '4px', [PONSEL_BK]: { gap: '6px' } }}>
              {siswa.perhatian.map((f) => (
                <ChipFaktor key={f.dimensi}>{dimensiMeta(f.dimensi)?.label || f.dimensi}</ChipFaktor>
              ))}
            </Box>
          ) : (
            <Box sx={{ mt: '4px', fontSize: 15, color: t.t5 }}>Belum ada faktor pemetaan</Box>
          )}
        </Box>

        <Box
          sx={{
            gridColumn: '1 / -1',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '12px',
            [PONSEL_BK]: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr) 40px', gap: '8px' },
          }}
        >
          <TombolUtama
            icon={IconPlus}
            onClick={onCatat}
            sx={{ minHeight: 40, px: '16px', fontSize: '15px', [PONSEL_BK]: { gridColumn: '1 / -1', minHeight: 44, fontSize: '14px' }, [KASAR_BK]: { minHeight: 44 } }}
          >
            Catat Penanganan
          </TombolUtama>
          <TombolGaris icon={IconCalendarPlus} onClick={onJadwalkan} sx={AKSI_GARIS}>
            Jadwalkan Konseling
          </TombolGaris>
          <TombolGaris icon={IconMapSearch} onClick={onProfil} sx={AKSI_GARIS}>
            Profil Pemetaan
          </TombolGaris>
          <ButtonBase
            onClick={onUnduh}
            aria-label="Unduh profil"
            title="Unduh profil"
            sx={{ width: 44, height: 44, borderRadius: `${RADIUS}px`, color: t.t7, '&:hover': { bgcolor: t.kabut, color: t.t9 }, [PONSEL_BK]: { width: 40, height: 40 } }}
          >
            <IconDownload size={20} stroke={1.6} />
          </ButtonBase>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '12px 24px',
          mb: '28px',
          p: '20px 24px',
          borderRadius: `${RADIUS}px`,
          bgcolor: t.kabut,
          [SEMPIT_BK]: { gap: '8px 12px', p: '14px 16px', mb: '20px' },
        }}
      >
        {[
          { nilai: total, label: 'Penanganan' },
          { nilai: tindakTerbuka, label: 'Tindak lanjut terbuka' },
          { nilai: terakhir ? formatTanggalPendek(terakhir) : 'Belum ada', label: 'Terakhir ditangani', tanggal: true },
        ].map((m) => (
          <Box key={m.label} sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <Box
              component="b"
              sx={{
                font: `600 ${m.tanggal ? '16px/1.8' : '24px/1.3'} ${FONT_JUDUL}`,
                color: t.t9,
                [SEMPIT_BK]: { fontSize: m.tanggal ? '15px' : '18px', lineHeight: m.tanggal ? 2 : 1.3 },
              }}
            >
              {m.nilai}
            </Box>
            <Box component="span" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t7, [SEMPIT_BK]: { fontSize: '13px', lineHeight: 1.4 } }}>
              {m.label}
            </Box>
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '16px', mb: '24px', [SEMPIT_BK]: { gap: '12px', mb: '16px' } }}>
        <Box component="h3" sx={{ m: 0, font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9, [SEMPIT_BK]: { fontSize: '15px' } }}>
          Timeline Penanganan
        </Box>

        {total > 0 && perKategori.length > 0 && (
          <Box
            role="group"
            aria-label="Saring menurut kategori masalah"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              [PONSEL_BK]: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
              [SEMPIT_BK]: { display: 'flex' },
            }}
          >
            {[{ kode: '', label: 'Semua', jumlah: total }, ...perKategori].map((k) => {
              const aktif = kategori === k.kode;
              return (
                <ButtonBase
                  key={k.kode || 'semua'}
                  onClick={() => onKategori(aktif ? '' : k.kode)}
                  aria-pressed={aktif}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    minHeight: 40,
                    pl: '16px',
                    pr: '8px',
                    border: `1px solid ${aktif ? t.m300 : t.garis}`,
                    borderRadius: '8px',
                    bgcolor: aktif ? t.m100 : t.kertas,
                    color: aktif ? t.m800 : t.t7,
                    font: `600 13px/1.3 ${FONT_ISI}`,
                    textAlign: 'left',
                    '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                    [PONSEL_BK]: { fontSize: '14px' },
                    [SEMPIT_BK]: { minHeight: 36, pl: '12px', pr: '6px', gap: '8px' },
                    [KASAR_BK]: { minHeight: 44 },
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
      </Box>

      {!daftar.length && kategori ? (
        <Box sx={{ font: `400 14px/1.7 ${FONT_ISI}`, color: t.t5 }}>
          Tidak ada catatan kategori {labelKategori}.{' '}
          <ButtonBase
            onClick={() => onKategori('')}
            sx={{ color: t.m600, font: `600 12px/1.7 ${FONT_ISI}`, textDecoration: 'underline', [KASAR_BK]: { minHeight: 44 } }}
          >
            Tampilkan semua
          </ButtonBase>
        </Box>
      ) : !daftar.length ? (
        <Box sx={{ pb: '24px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, textAlign: 'center' }}>
          <KeadaanKosongBk icon={IconHistory} judul="Belum ada catatan penanganan">
            Catatan konseling dan penanganan untuk {siswa.nama} muncul di sini. Mulai dengan mencatat penanganan atau
            menjadwalkan konseling.
          </KeadaanKosongBk>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', mt: '-8px', px: '12px' }}>
            <TombolUtama onClick={onCatat}>Catat Penanganan</TombolUtama>
            <TombolGaris onClick={onJadwalkan}>Jadwalkan Konseling</TombolGaris>
          </Box>
        </Box>
      ) : (
        <LinimasaJurnal
          perBulan
          tanpaNama
          entriList={daftar}
          total={daftar.length}
          hariIni={hariIni}
          adaSaringan={Boolean(kategori)}
          onDetail={onDetail}
          onUbah={onUbah}
          onHapus={onHapus}
          onTambah={onCatat}
          onMuatLagi={() => {}}
        />
      )}
    </Box>
  );
};

PanelRiwayat.propTypes = {
  siswa: PropTypes.object,
  ringkasan: PropTypes.object,
  penanganan: PropTypes.array,
  terakhir: PropTypes.string,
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
