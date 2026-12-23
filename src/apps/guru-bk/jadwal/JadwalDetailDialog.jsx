import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, ButtonBase, Tooltip } from '@mui/material';
import { IconClock, IconLock, IconNotebook } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { hariIniDi } from 'src/components/jurnal-bk/jurnalConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { isKonflik, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { aksesDitolak } from 'src/components/jurnal-bk/aksesBk';
import DialogBk from '../tampilan/DialogBk';
import {
  FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, campurWarna, useToken,
} from '../tampilan/tokenBk';
import { AvatarInisialBk, TombolGaris, TombolUtama } from '../tampilan/potonganBk';
import { labelTanggal } from '../tampilan/hariBk';
import { JUDUL_HASIL, jamTitik, keMenit, ringkasanJadwal, sudahLewat } from './kalenderBkUtil';
import KeadaanRincian from './KeadaanRincian';

/** Tombol teks di bawah aksi utama (rancangan .btn-t dan .btn-t.dg). */
const TombolTeks = ({ onClick, merah = false, disabled, children }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      sx={{
        minHeight: 40,
        px: '16px',
        gap: '8px',
        borderRadius: `${RADIUS}px`,
        color: merah ? t.darurat : t.t7,
        font: `600 15px/1 ${FONT_ISI}`,
        '&:hover': { bgcolor: t.kabut },
        '&.Mui-disabled': { opacity: 0.55 },
        [PONSEL_BK]: { fontSize: '14px' },
        [KASAR_BK]: { minHeight: 44 },
      }}
    >
      {children}
    </ButtonBase>
  );
};

TombolTeks.propTypes = { onClick: PropTypes.func, merah: PropTypes.bool, disabled: PropTypes.bool, children: PropTypes.node };

