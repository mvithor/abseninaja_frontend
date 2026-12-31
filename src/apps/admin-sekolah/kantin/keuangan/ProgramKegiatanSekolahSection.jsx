// Seksi Tahap 3 EduPay pada Portal Admin Sekolah:
// Pembuatan program/tagihan kegiatan resmi sekolah (Study Tour, Kas Kelas, Kegiatan Lainnya),
// pemantauan pembayar (read-only), buka/tutup status, dan pengajuan pencairan ke rekening resmi sekolah.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { IconBuildingBank, IconCalendarEvent, IconEye, IconPlus } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { OPSI_MUTASI_TANPA_JEDA, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import {
  BATAS_KANTIN,
  buatKunciIdempotensi,
  formatRupiah,
  formatWaktu,
  pesanGalatKantin,
} from 'src/apps/admin-kantin/kantin';
import {
  DAFTAR_BANK_OUTBOUND_OPSI,
  JENIS_KEGIATAN_OPSI,
  labelJenisKegiatan,
  sasaranPencairanKegiatan,
  validasiAjukanPencairanKegiatan,
  validasiBuatKegiatan,
} from 'src/apps/murid-edupay/aturanEdupayMurid';
import { KUNCI_KANTIN_SEKOLAH } from '../kantinSekolah';
import {
  ajukanPencairanKegiatanSekolah,
  ambilDaftarKegiatanSekolah,
  ambilDetailKegiatanSekolah,
  buatKegiatanSekolah,
  ubahStatusKegiatanSekolah,
} from '../api';

