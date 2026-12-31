import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button } from '@mui/material';
import { onlineManager, useMutation, useQueryClient } from '@tanstack/react-query';
import { IconCheck, IconLock } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { galatSesiBerganti, jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import AksesRahasiaPanel from 'src/components/jurnal-bk/AksesRahasiaPanel';
import { useIsiCatatan } from 'src/components/jurnal-bk/useIsiCatatan';
import { invalidasiJurnal, STATUS_PENANGANAN, statusPenangananMeta } from 'src/components/jurnal-bk/jurnalConfig';
import { formatTanggalWaktu, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { TZ_LABEL } from 'src/hooks/useSchoolTimezone';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast.js';
import DialogBk from '../tampilan/DialogBk';
import { labelTanggal } from '../tampilan/hariBk';
import { FONT_ISI, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, ChipFaktor, Tag } from '../tampilan/potonganBk';
import TagTenggat from './TagTenggat';
import { jamTitik, telatHari } from './hitungBk';

/** PATCH /jurnal/:id mengganti seluruh catatan, jadi badannya disusun lengkap dari rincian terbaru. */
const badanSelesai = (c) => ({
  tanggal: c.tanggal,
  jam_mulai: c.jam_mulai,
  jam_selesai: c.jam_selesai || null,
  siswa_ids: (c.siswa || []).map((s) => s.id),
  jenis_layanan: c.jenis_layanan?.kode,
  kategori: c.kategori?.kode,
  judul: c.judul,
  uraian: c.uraian || null,
  tindakan: c.tindakan || null,
  hasil: c.hasil || null,
  status: STATUS_PENANGANAN.SELESAI,
  tindak_lanjut: null,
  rahasia: Boolean(c.rahasia),
});

const GALAT_SELESAI = 'Catatan gagal ditandai selesai.';

/** Pengiriman yang dibatalkan sebelum PATCH, dengan alasan yang tampil di dialog. */
const batalKirim = (pesan) => Object.assign(new Error(pesan), { pesan });

const Seksi = ({ judul, children }) => {
  const t = useToken();
  return (
    <div>
      <Box component="dt" sx={{ font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>{judul}</Box>
      <Box component="dd" sx={{ m: '2px 0 0', fontSize: 14, lineHeight: 1.6, color: children ? t.t9 : t.t5, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
        {children || 'Belum diisi'}
      </Box>
    </div>
  );
};

Seksi.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

/**
 * Rincian satu tindak lanjut (rancangan tlDlg) dengan "Buka profil" dan "Tandai selesai".
 * `pembuka` dari daftar hanya menentukan catatan mana yang dibuka (id). Judul, murid, dan isinya baru tampil sesudah
 * server menjawab sukses pada pembukaan ini; bila lingkup (sekolah, persona) berganti, dialog menutup.
 * Dipasang hanya selama terbuka.
 */
const DialogTindakLanjut = ({ pembuka, timezone, hariIni, onClose, onProfil }) => {
  const t = useToken();
  const toast = useToast();
  const queryClient = useQueryClient();
  const generasi = useGenerasiSesi();
  const [generasiBuka] = useState(generasi);
  const lingkupSama = generasiBuka === generasi;
  useEffect(() => { if (!lingkupSama) onClose(); }, [lingkupSama, onClose]);
  const { data, ditolak, gagal, cobaLagi } = useIsiCatatan({ id: lingkupSama ? pembuka.id : undefined, generasi: generasiBuka });
  const entri = lingkupSama ? data || null : null;
  // Alasan izin baca yang sedang diketik bertahan walau isi dialog disembunyikan oleh pemeriksaan ulang yang gagal.
  const [draf, setDraf] = useState('');

  const selesaikan = useMutation(jagaMutasiSesi({
    mutationFn: async () => {
      const masihSah = rekamSesi();
      const konfig = { sesiMasihSama: masihSah };
      const url = `${BK_API}/jurnal/${pembuka.id}`;
      if (!onlineManager.isOnline()) throw batalKirim('Sedang luring. Catatan belum ditandai selesai.');
      // Diambil ulang tepat sebelum kirim supaya perubahan dari perangkat lain tidak tertimpa salinan lama. Permintaan
      // langsung, bukan refetch: kueri yang terjeda baru menjawab saat daring lagi, lalu pengiriman jalan sendiri.
      const terbaru = (await axiosInstance.get(url, konfig)).data?.data;
      if (!masihSah()) throw galatSesiBerganti();
      if (!Array.isArray(terbaru?.siswa)) throw batalKirim('Rincian terbaru belum bisa diperiksa. Catatan belum ditandai selesai.');
      if (terbaru.status?.kode === STATUS_PENANGANAN.SELESAI) return { judul: terbaru.judul, sudahSelesai: true };
      if (!terbaru.bisa_ubah || terbaru.terbatas) throw batalKirim('Catatan ini tidak lagi dapat diubah dari akun ini.');
      if (!terbaru.siswa.length) {
        throw batalKirim('Catatan ini belum memuat murid, jadi belum ditandai selesai. Pilih murid lewat Ubah catatan di Jurnal.');
      }
      await axiosInstance.patch(url, badanSelesai(terbaru), konfig);
      return { judul: terbaru.judul };
    },
    onSuccess: ({ judul, sudahSelesai }) => {
      invalidasiJurnal(queryClient);
      toast(sudahSelesai
        ? { judul: 'Tindak lanjut sudah selesai', teks: `"${judul || 'Catatan'}" sudah ditandai selesai sebelumnya.` }
        : { judul: 'Tindak lanjut selesai', teks: `"${judul || 'Catatan'}" ditandai selesai.` });
      onClose();
    },
    // Apa pun sebabnya, akses diperiksa ulang: isi yang tidak lagi terbukti tidak tertinggal di dialog.
    onError: () => { cobaLagi(); },
  }));

  const bisaSelesai = Boolean(entri?.bisa_ubah) && !entri.terbatas && entri.status?.kode !== STATUS_PENANGANAN.SELESAI;
  const tl = entri?.tindak_lanjut;
  const telat = tl?.tanggal ? telatHari(tl.tanggal, hariIni) : 0;
  const jam = entri && [jamTitik(entri.jam_mulai), jamTitik(entri.jam_selesai)].filter(Boolean).join(' sampai ');

  return (
    <DialogBk
      open={lingkupSama}
      onClose={onClose}
      sibuk={selesaikan.isPending}
      judul={entri?.judul || 'Rincian catatan'}
      keterangan={entri ? `${labelTanggal(entri.tanggal)} · ${jam} ${TZ_LABEL[timezone] || 'WIB'}` : undefined}
      teksBatal="Tutup"
      galat={selesaikan.isError ? (
        <Alert severity="error">{pesanGalat(selesaikan.error, selesaikan.error?.pesan || GALAT_SELESAI)}</Alert>
      ) : undefined}
      utama={bisaSelesai ? (
        <Button variant="contained" startIcon={<IconCheck size={18} />} disabled={selesaikan.isPending} onClick={() => selesaikan.mutate()}>
          Tandai selesai
        </Button>
      ) : undefined}
    >
      {ditolak ? (
        <Alert severity="warning" icon={<IconLock size={20} />}>
          Catatan ini tidak lagi dapat dibuka. Izin baca mungkin sudah dicabut atau catatan sudah dihapus.
        </Alert>
      ) : !entri ? (
        gagal ? (
          <Alert severity="error" action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba lagi</Button>}>
            Isi catatan gagal dimuat.
          </Alert>
        ) : (
          <Box sx={{ color: t.t5 }}>Memuat isi catatan...</Box>
        )
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mb: '14px' }}>
            {entri.jenis_layanan?.label && <ChipFaktor>{entri.jenis_layanan.label}</ChipFaktor>}
            {entri.kategori?.label && <ChipFaktor lembut>{entri.kategori.label}</ChipFaktor>}
            <Tag>{statusPenangananMeta(entri.status?.kode).label}</Tag>
            {entri.rahasia && <Tag nada="netral">Rahasia</Tag>}
          </Box>

          {entri.terbatas && (
            <Alert severity="info" icon={<IconLock size={20} />} sx={{ mb: 2 }}>
              Catatan ini bersifat rahasia. Uraian, tindakan, dan hasil hanya dapat dibaca oleh {entri.bk?.nama}, atau
              koordinator BK yang sudah diberi izin olehnya.
            </Alert>
          )}
          <AksesRahasiaPanel entri={entri} timezone={timezone} alasan={draf} onAlasan={setDraf} />

          <Box component="dl" sx={{ m: 0, display: 'grid', gap: '12px' }}>
            <div>
              <Box component="dt" sx={{ font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
                {(entri.siswa || []).length > 1 ? `Murid (${entri.siswa.length})` : 'Murid'}
              </Box>
              <Box component="dd" sx={{ m: '6px 0 0' }}>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {(entri.siswa || []).map((s) => (
                    <Box component="li" key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '8px 8px 8px 12px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
                      <AvatarInisialBk inisial={inisial(s.nama)} />
                      <Box sx={{ flex: 1, minWidth: 0, fontSize: 14, color: t.t5 }}>
                        <Box component="b" sx={{ display: 'block', font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflowWrap: 'anywhere' }}>{s.nama}</Box>
                        {s.kelas?.nama || '-'}
                      </Box>
                      <Button
                        onClick={() => onProfil(s)}
                        disabled={selesaikan.isPending}
                        aria-label={`Buka profil ${s.nama}`}
                        sx={{ flex: 'none', minHeight: 36, px: '14px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kertas, color: t.m800, font: `600 13px/1 ${FONT_ISI}`, textTransform: 'none', '&:hover': { bgcolor: t.m100 } }}
                      >
                        Buka profil
                      </Button>
                    </Box>
                  ))}
                </Box>
              </Box>
            </div>

            {!entri.terbatas && (
              <>
                <Seksi judul="Uraian dan kronologi masalah">{entri.uraian}</Seksi>
                <Seksi judul="Tindakan atau layanan yang diberikan">{entri.tindakan}</Seksi>
                <Seksi judul="Hasil">{entri.hasil}</Seksi>
              </>
            )}

            {tl && (
              <div>
                <Seksi judul={entri.status?.kode === STATUS_PENANGANAN.DIRUJUK ? 'Rujukan' : 'Rencana tindak lanjut'}>
                  {tl.rencana || (entri.terbatas ? '(rahasia)' : null)}
                </Seksi>
                <Box component="dd" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', m: '8px 0 0', fontSize: 15, color: t.t7 }}>
                  <TagTenggat tanggal={tl.tanggal} hariIni={hariIni} />
                  {tl.tanggal && (
                    <span>{`Batas ${labelTanggal(tl.tanggal, { tanpaHari: true })}${telat > 0 ? `, terlambat ${telat} hari` : ''}`}</span>
                  )}
                </Box>
              </div>
            )}
          </Box>

          <Box sx={{ mt: '14px', pt: '10px', borderRadius: '0px', borderTop: `1px solid ${t.garis}`, fontSize: 14, color: t.t5 }}>
            Dicatat oleh {entri.bk?.nama} · {formatTanggalWaktu(entri.dibuat_pada, timezone)}
            {entri.diubah_pada && ` · diubah ${formatTanggalWaktu(entri.diubah_pada, timezone)}`}
            {bisaSelesai && tl && (
              <Box sx={{ mt: '4px', color: t.t7 }}>Menandai selesai menghapus rencana tindak lanjut dari catatan ini.</Box>
            )}
          </Box>
        </>
      )}
    </DialogBk>
  );
};

DialogTindakLanjut.propTypes = {
  pembuka: PropTypes.shape({ id: PropTypes.string }).isRequired,
  timezone: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onProfil: PropTypes.func.isRequired,
};

export default DialogTindakLanjut;
