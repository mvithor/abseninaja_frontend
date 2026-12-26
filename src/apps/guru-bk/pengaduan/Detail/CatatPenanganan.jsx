// Formulir "Catat penanganan" di dalam laci pengaduan (rancangan .ad-bk, .ad-fi, .ad-fm). Sumber, pengaman salin, dan
// kirimannya sama dengan Tambah Jurnal dari ?pengaduan=; isian hanya hidup di memori selama formulir terbuka.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, ButtonBase } from '@mui/material';
import { IconArrowLeft, IconInfoCircle } from '@tabler/icons-react';
import { aksesDitolak, belumTerbukti } from 'src/components/jurnal-bk/aksesBk';
import JurnalForm from '../../jurnal/JurnalForm';
import PeringatanSalinan from '../../jurnal/PeringatanSalinan';
import { useKirimCatatan } from '../../jurnal/useKirimCatatan';
import { LARANGAN_SALIN, useSumberAduan } from '../../jurnal/useSumberAduan';
import BilahGalatBk from '../../tampilan/BilahGalatBk';
import { RangkaBaris } from '../../tampilan/potonganBk';
import { FONT_ISI, KASAR_BK, RADIUS, useToken } from '../../tampilan/tokenBk';

/**
 * `terbaru`: rincian yang dimuat ulang laci tiap 30 detik; pesan pelapor yang baru masuk ikut diperiksa saat menyimpan.
 * `tahanInduk`: pemeriksaan ulang laci gagal, jadi simpan ditahan. `onDitolak` memuat ulang rincian laci supaya
 * pengaduan yang sudah dialihkan langsung keluar lewat jalur laci.
 */
const CatatPenanganan = ({ pengaduanId, terbaru, tahanInduk = false, onSibuk, onBatal, onTersimpan, onDitolak }) => {
  const t = useToken();
  const sumber = useSumberAduan(pengaduanId);
  const { kueri, pengaduan } = sumber;
  // Formulir yang sudah terpasang tidak dibongkar lagi oleh pemeriksaan ulang, supaya ketikan tidak hilang.
  const [terpasang, setTerpasang] = useState(false);
  if (!terpasang && pengaduan) setTerpasang(true);
  const tahan = sumber.tertahan || tahanInduk;
  const ditolak = aksesDitolak(kueri.error);

  useEffect(() => {
    if (ditolak) onDitolak();
  }, [ditolak, onDitolak]);

  const { mutation, galatKirim, salinan, kirim, batalSalinan, kirimSalinan } = useKirimCatatan({
    pengaduanId,
    aduan: [pengaduan, terbaru],
    onSibuk,
    onTersimpan: () => onTersimpan(terbaru.kode_tiket),
    onGagal: (_err, _pesan, soalSumber) => {
      if (soalSumber) onDitolak();
    },
  });
  const sibuk = mutation.isPending || Boolean(mutation.isSuccess);

  return (
    <>
      <ButtonBase
        onClick={onBatal}
        disabled={sibuk}
        sx={{
          gap: '6px',
          minHeight: 40,
          m: '-8px 0 12px -8px',
          px: '8px',
          borderRadius: `${RADIUS}px`,
          color: t.m600,
          font: `600 13px/1 ${FONT_ISI}`,
          '&.Mui-disabled': { opacity: 0.55 },
          [KASAR_BK]: { minHeight: 44 },
        }}
      >
        <IconArrowLeft size={16} aria-hidden="true" />
        Kembali ke detail
      </ButtonBase>
      {!tahan && (
        <Box
          sx={{ display: 'flex', alignItems: 'flex-start', gap: '12px', mb: '24px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.m50, fontSize: 14, lineHeight: 1.7, color: t.t7, '& svg': { flex: '0 0 16px', mt: '3px', color: t.m600 } }}
        >
          <IconInfoCircle size={16} aria-hidden="true" />
          <span>
            Catatan ini akan ditautkan ke pengaduan {terbaru.kode_tiket}. Pilih murid yang terlibat bila sudah teridentifikasi;
            jangan mencantumkan pelapor.
          </span>
        </Box>
      )}
      {terpasang ? (
        <>
          {tahan && (
            <Alert
              severity="warning"
              sx={{ mb: '20px' }}
              action={<Button color="inherit" size="small" onClick={() => { kueri.refetch(); onDitolak(); }}>Coba lagi</Button>}
            >
              Data pengaduan belum dapat diperiksa ulang. Murid dan isian dari pengaduan disembunyikan dan catatan belum bisa
              disimpan; ketikan tetap ada.
            </Alert>
          )}
          <JurnalForm
            varian="laci"
            nilaiAwal={sumber.nilaiAwal || undefined}
            keteranganUraian={LARANGAN_SALIN}
            tahan={tahan}
            galatKirim={galatKirim}
            onSubmit={kirim}
            onCancel={onBatal}
            isSubmitting={sibuk}
          />
        </>
      ) : belumTerbukti(kueri) ? (
        <BilahGalatBk judul="Formulir belum bisa dibuka" onCobaLagi={() => kueri.refetch()}>
          {ditolak ? 'Data pengaduan tidak dapat dibuka.' : 'Data pengaduan gagal dimuat. Periksa koneksi lalu coba lagi.'}
        </BilahGalatBk>
      ) : (
        <RangkaBaris jumlah={4} tinggi={56} />
      )}
      {salinan && !tahan && (
        <PeringatanSalinan
          kodeTiket={terbaru.kode_tiket}
          diUraian={salinan.isian.includes('uraian')}
          onUbah={batalSalinan}
          onSimpan={kirimSalinan}
        />
      )}
    </>
  );
};

CatatPenanganan.propTypes = {
  pengaduanId: PropTypes.string.isRequired,
  terbaru: PropTypes.object.isRequired,
  tahanInduk: PropTypes.bool,
  onSibuk: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
  onTersimpan: PropTypes.func.isRequired,
  onDitolak: PropTypes.func.isRequired,
};

export default CatatPenanganan;
