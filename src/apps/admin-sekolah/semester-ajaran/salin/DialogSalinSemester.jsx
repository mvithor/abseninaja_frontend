import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import axiosInstance from 'src/utils/axiosInstance';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import DaftarDitolak from './DaftarDitolak';
import {
  BATAS_WAKTU_SALIN_MS,
  KEADAAN_AWAL_SALIN,
  OPSI_KUERI_PRATINJAU,
  OPSI_MUTASI_SALIN,
  PERINGATAN_TANPA_JADWAL,
  TEKS_KONFIRMASI_LINTAS,
  alamatPratinjauSalin,
  alamatSalin,
  bangunBadanSalin,
  bolehLanjutKePratinjau,
  bolehTutupDialog,
  ditolakUntukKelas,
  kelompokkanDitandai,
  kelompokkanDitolak,
  klasifikasiGalatPratinjau,
  klasifikasiGalatSalin,
  kunciKueriPratinjau,
  labelSemester,
  opsiSumberSalin,
  perluPratinjauUlang,
  periksaSebelumSalin,
  petaNamaKelas,
  pilihanEfektif,
  pratinjauSesuai,
  reducerSalin,
  ringkasHasilSalin,
  ringkasPratinjau,
  teksStatusKelas,
  ubahKelas,
  ubahKosong,
  ubahSemuaKelas,
  ubahSertakanJadwal,
} from './salinSemester';

const ambilPratinjau = async (targetId, sumberId, signal) => {
  const response = await axiosInstance.get(alamatPratinjauSalin(targetId, sumberId), { signal });
  return response.data?.data ?? null;
};

const kirimSalin = async ({ targetId, badan }) => {
  const response = await axiosInstance.post(alamatSalin(targetId), badan, { timeout: BATAS_WAKTU_SALIN_MS });
  return { status: response.status, data: response.data?.data ?? null };
};