const ProgramKegiatanSekolahSection = ({ userId, timeZone, onSukses, onGalat, onSegarkanRekon }) => {
  const queryClient = useQueryClient();

  // Dialog buat kegiatan
  const [bukaBuat, setBukaBuat] = useState(false);
  const [namaKegiatan, setNamaKegiatan] = useState('');
  const [jenisKegiatan, setJenisKegiatan] = useState('STUDY_TOUR');
  const [nominalTagihan, setNominalTagihan] = useState('');
  const [batasBayar, setBatasBayar] = useState('');
  const [catatanBuat, setCatatanBuat] = useState('');
  const [galatBuat, setGalatBuat] = useState('');

  // Dialog detail pembayar & riwayat pencairan
  const [detailId, setDetailId] = useState(null);

  // Dialog ajukan pencairan ke rekening resmi sekolah
  const [targetCair, setTargetCair] = useState(null);
  const [nominalCair, setNominalCair] = useState('');
  const [bankCair, setBankCair] = useState('BCA');
  const [rekCair, setRekCair] = useState('');
  const [namaRekCair, setNamaRekCair] = useState('');
  const [catatanCair, setCatatanCair] = useState('');
  const [galatCair, setGalatCair] = useState('');

  const sasaranCairAktif = targetCair
    ? sasaranPencairanKegiatan({ kegiatanId: targetCair.id, nominal: nominalCair, nomorRekening: rekCair })
    : null;
  const kunciCair = useKunciHasilTidakPasti(sasaranCairAktif);

  const kegiatanQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.kegiatan, userId],
    queryFn: () => ambilDaftarKegiatanSekolah({}),
  });

  const detailQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.kegiatan, userId, 'detail', detailId],
    queryFn: () => ambilDetailKegiatanSekolah(detailId),
    enabled: Boolean(detailId),
  });

  const segarkan = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.kegiatan, userId] });
    onSegarkanRekon?.();
  };

  const buatMut = useKirimSekali(
    jagaMutasiSesi({
      ...OPSI_MUTASI_TANPA_JEDA,
      mutationFn: buatKegiatanSekolah,
      onSuccess: (res) => {
        segarkan();
        setBukaBuat(false);
        setGalatBuat('');
        onSukses?.(res?.msg || 'Program kegiatan sekolah berhasil dibuat.');
      },
      onError: (err) => setGalatBuat(pesanGalatKantin(err, 'Program kegiatan belum dapat dibuat.')),
    }),
  );

  const statusMut = useKirimSekali(
    jagaMutasiSesi({
      ...OPSI_MUTASI_TANPA_JEDA,
      mutationFn: ubahStatusKegiatanSekolah,
      onSuccess: (res) => {
        segarkan();
        onSukses?.(res?.msg || 'Status kegiatan sekolah diperbarui.');
      },
      onError: (err) => onGalat?.(pesanGalatKantin(err, 'Status kegiatan belum dapat diperbarui.')),
    }),
  );

  const cairMut = useMutasiUang({
    jenis: 'pencairanKegiatan',
    kirim: ajukanPencairanKegiatanSekolah,
    sasaranDari: ({ id, payload }) =>
      sasaranPencairanKegiatan({ kegiatanId: id, nominal: payload?.nominal, nomorRekening: payload?.nomor_rekening }),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkan();
      setTargetCair(null);
      setGalatCair('');
      onSukses?.(
        sudahTercatat
          ? 'Pengajuan pencairan kegiatan identik sudah tercatat sebelumnya.'
          : res?.msg || 'Pengajuan pencairan dana kegiatan ke rekening sekolah berhasil dikirim ke Super Admin.',
      );
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        segarkan();
        setGalatCair(pesan);
        return;
      }
      setGalatCair(pesanGalatKantin(err, 'Pengajuan pencairan kegiatan belum dapat diproses.'));
    },
  });

  const handleBuat = (e) => {
    e.preventDefault();
    const err = validasiBuatKegiatan({
      nama_kegiatan: namaKegiatan,
      jenis_kegiatan: jenisKegiatan,
      nominal_tagihan: nominalTagihan,
      batas_bayar: batasBayar,
      catatan: catatanBuat,
    });
    if (err) {
      setGalatBuat(err);
      return;
    }
    setGalatBuat('');
    const catatanBersih = String(catatanBuat || '').trim();
    buatMut.mutate({
      nama_kegiatan: namaKegiatan.trim(),
      jenis_kegiatan: jenisKegiatan,
      nominal_tagihan: Math.trunc(Number(nominalTagihan)),
      ...(batasBayar ? { batas_bayar: new Date(batasBayar).toISOString() } : {}),
      ...(catatanBersih ? { catatan: catatanBersih } : {}),
    });
  };

  const handleAjukanCair = (e) => {
    e.preventDefault();
    if (!targetCair) return;
    const err = validasiAjukanPencairanKegiatan({
      kegiatan: targetCair,
      nominal: nominalCair,
      kode_bank: bankCair,
      nomor_rekening: rekCair,
      nama_pemilik_rekening: namaRekCair,
      catatan: catatanCair,
      kirimUlang: kunciCair.terkunci,
    });
    if (err) {
      setGalatCair(err);
      return;
    }
    setGalatCair('');
    const catatanBersih = String(catatanCair || '').trim();
    cairMut.ajukan({
      id: targetCair.id,
      payload: {
        nominal: Math.trunc(Number(nominalCair)),
        kode_bank: bankCair,
        nomor_rekening: rekCair.replace(/\D/g, ''),
        nama_pemilik_rekening: namaRekCair.trim(),
        idempotency_key: buatKunciIdempotensi('pcr-keg'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  const items = kegiatanQuery.data?.items || [];

  return (
    <section className="ktn-kartu">
      <div className="ktn-kartu-judul">
        <div>
          <h2>Program & Tagihan Kegiatan Resmi Sekolah</h2>
          <p>
            Buat iuran Study Tour atau Kas Kelas resmi yang dapat dibayar murid/wali dari Saku Kegiatan. Pencairan dana hanya ke rekening resmi sekolah melalui persetujuan Super Admin.
          </p>
        </div>
        <Button
          variant="contained"
          size="small"
          startIcon={<IconPlus size={16} />}
          onClick={() => {
            setNamaKegiatan('');
            setJenisKegiatan('STUDY_TOUR');
            setNominalTagihan('');
            setBatasBayar('');
            setCatatanBuat('');
            setGalatBuat('');
            setBukaBuat(true);
          }}
        >
          Buat program kegiatan
        </Button>
      </div>

      {kegiatanQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : kegiatanQuery.isError ? (
        <Alert
          severity="error"
          action={(
            <Button color="inherit" size="small" onClick={() => kegiatanQuery.refetch()}>
              Coba lagi
            </Button>
          )}
        >
          {pesanGalatKantin(kegiatanQuery.error, 'Gagal memuat daftar program kegiatan sekolah.')}
        </Alert>
      ) : items.length === 0 ? (
        <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
          Belum ada program kegiatan sekolah. Klik &ldquo;Buat program kegiatan&rdquo; untuk memulai.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Program Kegiatan</TableCell>
                <TableCell>Jenis</TableCell>
                <TableCell align="right">Tagihan / Murid</TableCell>
                <TableCell align="center">Pembayar</TableCell>
                <TableCell align="right">Saldo Terkumpul</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell align="center">Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((keg) => (
                <TableRow key={keg.id} hover>
                  <TableCell>
                    <Typography variant="subtitle2" fontWeight={600}>
                      {keg.nama_kegiatan}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {keg.kode_kegiatan}
                      {keg.nama_kelas ? ` · Kelas ${keg.nama_kelas}` : ' · Seluruh Murid'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={labelJenisKegiatan(keg.jenis_kegiatan)} variant="outlined" />
                  </TableCell>
                  <TableCell align="right">{formatRupiah(keg.nominal_tagihan)}</TableCell>
                  <TableCell align="center">{keg.jumlah_pembayar ?? 0}</TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={700} color="primary.main">
                      {formatRupiah(keg.saldo_terkumpul)}
                    </Typography>
                    {Number(keg.total_dicairkan || 0) > 0 && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        Dicairkan: {formatRupiah(keg.total_dicairkan)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label={keg.status === 'AKTIF' ? 'Aktif' : 'Ditutup'}
                      color={keg.status === 'AKTIF' ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={0.75} justifyContent="center" flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<IconEye size={15} />}
                        onClick={() => setDetailId(keg.id)}
                      >
                        Pembayar
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={statusMut.isPending}
                        onClick={() =>
                          statusMut.mutate({
                            id: keg.id,
                            payload: { status: keg.status === 'AKTIF' ? 'DITUTUP' : 'AKTIF' },
                          })
                        }
                      >
                        {keg.status === 'AKTIF' ? 'Tutup' : 'Buka'}
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={Number(keg.saldo_terkumpul || 0) < 1000}
                        startIcon={<IconBuildingBank size={15} />}
                        onClick={() => {
                          setTargetCair(keg);
                          setNominalCair(String(keg.saldo_terkumpul || ''));
                          setBankCair('BCA');
                          setRekCair('');
                          setNamaRekCair('');
                          setCatatanCair('');
                          setGalatCair('');
                        }}
                      >
                        Cairkan
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Dialog Buat Program Kegiatan */}
      <Dialog open={bukaBuat} onClose={() => !buatMut.isPending && setBukaBuat(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleBuat} noValidate>
          <DialogTitle>Buat Program Kegiatan Sekolah</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.5}>
              {galatBuat && <Alert severity="error">{galatBuat}</Alert>}
              <Box>
                <CustomFormLabel htmlFor="keg-nama" sx={{ mt: 0 }}>
                  Nama Program Kegiatan
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-nama"
                  value={namaKegiatan}
                  onChange={(e) => setNamaKegiatan(e.target.value)}
                  inputProps={{ maxLength: 120 }}
                  placeholder="Contoh: Study Tour Semester Genap"
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="keg-jenis" sx={{ mt: 0 }}>
                  Jenis Kegiatan
                </CustomFormLabel>
                <CustomSelect
                  id="keg-jenis"
                  value={jenisKegiatan}
                  onChange={(e) => setJenisKegiatan(e.target.value)}
                  fullWidth
                >
                  {JENIS_KEGIATAN_OPSI.map((opsi) => (
                    <MenuItem key={opsi.kode} value={opsi.kode}>
                      {opsi.label}
                    </MenuItem>
                  ))}
                </CustomSelect>
              </Box>
              <Box>
                <CustomFormLabel htmlFor="keg-nominal" sx={{ mt: 0 }}>
                  Nominal Tagihan per Murid (Rp)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-nominal"
                  value={nominalTagihan}
                  onChange={(e) => setNominalTagihan(e.target.value.replace(/\D/g, ''))}
                  inputProps={{ inputMode: 'numeric' }}
                  placeholder="Contoh: 150000"
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="keg-batas" sx={{ mt: 0 }}>
                  Batas Waktu Bayar (Opsional)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-batas"
                  type="datetime-local"
                  value={batasBayar}
                  onChange={(e) => setBatasBayar(e.target.value)}
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="keg-catatan" sx={{ mt: 0 }}>
                  Catatan / Keterangan (Opsional)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-catatan"
                  value={catatanBuat}
                  onChange={(e) => setCatatanBuat(e.target.value)}
                  inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
                  placeholder="Keterangan singkat tujuan program"
                  fullWidth
                />
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setBukaBuat(false)} disabled={buatMut.isPending}>
              Batal
            </Button>
            <Button type="submit" variant="contained" disabled={buatMut.isPending}>
              {buatMut.isPending ? 'Menyimpan...' : 'Simpan Program'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Dialog Detail Pembayar & Pencairan Kegiatan (Read-Only) */}
      <Dialog open={Boolean(detailId)} onClose={() => setDetailId(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconCalendarEvent size={20} />
            <span>{detailQuery.data?.kegiatan?.nama_kegiatan || 'Detail Program Kegiatan'}</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {detailQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : detailQuery.isError ? (
            <Alert severity="error">
              {pesanGalatKantin(detailQuery.error, 'Gagal memuat rincian pembayar kegiatan.')}
            </Alert>
          ) : (
            <Stack spacing={2}>
              <Typography variant="subtitle2" fontWeight={700}>
                Daftar Murid Sudah Membayar ({detailQuery.data?.pembayaran?.length ?? 0})
              </Typography>
              {(detailQuery.data?.pembayaran || []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Belum ada murid yang membayar program kegiatan ini.
                </Typography>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Waktu</TableCell>
                        <TableCell>Nama Murid</TableCell>
                        <TableCell>NISN / Kelas</TableCell>
                        <TableCell>Pembayar</TableCell>
                        <TableCell align="right">Nominal</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(detailQuery.data?.pembayaran || []).map((b) => (
                        <TableRow key={b.id}>
                          <TableCell>{formatWaktu(b.dibuat_pada, timeZone)}</TableCell>
                          <TableCell>{b.siswa?.nama || '-'}</TableCell>
                          <TableCell>{`${b.siswa?.nis || '-'} · ${b.siswa?.kelas || '-'}`}</TableCell>
                          <TableCell>{b.peran_pembayar === 'WALI_UTAMA' ? 'Wali Utama' : 'Murid'}</TableCell>
                          <TableCell align="right">{formatRupiah(b.nominal)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {(detailQuery.data?.pencairan || []).length > 0 && (
                <>
                  <Typography variant="subtitle2" fontWeight={700}>
                    Riwayat Pencairan ke Rekening Resmi Sekolah
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Kode</TableCell>
                          <TableCell>Rekening Sekolah</TableCell>
                          <TableCell align="right">Nominal</TableCell>
                          <TableCell align="center">Status</TableCell>
                          <TableCell>Bukti / Alasan</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(detailQuery.data?.pencairan || []).map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>{p.kode_pencairan}</TableCell>
                            <TableCell>{`${p.nama_bank} · ${p.nomor_rekening} (a.n. ${p.nama_pemilik_rekening})`}</TableCell>
                            <TableCell align="right">{formatRupiah(p.nominal)}</TableCell>
                            <TableCell align="center">
                              <Chip
                                size="small"
                                label={p.status === 'SELESAI' ? 'Selesai' : p.status === 'DITOLAK' ? 'Ditolak' : 'Menunggu Super Admin'}
                                color={p.status === 'SELESAI' ? 'success' : p.status === 'DITOLAK' ? 'error' : 'warning'}
                              />
                            </TableCell>
                            <TableCell>{p.bukti_transfer || p.alasan_tolak || '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDetailId(null)}>Tutup</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Ajukan Pencairan ke Rekening Resmi Sekolah */}
      <Dialog open={Boolean(targetCair)} onClose={() => !cairMut.isPending && setTargetCair(null)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleAjukanCair} noValidate>
          <DialogTitle>Ajukan Pencairan ke Rekening Sekolah</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.5}>
              <Alert severity="info">
                Dana kegiatan hanya dicairkan ke rekening resmi sekolah setelah diverifikasi Super Admin. Saldo terkumpul: <strong>{formatRupiah(targetCair?.saldo_terkumpul ?? 0)}</strong>.
              </Alert>
              {kunciCair.entri && <Alert severity="warning">{kunciCair.entri.pesan}</Alert>}
              {galatCair && <Alert severity="error">{galatCair}</Alert>}
              <Box>
                <CustomFormLabel htmlFor="pcr-keg-nom" sx={{ mt: 0 }}>
                  Nominal Pencairan (Rp)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="pcr-keg-nom"
                  value={nominalCair}
                  onChange={(e) => setNominalCair(e.target.value.replace(/\D/g, ''))}
                  inputProps={{ inputMode: 'numeric' }}
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="pcr-keg-bank" sx={{ mt: 0 }}>
                  Bank Rekening Resmi Sekolah
                </CustomFormLabel>
                <CustomSelect id="pcr-keg-bank" value={bankCair} onChange={(e) => setBankCair(e.target.value)} fullWidth>
                  {DAFTAR_BANK_OUTBOUND_OPSI.map((b) => (
                    <MenuItem key={b.kode} value={b.kode}>
                      {b.label}
                    </MenuItem>
                  ))}
                </CustomSelect>
              </Box>
              <Box>
                <CustomFormLabel htmlFor="pcr-keg-rek" sx={{ mt: 0 }}>
                  Nomor Rekening Sekolah (6-25 Digit)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="pcr-keg-rek"
                  value={rekCair}
                  onChange={(e) => setRekCair(e.target.value.replace(/\D/g, '').slice(0, 25))}
                  inputProps={{ inputMode: 'numeric', maxLength: 25 }}
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="pcr-keg-nama" sx={{ mt: 0 }}>
                  Nama Pemilik Rekening Sekolah
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="pcr-keg-nama"
                  value={namaRekCair}
                  onChange={(e) => setNamaRekCair(e.target.value)}
                  inputProps={{ maxLength: 150 }}
                  placeholder="Contoh: Rekening Resmi SMA Negeri 1"
                  fullWidth
                />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="pcr-keg-catatan" sx={{ mt: 0 }}>
                  Catatan (Opsional)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="pcr-keg-catatan"
                  value={catatanCair}
                  onChange={(e) => setCatatanCair(e.target.value)}
                  inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
                  fullWidth
                />
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setTargetCair(null)} disabled={cairMut.isPending}>
              Batal
            </Button>
            <Button type="submit" variant="contained" disabled={cairMut.isPending}>
              {cairMut.isPending ? 'Mengirim...' : 'Ajukan ke Super Admin'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </section>
  );
};

ProgramKegiatanSekolahSection.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  timeZone: PropTypes.string,
  onSukses: PropTypes.func,
  onGalat: PropTypes.func,
  onSegarkanRekon: PropTypes.func,
};

export default ProgramKegiatanSekolahSection;
