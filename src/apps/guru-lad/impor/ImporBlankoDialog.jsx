import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Typography, useMediaQuery,
} from '@mui/material';
import { IconFileSpreadsheet } from '@tabler/icons-react';
import { pratinjauImpor, simpanImpor } from '../api';
import KolomIsian from '../komponen/KolomIsian';
import KartuBerkasImpor from './KartuBerkasImpor';
import useSegarkanIzin from '../useSegarkanIzin';
import {
  analisisGalatImporBlanko, butirBaru, isiDariLaporan, periksaPilihan, susunMeta,
  tahunAjaranSekarang, tandaPermintaan, validasiDaftarBlankoImpor,
} from './impor';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalSekolah } from 'src/utils/waktuSekolah';
import AlertStatusUnggah from 'src/components/berkas/AlertStatusUnggah';
import { apakahKirimTerkunci } from 'src/components/berkas/keadaanFormUnggah';
import { KONFIG_DAFTAR_UNGGAH, muatUlangDaftarLayar } from 'src/components/berkas/muatUlangDaftar';

const BERSAMA_AWAL = (zona) => ({ semester: '', tahun_ajaran: tahunAjaranSekarang(tanggalSekolah(zona)), mapel: '' });

/**
 * Impor blanko nilai semester. Satu berkas Excel = satu kelas baru; berkas tidak pernah menimpa kelas yang ada.
 * Alur: pilih berkas, periksa (server membaca dan melaporkan, tanpa menyimpan), lalu simpan. Simpan hanya
 * dapat dilakukan bila pemeriksaan terakhir bersih dan tidak ada isian yang berubah sesudahnya.
 */