const Angka = ({ label, nilai }) => (
  <Box sx={{ minWidth: 120 }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography variant="h6">{nilai}</Typography>
  </Box>
);
Angka.propTypes = { label: PropTypes.string.isRequired, nilai: PropTypes.number.isRequired };

/**
 * Dialog "Salin dari semester lain" untuk satu semester tujuan (target) yang tidak terkunci.
 * Pasang dengan `key={target.id}` supaya keadaan dimulai ulang tiap dibuka.
 */
export default function DialogSalinSemester({ target, daftarSemester, onTutup }) {
  const theme = useTheme();
  const layarKecil = useMediaQuery(theme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const idDasar = useId();
  const [state, dispatch] = useReducer(reducerSalin, KEADAAN_AWAL_SALIN);
  const [pesanLokal, setPesanLokal] = useState('');
  const kirimRef = useRef(false);

  const opsiSumber = useMemo(() => opsiSumberSalin(daftarSemester, target), [daftarSemester, target]);
  const sumber = opsiSumber.find((o) => o.id === state.sumberId) ?? null;

  const kueri = useQuery({
    ...OPSI_KUERI_PRATINJAU,
    queryKey: kunciKueriPratinjau(target.id, state.sumberId),
    queryFn: ({ signal }) => ambilPratinjau(target.id, state.sumberId, signal),
    enabled: state.langkah === 'pratinjau' && Boolean(state.sumberId),
  });
  // hanya jawaban untuk sumber terpilih saat ini yang ditampilkan (jawaban lama tidak menimpa)
  const pratinjau = pratinjauSesuai(kueri.data, state.sumberId) ? kueri.data : null;
  const versiPratinjau = kueri.dataUpdatedAt;
  const lintasTahun = sumber?.lintasTahun === true || pratinjau?.lintas_tahun === true;
  const pilihan = pratinjau ? pilihanEfektif(state.pilihan, pratinjau) : null;
  const butuhPratinjauUlang = perluPratinjauUlang(state, versiPratinjau);
  const pratinjauSiap = Boolean(pratinjau) && !kueri.isFetching && !butuhPratinjauUlang;
  const galatPratinjau = kueri.isError && !kueri.isFetching ? klasifikasiGalatPratinjau(kueri.error) : null;

  const mutasi = useMutation({
    ...OPSI_MUTASI_SALIN,
    mutationFn: kirimSalin,
    onSuccess: ({ status, data }) => {
      dispatch({ type: 'SALIN_BERHASIL', status, data });
      // data lain (jadwal, mata pelajaran, perangkat ajar) ditandai basi; pratinjau tidak dimuat ulang
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'salin-semester' });
    },
    onError: (err) => {
      const info = klasifikasiGalatSalin(err);
      dispatch({ type: 'SALIN_GAGAL', info, versiPratinjau });
      if (info.jenis === 'PRATINJAU_ULANG') kueri.refetch();
    },
    onSettled: () => {
      kirimRef.current = false;
    },
  });

  const menyalin = state.langkah === 'menyalin';

  // menutup tab atau memuat ulang halaman selama menyalin meminta konfirmasi peramban
  useEffect(() => {
    if (!menyalin) return undefined;
    const tahan = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, [menyalin]);

  const tutup = () => {
    if (!bolehTutupDialog(state) || mutasi.isPending || kirimRef.current) return;
    onTutup();
  };

  const ubahPilihan = (berikut) => {
    setPesanLokal('');
    dispatch({ type: 'UBAH_PILIHAN', pilihan: berikut });
  };

  const handleSalin = () => {
    if (kirimRef.current || mutasi.isPending || state.langkah !== 'pratinjau') return;
    const masalah = periksaSebelumSalin({
      pilihan, lintasTahun, konfirmasiLintasTahun: state.konfirmasiLintas, pratinjauSiap,
    });
    if (masalah) {
      setPesanLokal(masalah);
      return;
    }
    kirimRef.current = true;
    setPesanLokal('');
    const badan = bangunBadanSalin({
      sumberId: state.sumberId,
      pilihan,
      pratinjau,
      konfirmasiLintasTahun: lintasTahun && state.konfirmasiLintas,
    });
    dispatch({ type: 'MULAI_SALIN' });
    mutasi.mutate({ targetId: target.id, badan });
  };

  const handlePeriksaUlang = () => {
    dispatch({ type: 'PERIKSA_ULANG', versiPratinjau });
    kueri.refetch();
  };

  const judulTarget = labelSemester(target);
  const idJudul = `${idDasar}-judul`;

  return (
    <Dialog
      open
      onClose={tutup}
      disableEscapeKeyDown={menyalin}
      fullScreen={layarKecil}
      fullWidth
      maxWidth="md"
      aria-labelledby={idJudul}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600 }}>
        Salin dari semester lain
        <Typography variant="body2" color="text.secondary">
          Tujuan: {judulTarget}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {state.galat && state.langkah !== 'tidakPasti' && (
          <Alert severity={state.galat.jenis === 'SEDANG_DIPROSES' ? 'warning' : 'error'} sx={{ mb: 2 }}>
            {state.galat.pesan}
          </Alert>
        )}
        {pesanLokal && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {pesanLokal}
          </Alert>
        )}

        {state.langkah === 'sumber' && (
          <LangkahSumber
            opsiSumber={opsiSumber}
            sumberId={state.sumberId}
            lintasTahun={lintasTahun}
            konfirmasiLintas={state.konfirmasiLintas}
            onPilih={(id) => {
              setPesanLokal('');
              dispatch({ type: 'PILIH_SUMBER', sumberId: id });
            }}
            onSetujuLintas={(nilai) => dispatch({ type: 'SETUJU_LINTAS', nilai })}
          />
        )}

        {(state.langkah === 'pratinjau' || menyalin) && (
          <LangkahPratinjau
            sumberLabel={sumber?.label ?? ''}
            pratinjau={pratinjau}
            pilihan={pilihan}
            memuat={kueri.isFetching}
            galat={galatPratinjau}
            butuhPratinjauUlang={butuhPratinjauUlang}
            terkunci={menyalin}
            lintasTahun={lintasTahun}
            konfirmasiLintas={state.konfirmasiLintas}
            onSetujuLintas={(nilai) => dispatch({ type: 'SETUJU_LINTAS', nilai })}
            onUbah={ubahPilihan}
            onCobaLagi={() => kueri.refetch()}
          />
        )}

        {state.langkah === 'tidakPasti' && (
          <Alert severity="warning">
            {state.galat?.pesan}
          </Alert>
        )}

        {state.langkah === 'hasil' && (
          <HasilSalin hasil={state.hasil} target={target} />
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
        {state.langkah === 'sumber' && (
          <>
            <Button variant="outlined" color="secondary" onClick={tutup}>Batal</Button>
            <Button
              variant="contained"
              disabled={!bolehLanjutKePratinjau(state, lintasTahun)}
              onClick={() => dispatch({ type: 'KE_PRATINJAU', lintasTahun })}
            >
              Lihat Pratinjau
            </Button>
          </>
        )}
        {(state.langkah === 'pratinjau' || menyalin) && (
          <>
            <Button
              variant="outlined"
              color="secondary"
              disabled={menyalin}
              onClick={() => {
                setPesanLokal('');
                dispatch({ type: 'KEMBALI' });
              }}
            >
              Kembali
            </Button>
            <Button
              variant="contained"
              onClick={handleSalin}
              disabled={menyalin || !pratinjauSiap || (pilihan?.kelasIds.length ?? 0) === 0 || (lintasTahun && !state.konfirmasiLintas)}
              startIcon={menyalin ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {menyalin ? 'Menyalin...' : 'Salin'}
            </Button>
          </>
        )}
        {state.langkah === 'tidakPasti' && (
          <>
            <Button variant="outlined" color="secondary" onClick={tutup}>Tutup</Button>
            <Button variant="contained" onClick={handlePeriksaUlang}>Periksa Lewat Pratinjau Ulang</Button>
          </>
        )}
        {state.langkah === 'hasil' && (
          <>
            <Button variant="outlined" color="secondary" onClick={tutup}>Tutup</Button>
            {target.is_aktif === true ? (
              <Button variant="contained" onClick={() => navigate('/dashboard/admin-sekolah/jadwal-mapel')}>
                Tinjau Jadwal Pelajaran
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={() => navigate(`/dashboard/admin-sekolah/semester-ajaran/edit/${target.id}`)}
              >
                Ubah Semester untuk Mengaktifkan
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

DialogSalinSemester.propTypes = {
  target: PropTypes.shape({
    id: PropTypes.string.isRequired,
    is_aktif: PropTypes.bool,
  }).isRequired,
  daftarSemester: PropTypes.array.isRequired,
  onTutup: PropTypes.func.isRequired,
};

function LangkahSumber({ opsiSumber, sumberId, lintasTahun, konfirmasiLintas, onPilih, onSetujuLintas }) {
  if (opsiSumber.length === 0) {
    return <Alert severity="info">Belum ada semester lain di sekolah ini untuk dijadikan sumber.</Alert>;
  }
  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Langkah 1 dari 3: pilih semester sumber. Mata pelajaran, guru pengampu, dan jadwalnya disalin ke semester tujuan.
        Data yang sudah ada di semester tujuan tidak diubah atau dihapus.
      </Typography>
      <CustomFormLabel htmlFor="salin-sumber" sx={{ mt: 1 }}>Semester sumber</CustomFormLabel>
      <CustomSelect
        id="salin-sumber"
        value={sumberId}
        onChange={(e) => onPilih(e.target.value)}
        fullWidth
        displayEmpty
      >
        <MenuItem value="">Pilih semester sumber</MenuItem>
        {opsiSumber.map((o) => (
          <MenuItem key={o.id} value={o.id}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <span>{o.label}</span>
              {o.aktif && <Chip size="small" color="success" label="Aktif" />}
              {o.terkunci && <Chip size="small" label="Terkunci" />}
              {o.lintasTahun && <Chip size="small" color="warning" variant="outlined" label="Tahun ajaran lain" />}
            </Box>
          </MenuItem>
        ))}
      </CustomSelect>
      {lintasTahun && (
        <KotakLintasTahun konfirmasiLintas={konfirmasiLintas} onSetujuLintas={onSetujuLintas} />
      )}
    </Box>
  );
}

LangkahSumber.propTypes = {
  opsiSumber: PropTypes.array.isRequired,
  sumberId: PropTypes.string.isRequired,
  lintasTahun: PropTypes.bool.isRequired,
  konfirmasiLintas: PropTypes.bool.isRequired,
  onPilih: PropTypes.func.isRequired,
  onSetujuLintas: PropTypes.func.isRequired,
};

function KotakLintasTahun({ konfirmasiLintas, onSetujuLintas, terkunci = false }) {
  return (
    <Alert severity="warning" sx={{ mt: 2 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>Lintas tahun ajaran</Typography>
      <Typography variant="body2">
        Semester sumber berada di tahun ajaran lain. Kelas dipilih menurut murid yang sudah ditempatkan di tahun ajaran
        tujuan, jadi pastikan kenaikan kelas dan penempatan murid sudah selesai.
      </Typography>
      <FormControlLabel
        sx={{ mt: 1 }}
        control={(
          <Checkbox
            checked={konfirmasiLintas}
            disabled={terkunci}
            onChange={(e) => onSetujuLintas(e.target.checked)}
          />
        )}
        label={TEKS_KONFIRMASI_LINTAS}
      />
    </Alert>
  );
}

KotakLintasTahun.propTypes = {
  konfirmasiLintas: PropTypes.bool.isRequired,
  onSetujuLintas: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
};

function LangkahPratinjau({
  sumberLabel, pratinjau, pilihan, memuat, galat, butuhPratinjauUlang, terkunci, lintasTahun, konfirmasiLintas,
  onSetujuLintas, onUbah, onCobaLagi,
}) {
  const ringkas = useMemo(() => (pratinjau ? ringkasPratinjau(pratinjau, pilihan) : null), [pratinjau, pilihan]);
  const ditolak = useMemo(() => {
    if (!pratinjau) return [];
    return kelompokkanDitolak(ditolakUntukKelas(pratinjau.jadwal_ditolak, pilihan?.kelasIds), petaNamaKelas(pratinjau.kelas));
  }, [pratinjau, pilihan]);

  if (galat && !pratinjau) {
    return (
      <Alert
        severity={galat.jenis === 'BELUM_TERSEDIA' ? 'info' : 'error'}
        action={galat.jenis === 'BELUM_TERSEDIA' ? undefined : <Button color="inherit" size="small" onClick={onCobaLagi}>Coba Lagi</Button>}
      >
        {galat.pesan}
      </Alert>
    );
  }
  if (!pratinjau) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3, justifyContent: 'center' }}>
        <CircularProgress size={22} />
        <Typography variant="body2">Memuat pratinjau dari {sumberLabel}...</Typography>
      </Box>
    );
  }

  const kelas = Array.isArray(pratinjau.kelas) ? pratinjau.kelas : [];
  const terpilih = new Set(pilihan.kelasIds);
  const semuaTerpilih = kelas.length > 0 && terpilih.size === kelas.length;

  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Langkah 2 dari 3: periksa pratinjau dari <b>{sumberLabel}</b>, pilih kelas, lalu tekan Salin.
      </Typography>
      {butuhPratinjauUlang && (
        <Alert severity="info" sx={{ mb: 2 }} icon={memuat ? <CircularProgress size={18} /> : undefined}>
          {memuat ? 'Memuat pratinjau terbaru...' : 'Pratinjau terbaru belum dimuat.'}
          {!memuat && (
            <Button size="small" onClick={onCobaLagi} sx={{ ml: 1 }}>Muat Ulang Pratinjau</Button>
          )}
        </Alert>
      )}
      {galat && (
        <Alert severity="error" sx={{ mb: 2 }}>{galat.pesan}</Alert>
      )}
      {lintasTahun && (
        <KotakLintasTahun konfirmasiLintas={konfirmasiLintas} onSetujuLintas={onSetujuLintas} terkunci={terkunci} />
      )}

      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography variant="subtitle2">Ringkasan perkiraan untuk kelas terpilih</Typography>
        <Typography variant="caption" color="text.secondary">
          Angka ini perkiraan. Hasil akhir dapat berbeda karena bentrok jadwal antarkelas bergantung pada kelas yang dipilih
          dan data dapat berubah sebelum disalin.
        </Typography>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={2} sx={{ mt: 1 }}>
          <Angka label="Kelas dipilih" nilai={ringkas.kelas} />
          <Angka label="Murid aktif" nilai={ringkas.murid} />
          <Angka label="Mapel akan dibuat" nilai={ringkas.offeringDibuat} />
          <Angka label="Mapel dilengkapi" nilai={ringkas.offeringDiadopsi} />
          <Angka label="Pengampu akan dibuat" nilai={ringkas.pengampuDibuat} />
          <Angka label="Jadwal akan dibuat" nilai={ringkas.jadwalDibuat} />
          <Angka label="Jadwal akan ditolak" nilai={ringkas.jadwalDitolak} />
        </Stack>
        <Typography variant="body2" sx={{ mt: 1 }}>
          Kegiatan non-KBM: {ringkas.nonKbm.diSumber} di sumber, perkiraan {ringkas.nonKbm.akanDibuat} dibuat,
          {' '}{ringkas.nonKbm.sudahAda} sudah ada, {ringkas.nonKbm.ditolak} ditolak.
        </Typography>
      </Paper>

      <FormControlLabel
        sx={{ mt: 1.5 }}
        control={(
          <Checkbox
            checked={pilihan.sertakanJadwal}
            disabled={terkunci}
            onChange={(e) => onUbah(ubahSertakanJadwal(pilihan, e.target.checked))}
          />
        )}
        label="Salin jadwal"
      />
      <Alert severity={pilihan.sertakanJadwal ? 'info' : 'warning'} sx={{ mb: 1 }}>
        {PERINGATAN_TANPA_JADWAL}
      </Alert>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="subtitle2">Kelas ({terpilih.size} dari {kelas.length} dipilih)</Typography>
        <Button size="small" disabled={terkunci || kelas.length === 0} onClick={() => onUbah(ubahSemuaKelas(pilihan, pratinjau, !semuaTerpilih))}>
          {semuaTerpilih ? 'Kosongkan Pilihan' : 'Pilih Semua'}
        </Button>
      </Box>
      {kelas.length === 0 && (
        <Alert severity="info" sx={{ mt: 1 }}>Semester sumber belum punya mata pelajaran untuk disalin.</Alert>
      )}
      <Stack spacing={1} sx={{ mt: 1 }}>
        {kelas.map((k) => (
          <KartuKelas
            key={k.id}
            kelas={k}
            dipilih={terpilih.has(Number(k.id))}
            kosongDipilih={pilihan.kosongIds}
            terkunci={terkunci}
            onPilihKelas={(nilai) => onUbah(ubahKelas(pilihan, k.id, nilai))}
            onPilihKosong={(id, nilai) => onUbah(ubahKosong(pilihan, id, nilai))}
          />
        ))}
      </Stack>

      <DaftarDitolak
        judul="Perkiraan jadwal yang ditolak"
        kelompok={ditolak}
        terpotong={pratinjau.jadwal_ditolak_terpotong === true}
        tampil={Array.isArray(pratinjau.jadwal_ditolak) ? pratinjau.jadwal_ditolak.length : 0}
        total={ditolak.reduce((n, g) => n + g.baris.length, 0)}
        ditandai={kelompokkanDitandai(pratinjau.offering_ditandai)}
      />
      {pratinjau.jadwal_ditolak_terpotong === true && (
        <Typography variant="caption" color="text.secondary">
          Daftar ditolak di pratinjau terpotong; jumlah lengkap tampil di hasil sesudah disalin.
        </Typography>
      )}
    </Box>
  );
}

LangkahPratinjau.propTypes = {
  sumberLabel: PropTypes.string.isRequired,
  pratinjau: PropTypes.object,
  pilihan: PropTypes.object,
  memuat: PropTypes.bool.isRequired,
  galat: PropTypes.object,
  butuhPratinjauUlang: PropTypes.bool.isRequired,
  terkunci: PropTypes.bool.isRequired,
  lintasTahun: PropTypes.bool.isRequired,
  konfirmasiLintas: PropTypes.bool.isRequired,
  onSetujuLintas: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
};

function KartuKelas({ kelas, dipilih, kosongDipilih, terkunci, onPilihKelas, onPilihKosong }) {
  const o = kelas.offering || {};
  const tanpaMurid = Array.isArray(kelas.tanda) && kelas.tanda.includes('TANPA_MURID');
  const kosong = Array.isArray(kelas.offering_kosong) ? kelas.offering_kosong : [];
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Checkbox
          checked={dipilih}
          disabled={terkunci}
          onChange={(e) => onPilihKelas(e.target.checked)}
          inputProps={{ 'aria-label': `Pilih kelas ${kelas.nama_kelas ?? kelas.id}` }}
          sx={{ p: 0.5 }}
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="subtitle2">{kelas.nama_kelas ?? `Kelas ${kelas.id}`}</Typography>
            <Chip size="small" label={`${kelas.murid_aktif ?? 0} murid aktif`} />
            {tanpaMurid && <Chip size="small" color="warning" label="Belum ada murid" />}
            <Chip size="small" variant="outlined" label={teksStatusKelas(kelas.status)} />
          </Box>
          {tanpaMurid && (
            <Typography variant="caption" color="warning.main" component="div">
              Kelas ini belum punya murid aktif; mungkin murid belum ditempatkan. Kelas tetap boleh disalin.
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Mapel di sumber: {o.A ?? 0} berjadwal, {o.B ?? 0} berpengampu tanpa jadwal, {o.C ?? 0} kosong
            {(o.D_berisi ?? 0) + (o.D_kosong ?? 0) > 0 ? `, ${(o.D_berisi ?? 0) + (o.D_kosong ?? 0)} sudah ada di tujuan` : ''}.
            {' '}Jadwal sumber {kelas.jadwal_sumber ?? 0}; perkiraan dibuat {kelas.jadwal_akan_dibuat ?? 0},
            {' '}ditolak {kelas.jadwal_akan_ditolak ?? 0}.
          </Typography>
          {kosong.length > 0 && (
            <Box sx={{ mt: 0.5 }}>
              <Typography variant="caption" color="text.secondary">
                Mata pelajaran tanpa guru dan jadwal (opsional, tidak disalin kecuali dicentang):
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
                {kosong.map((m) => (
                  <FormControlLabel
                    key={m.id}
                    control={(
                      <Checkbox
                        size="small"
                        checked={dipilih && kosongDipilih.includes(String(m.id))}
                        disabled={terkunci || !dipilih}
                        onChange={(e) => onPilihKosong(m.id, e.target.checked)}
                      />
                    )}
                    label={<Typography variant="body2">{m.nama_mapel ?? 'Mata pelajaran'}</Typography>}
                  />
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </Paper>
  );
}

KartuKelas.propTypes = {
  kelas: PropTypes.object.isRequired,
  dipilih: PropTypes.bool.isRequired,
  kosongDipilih: PropTypes.array.isRequired,
  terkunci: PropTypes.bool.isRequired,
  onPilihKelas: PropTypes.func.isRequired,
  onPilihKosong: PropTypes.func.isRequired,
};

function HasilSalin({ hasil, target }) {
  const r = useMemo(() => ringkasHasilSalin(hasil?.data, hasil?.status), [hasil]);
  return (
    <Box>
      <Alert severity={r.adaPerubahan ? 'success' : 'info'} sx={{ mb: 2 }}>
        {r.adaPerubahan
          ? 'Langkah 3 dari 3: semester berhasil disalin.'
          : 'Tidak ada perubahan: semua yang dipilih sudah ada di semester tujuan.'}
      </Alert>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={2}>
          <Angka label="Mapel dibuat" nilai={r.offering.dibuat} />
          <Angka label="Mapel dilengkapi" nilai={r.offering.diadopsi} />
          <Angka label="Mapel sudah ada" nilai={r.offering.sudahAda} />
          <Angka label="Mapel kosong dilewati" nilai={r.offering.kosongDilewati} />
          <Angka label="Pengampu dibuat" nilai={r.pengampu.dibuat} />
          <Angka label="Pengampu nonaktif dilewati" nilai={r.pengampu.nonaktifDilewati} />
          <Angka label="Jadwal dibuat" nilai={r.jadwal.dibuat} />
          <Angka label="Jadwal sudah ada" nilai={r.jadwal.sudahAda} />
          <Angka label="Jadwal ditolak" nilai={r.jadwal.ditolak} />
        </Stack>
        {!r.sertakanJadwal && (
          <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>
            Jadwal tidak ikut disalin. Menyalin ulang dengan jadwal tidak akan menambah jadwal; tambahkan jadwal manual.
          </Typography>
        )}
        {r.dokumen && (
          <Typography variant="body2" sx={{ mt: 1 }}>{r.dokumen}</Typography>
        )}
      </Paper>

      {r.perKelas.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Per kelas</Typography>
          <Stack spacing={0.5}>
            {r.perKelas.map((k) => (
              <Box key={k.kelasId} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 90 }}>{k.nama}</Typography>
                <Chip size="small" variant="outlined" label={k.status} />
                <Typography variant="body2" color="text.secondary">
                  mapel {k.offeringDibuat} dibuat, {k.offeringDiadopsi} dilengkapi; pengampu {k.pengampuDibuat};
                  {' '}jadwal {k.jadwalDibuat} dibuat, {k.jadwalDitolak} ditolak
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      <DaftarDitolak
        judul="Jadwal yang ditolak"
        kelompok={r.ditolak}
        terpotong={r.ditolakTerpotong}
        tampil={r.ditolakTampil}
        total={r.totalDitolak}
        ditandai={r.ditandai}
      />
      {r.totalDitolak > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Jadwal yang ditolak tidak dicoba ulang otomatis; tambahkan manual di Jadwal Pelajaran.
        </Typography>
      )}

      <Alert severity="info" sx={{ mt: 2 }}>
        {target.is_aktif === true
          ? 'Langkah berikutnya: semester ini sudah aktif, jadi tinjau jadwalnya di halaman Jadwal Pelajaran.'
          : 'Langkah berikutnya: tinjau ringkasan dan daftar di atas, lalu aktifkan semester lewat Ubah Semester.'}
        {target.is_aktif === true
          ? ''
          : ' Halaman Jadwal Pelajaran hanya menampilkan semester aktif, jadi jadwal semester ini tampil di sana sesudah diaktifkan.'}
      </Alert>
    </Box>
  );
}

HasilSalin.propTypes = {
  hasil: PropTypes.shape({ data: PropTypes.object, status: PropTypes.number }),
  target: PropTypes.object.isRequired,
};