const Rincian = ({ label, lebar = false, children }) => {
  const t = useToken();
  return (
    <Box sx={{ minWidth: 0, borderRadius: '0px', ...(lebar && { gridColumn: '1 / -1' }) }}>
      <Box component="dt" sx={{ mb: '4px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>{label}</Box>
      <Box component="dd" sx={{ m: 0, fontSize: 15, lineHeight: 1.7, color: t.t9, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{children}</Box>
    </Box>
  );
};

Rincian.propTypes = { label: PropTypes.string.isRequired, lebar: PropTypes.bool, children: PropTypes.node };

const TOMBOL_UTAMA = { minHeight: 44, px: '16px', fontSize: '15px', [PONSEL_BK]: { minHeight: 44, fontSize: '14px' } };

// `jadwal` hanya berisi jawaban server yang terbukti pada pembukaan ini. Selagi kosong (dimuat, gagal, ditolak) tidak ada
// data yang tampil, dan alasan pembatalan yang sedang diketik tetap tersimpan.
const JadwalDetailDialog = ({ jadwal, ditolak, gagal, onCobaLagi, sekarangMenit, onClose, onUbah, onPesan, onLihatCatatan }) => {
  const t = useToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [modeBatal, setModeBatal] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [error, setError] = useState('');
  // Catatan jurnal tidak boleh bertanggal masa depan (server: 422), jadi hasil sesi baru bisa
  // dicatat pada hari pelaksanaan atau sesudahnya, menurut tanggal di zona sekolah.
  const hariIni = hariIniDi(useSchoolTimezone());

  // Sesi ikut dikirim sebagai variabel, karena `jadwal` bisa dikosongkan selagi permintaan berjalan.
  const mutation = useMutation(jagaMutasiSesi({
    mutationFn: async ({ sesi, payload }) => (await axiosInstance.patch(`${BK_API}/jadwal/${sesi.id}`, payload)).data,
    onSuccess: (_res, { sesi, payload }) => {
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal-detail'] });
      onPesan({ judul: JUDUL_HASIL[payload.status] || 'Jadwal diperbarui', teks: ringkasanJadwal(sesi) });
      onClose();
    },
    onError: (err) => {
      if (isKonflik(err) || aksesDitolak(err)) {
        queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
        queryClient.invalidateQueries({ queryKey: ['bk-jadwal-detail'] });
      }
      setError(pesanGalat(err, 'Gagal memperbarui jadwal'));
    },
  }));

  if (!jadwal) {
    return (
      <DialogBk open onClose={onClose} sibuk={mutation.isPending} judul="Detail jadwal" lebar={520} tanpaBatal>
        <KeadaanRincian ditolak={ditolak} gagal={gagal} onCobaLagi={onCobaLagi} />
      </DialogBk>
    );
  }
  const kode = jadwal.status?.kode;
  const terjadwal = kode === 'terjadwal';
  const milik = Boolean(jadwal.bisa_ubah);
  const telat = sudahLewat(jadwal, hariIni, sekarangMenit);
  // Sesi yang ternyata sudah berubah status (dimuat ulang sesudah konflik) keluar dari mode pembatalan.
  const batalAktif = modeBatal && terjadwal;
  const durasi = keMenit(jadwal.jam_selesai) - keMenit(jadwal.jam_mulai);
  const kirim = (payload) => mutation.mutate({ sesi: jadwal, payload });
  const ubahStatus = (status) => kirim({ status });
  // Jurnal boleh menyusul untuk sesi yang sudah ditandai selesai tanpa catatan.
  const bisaCatat = milik && !jadwal.jurnal_id && (terjadwal || kode === 'selesai');
  const belumHari = jadwal.tanggal > hariIni;
  const catatHasil = () => navigate(`/dashboard/guru-bk/jurnal/tambah?jadwal=${jadwal.id}`);
  const tombolCatat = bisaCatat && (belumHari ? (
    <Tooltip title="Hasil sesi bisa dicatat mulai hari pelaksanaan">
      <span>
        <TombolTeks disabled>Catat hasil</TombolTeks>
      </span>
    </Tooltip>
  ) : (
    <TombolTeks onClick={catatHasil}>Catat hasil</TombolTeks>
  ));
  const barisTeks = { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', mt: '-8px', borderRadius: '0px' };
  const kotakInfo = { display: 'flex', gap: '12px', m: 0, p: '12px 16px', borderRadius: `${RADIUS}px`, fontSize: 14, lineHeight: 1.7, '& > svg': { flex: '0 0 16px', mt: '3px' } };

  return (
    <DialogBk
      open
      onClose={onClose}
      sibuk={mutation.isPending}
      judul="Detail jadwal"
      keterangan={labelTanggal(jadwal.tanggal)}
      lebar={520}
      tanpaBatal
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px', pb: '16px', fontFamily: FONT_ISI, borderRadius: '0px' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', borderRadius: '0px' }}>
          <Box component="span" sx={{ font: `600 13px/1.4 ${FONT_ISI}` }}>{jadwal.status?.label}</Box>
          {!milik && <Box component="span" sx={{ fontSize: 14, color: t.t7 }}>Jadwal {jadwal.bk?.nama}</Box>}
        </Box>

        {telat && (
          <Box component="p" sx={{ ...kotakInfo, bgcolor: t.penanda, color: t.t9, '& > svg': { flex: '0 0 16px', mt: '3px', color: t.telat } }}>
            <IconClock size={16} />
            <span>
              Waktu sudah lewat dan belum diberi hasil.{milik ? ' Tandai selesai atau tidak hadir.' : ''}
            </span>
          </Box>
        )}

        <Box component="section" aria-label="Murid">
          <Box component="h4" sx={{ m: '0 0 8px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
            {jadwal.siswa.length > 1 ? `Murid (${jadwal.siswa.length})` : 'Murid'}
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '8px', borderRadius: '0px' }}>
            {jadwal.siswa.map((s) => (
              <Box component="li" key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '8px 12px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
                <AvatarInisialBk inisial={inisial(s.nama)} />
                <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, borderRadius: '0px' }}>
                  <Box component="b" sx={{ font: `600 14px/1.4 ${FONT_ISI}` }}>{s.nama}</Box>
                  <Box component="small" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>{s.kelas?.nama || '-'}</Box>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '16px 24px', m: 0, borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: 'minmax(0,1fr)' } }}>
          <Rincian label="Tanggal">{labelTanggal(jadwal.tanggal)}</Rincian>
          <Rincian label="Waktu">
            {jamTitik(jadwal.jam_mulai)} – {jamTitik(jadwal.jam_selesai)}{' '}
            {durasi > 0 && <Box component="span" sx={{ color: t.t5 }}>({durasi} menit)</Box>}
          </Rincian>
          <Rincian label="Jenis layanan">{jadwal.jenis_layanan?.label || '-'}</Rincian>
          <Rincian label="Lokasi">{jadwal.lokasi || '-'}</Rincian>
          <Rincian label="Guru BK">{jadwal.bk?.nama || '-'}</Rincian>
          <Rincian label="Topik" lebar>{jadwal.topik || '-'}</Rincian>
          {jadwal.catatan && <Rincian label="Catatan persiapan" lebar>{jadwal.catatan}</Rincian>}
          {jadwal.alasan_batal && <Rincian label="Alasan dibatalkan" lebar>{jadwal.alasan_batal}</Rincian>}
        </Box>

        {jadwal.jurnal_id && (
          <Box sx={{ ...kotakInfo, flexWrap: 'wrap', alignItems: 'center', bgcolor: campurWarna(t.sukses, t.kertas, 10), color: t.t9, '& > svg': { flex: '0 0 16px', color: t.sukses } }}>
            <IconNotebook size={16} />
            <Box component="span" sx={{ flex: 1, minWidth: 0 }}>Hasil sesi sudah dicatat di jurnal.</Box>
            <TombolTeks onClick={() => onLihatCatatan(jadwal.jurnal_id)}>Lihat catatan</TombolTeks>
          </Box>
        )}

        {milik && terjadwal && (
          <>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', mt: '4px', borderRadius: '0px' }}>
              <TombolUtama disabled={mutation.isPending} onClick={() => ubahStatus('selesai')} sx={TOMBOL_UTAMA}>
                Tandai selesai
              </TombolUtama>
              <TombolGaris disabled={mutation.isPending} onClick={() => ubahStatus('tidak_hadir')} sx={TOMBOL_UTAMA}>
                Tidak hadir
              </TombolGaris>
            </Box>
            {batalAktif ? (
              <Box role="alertdialog" aria-label="Konfirmasi pembatalan" sx={{ display: 'flex', flexDirection: 'column', gap: '12px', p: '16px', borderRadius: `${RADIUS}px`, bgcolor: campurWarna(t.darurat, t.kertas, 6) }}>
                <Box component="p" sx={{ m: 0, fontSize: 15, lineHeight: 1.7, color: t.t9 }}>
                  Batalkan jadwal ini? Jadwal tetap tersimpan dengan status Dibatalkan.
                </Box>
                <CustomOutlinedInput
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  placeholder="Alasan pembatalan, mis. murid mengikuti lomba"
                  inputProps={{ 'aria-label': 'Alasan pembatalan (minimal 5 karakter)' }}
                  fullWidth
                  multiline
                  minRows={2}
                  sx={{ bgcolor: t.kertas }}
                />
                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px', borderRadius: '0px' }}>
                  <TombolTeks onClick={() => setModeBatal(false)}>Tidak</TombolTeks>
                  <TombolGaris
                    disabled={alasan.trim().length < 5 || mutation.isPending}
                    onClick={() => kirim({ status: 'dibatalkan', alasan_batal: alasan.trim() })}
                    sx={{ minHeight: 40, px: '16px', fontSize: '15px', color: t.darurat, borderColor: campurWarna(t.darurat, t.garis, 45), [KASAR_BK]: { minHeight: 44 } }}
                  >
                    Ya, batalkan
                  </TombolGaris>
                </Box>
              </Box>
            ) : (
              <Box sx={barisTeks}>
                {tombolCatat}
                <TombolTeks onClick={() => onUbah(jadwal)}>Ubah jadwal</TombolTeks>
                <TombolTeks merah onClick={() => setModeBatal(true)}>Batalkan jadwal</TombolTeks>
              </Box>
            )}
          </>
        )}

        {milik && !terjadwal && (bisaCatat || !jadwal.jurnal_id) && (
          <Box sx={barisTeks}>
            {tombolCatat}
            {!jadwal.jurnal_id && (
              <TombolTeks disabled={mutation.isPending} onClick={() => ubahStatus('terjadwal')}>Kembalikan ke Terjadwal</TombolTeks>
            )}
          </Box>
        )}

        {!milik && (
          <Box component="p" sx={{ ...kotakInfo, bgcolor: t.kabut, color: t.t7 }}>
            <IconLock size={16} />
            <span>Jadwal milik {jadwal.bk?.nama}. Hanya pemilik yang dapat mengubahnya.</span>
          </Box>
        )}

        {error && <Alert severity="error">{error}</Alert>}
      </Box>
    </DialogBk>
  );
};

JadwalDetailDialog.propTypes = {
  jadwal: PropTypes.object,
  ditolak: PropTypes.bool,
  gagal: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  sekarangMenit: PropTypes.number,
  onClose: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onPesan: PropTypes.func.isRequired,
  onLihatCatatan: PropTypes.func.isRequired,
};

export default JadwalDetailDialog;