export default function ImporBlankoDialog({ buka, onTutup, onSukses }) {
  const queryClient = useQueryClient();
  const segarkanIzin = useSegarkanIzin();
  const layarKecil = useMediaQuery((tema) => tema.breakpoints.down('sm'));
  const zona = useSchoolTimezone();
  const [butir, setButir] = useState([]);
  const [bersama, setBersama] = useState(() => BERSAMA_AWAL(zona));
  const [laporan, setLaporan] = useState(null); // daftar laporan per berkas dari server
  const [dapatDisimpan, setDapatDisimpan] = useState(false);
  const [tandaPeriksa, setTandaPeriksa] = useState(null);
  const [ditolak, setDitolak] = useState([]);
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [aksiTerakhir, setAksiTerakhir] = useState(null);
  const [sudahPeriksaHasilTidakPasti, setSudahPeriksaHasilTidakPasti] = useState(false);
  const nomor = useRef(0);
  const inputBerkas = useRef(null);
  const terpasangRef = useRef(true);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const tandaSekarang = butir.length > 0 ? tandaPermintaan(butir, bersama) : null;
  const sudahDiperiksa = laporan !== null && tandaPeriksa === tandaSekarang;
  const basi = laporan !== null && !sudahDiperiksa;

  const bersihkanHasil = () => {
    setLaporan(null);
    setDapatDisimpan(false);
    setTandaPeriksa(null);
    setGalatUnggah(null);
    setStatusUnggah(null);
  };
  const atur = (k) => (e) => setBersama((s) => ({ ...s, [k]: e.target.value }));

  const terimaLaporan = (data, tanda, dariButir) => {
    setLaporan(data.berkas);
    setDapatDisimpan(Boolean(data.dapat_disimpan));
    setButir(isiDariLaporan(dariButir, data.berkas));
    // Tanda dihitung dari butir SESUDAH diisi dari laporan, supaya pengisian awal tidak dianggap perubahan guru.
    setTandaPeriksa(tanda);
  };

  const periksa = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: ({ daftar, meta }) =>
      pratinjauImpor(daftar.map((b) => b.file), meta, {
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      }),
    onSuccess: (data, { daftar }) => {
      if (!terpasangRef.current) return;
      const sesudah = isiDariLaporan(daftar, data.berkas);
      terimaLaporan(data, tandaPermintaan(sesudah, bersama), daftar);
      setGalatUnggah(null);
      setStatusUnggah(null);
    },
    onError: (error) => {
      segarkanIzin(error);
      if (!terpasangRef.current) return;
      const info = analisisGalatImporBlanko(error, { adalahSimpan: false });
      if (info.dibatalkan) return;
      bersihkanHasil();
      setGalatUnggah(info);
    },
  });

  const simpan = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: ({ daftar, meta }) =>
      simpanImpor(daftar.map((b) => b.file), meta, {
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      }),
    onSuccess: (hasil) => {
      if (!terpasangRef.current) return;
      kosongkan();
      onSukses(hasil);
    },
    onError: (error, { daftar }) => {
      segarkanIzin(error);
      if (!terpasangRef.current) return;
      const info = analisisGalatImporBlanko(error, { adalahSimpan: true });
      if (info.dibatalkan) return;
      const data = error.response?.data;
      if (Array.isArray(data?.berkas)) {
        // Server menolak seluruh impor dan melaporkan sebabnya per berkas: tampilkan di kartu masing-masing.
        const sesudah = isiDariLaporan(daftar, data.berkas);
        terimaLaporan({ berkas: data.berkas, dapat_disimpan: false }, tandaPermintaan(sesudah, bersama), daftar);
      }
      setStatusUnggah(null);
      setGalatUnggah(info);
    },
  });

  const sedangSimpanAtauSelesai = apakahKirimTerkunci({
    sedangMengirim: simpan.isPending,
    sudahBerhasil: simpan.isSuccess,
  });
  const tombolSimpanTerkunci = apakahKirimTerkunci({
    sedangMengirim: simpan.isPending,
    sudahBerhasil: simpan.isSuccess,
    hasilTidakPasti: Boolean(galatUnggah?.hasilTidakPasti),
    sudahPeriksaHasilTidakPasti,
  });
  const sibuk = periksa.isPending || sedangSimpanAtauSelesai;

  function kosongkan() {
    periksa.reset();
    simpan.reset();
    setButir([]); setBersama(BERSAMA_AWAL(zona)); setLaporan(null); setDapatDisimpan(false);
    setTandaPeriksa(null); setDitolak([]); setGalatUnggah(null); setStatusUnggah(null);
    setAksiTerakhir(null);
    setSudahPeriksaHasilTidakPasti(false);
  }

  const pilih = (e) => {
    const { diterima, ditolak: tolak } = periksaPilihan(e.target.files, butir.map((b) => b.file));
    e.target.value = ''; // supaya berkas yang sama dapat dipilih lagi setelah diperbaiki di Excel
    setDitolak(tolak);
    if (diterima.length === 0) return;
    setButir((b) => [...b, ...diterima.map((f) => { nomor.current += 1; return butirBaru(f, nomor.current); })]);
    bersihkanHasil();
  };

  const ubahButir = (id, perubahan) => setButir((b) => b.map((x) => (x.id === id ? { ...x, ...perubahan } : x)));
  const hapusButir = (id) => { setButir((b) => b.filter((x) => x.id !== id)); bersihkanHasil(); };

  const kirim = (mutasi, jenisAksi) => () => {
    if (sibuk) return;
    if (jenisAksi === 'simpan' && tombolSimpanTerkunci) return;
    const validasi = validasiDaftarBlankoImpor(butir.map((b) => b.file));
    if (!validasi.valid) {
      setGalatUnggah({
        pesan: validasi.pesan,
        dibatalkan: false,
        hasilTidakPasti: false,
        perluMuatUlang: false,
        dapatDiulangManual: false,
      });
      return;
    }
    setGalatUnggah(null);
    setStatusUnggah(null);
    setAksiTerakhir(jenisAksi);
    mutasi.mutate({ daftar: butir, meta: susunMeta(butir, bersama) });
  };

  const muatUlangDaftarKelas = () => muatUlangDaftarLayar(queryClient, 'imporBlankoLad');

  const cobaLagiTerakhir = () => {
    if (aksiTerakhir === 'simpan' && bolehSimpan) {
      kirim(simpan, 'simpan')();
    } else if (butir.length > 0) {
      kirim(periksa, 'periksa')();
    }
  };

  const tutup = () => { if (!sibuk) { kosongkan(); onTutup(); } };
  const bolehSimpan = sudahDiperiksa && dapatDisimpan && !periksa.isPending && !tombolSimpanTerkunci;

  return (
    <Dialog open={buka} onClose={tutup} maxWidth="md" fullWidth fullScreen={layarKecil}>
      <DialogTitle>Impor dari Blanko Nilai</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Satu berkas Excel (.xlsx) menjadi satu kelas baru lengkap dengan lingkup materi, TP, proyek, daftar murid, dan
            nilai yang sudah terisi. Berkas tidak pernah menimpa kelas yang sudah ada. Kolom jumlah, rata-rata, dan nilai
            rapor di blanko diabaikan karena dihitung sendiri oleh aplikasi. Bila ada satu saja sel yang salah, tidak ada
            kelas yang dibuat.
          </Typography>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <KolomIsian
              id="impor-semester"
              pilih
              label="Semester"
              value={bersama.semester}
              onChange={atur('semester')}
              disabled={sibuk}
              bantuan="Berlaku untuk semua berkas. Bila dikosongkan, semester mengikuti isi blanko."
              sx={{ flex: 1 }}
            >
              <MenuItem value="">Ikuti isi blanko</MenuItem>
              <MenuItem value="Ganjil">Ganjil</MenuItem>
              <MenuItem value="Genap">Genap</MenuItem>
            </KolomIsian>
            <KolomIsian
              id="impor-tahun-ajaran"
              label="Tahun ajaran"
              placeholder="2026/2027"
              value={bersama.tahun_ajaran}
              onChange={atur('tahun_ajaran')}
              disabled={sibuk}
              sx={{ flex: 1 }}
            />
            <KolomIsian
              id="impor-mapel"
              label="Mata pelajaran"
              placeholder="mis. Bahasa Arab"
              value={bersama.mapel}
              onChange={atur('mapel')}
              disabled={sibuk}
              bantuan="Blanko biasanya tidak mengisinya"
              sx={{ flex: 1 }}
            />
          </Stack>

          <input
            ref={inputBerkas}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            multiple
            hidden
            onChange={pilih}
          />
          <Button
            variant="outlined"
            startIcon={<IconFileSpreadsheet size={18} />}
            onClick={() => inputBerkas.current?.click()}
            disabled={sibuk}
            sx={{ alignSelf: 'flex-start' }}
          >
            {butir.length === 0 ? 'Pilih berkas blanko' : 'Tambah berkas'}
          </Button>

          {ditolak.length > 0 && (
            <Alert severity="warning" onClose={() => setDitolak([])}>
              <Stack component="ul" sx={{ m: 0, pl: 2 }}>
                {ditolak.map((x, i) => <li key={`${x.nama}-${i}`}>{x.nama}: {x.alasan}</li>)}
              </Stack>
            </Alert>
          )}

          {butir.map((b, i) => (
            <KartuBerkasImpor
              key={b.id}
              butir={b}
              laporan={laporan ? laporan[i] : null}
              placeholderMapel={bersama.mapel}
              terkunci={sibuk}
              onUbah={(p) => ubahButir(b.id, p)}
              onHapus={() => hapusButir(b.id)}
            />
          ))}

          {basi && (
            <Alert severity="info">Ada isian yang berubah sesudah pemeriksaan terakhir. Periksa ulang sebelum menyimpan.</Alert>
          )}
          {sudahDiperiksa && dapatDisimpan && (
            <Alert severity="success">
              Semua berkas lolos pemeriksaan. Simpan akan membuat {butir.length} kelas baru.
            </Alert>
          )}
          <AlertStatusUnggah
            statusUnggah={statusUnggah}
            galatUnggah={galatUnggah}
            labelDaftar={KONFIG_DAFTAR_UNGGAH.imporBlankoLad.labelDaftar}
            daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.imporBlankoLad.daftarAktifDiHalaman}
            sedangMengirim={sibuk}
            onTutup={() => setGalatUnggah(null)}
            onMuatUlang={muatUlangDaftarKelas}
            onCobaLagi={cobaLagiTerakhir}
            onStatusPeriksaBerubah={setSudahPeriksaHasilTidakPasti}
            sx={{ mb: 0 }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
        <Button onClick={tutup} disabled={sibuk}>Batal</Button>
        <Button variant="outlined" onClick={kirim(periksa, 'periksa')} disabled={sibuk || butir.length === 0}>
          {periksa.isPending ? 'Memeriksa...' : (laporan ? 'Periksa ulang' : 'Periksa berkas')}
        </Button>
        <Button variant="contained" onClick={kirim(simpan, 'simpan')} disabled={!bolehSimpan}>
          {simpan.isPending ? 'Menyimpan...' : 'Simpan semua kelas'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ImporBlankoDialog.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  onSukses: PropTypes.func.isRequired,
};
