// "Unduh laporan kehadiran" sesuai rancangan: periode, kelas, dan format berkas.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, CircularProgress } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import { ambilGenerasiSesi, sesiMasihSama } from 'src/utils/cacheSesi';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalDiZona } from '../aturan/waktu.js';
import {
  DUKUNGAN_UNDUH, JALUR_UNDUH, PERIODE, formatBawaan, galatRentang, hasilUnduh, permintaanUnduh, pesanGalatUnduh,
  rentangUnduh,
} from '../sumber/unduh.js';
import { adalahBelumTersedia } from '../sumber/muat.js';
import { daftarTingkat } from '../sumber/peta.js';
import { sebutanTingkat } from '../../pengumuman/sasaran.js';
import { kueriPeta } from '../kueri.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import Dropdown from '../umum/Dropdown.jsx';
import { Bidang, DuaKolom, Galat, KartuPilih } from '../umum/Isian.jsx';
import { pemilihKotak, sembunyi } from '../umum/rancangan.js';
import { useToast } from '../umum/konteksToast.js';

const BELUM = 'Belum tersedia';

/** Kelas dari peta dasbor, dikelompokkan per tingkat. */
function opsiKelas(kelas, dipilih, didukung) {
  const baris = (k) => ({
    nilai: `k:${k.id}`,
    teks: k.nama,
    ...(didukung ? (k.jumlahMurid !== null && { kecil: `${new Intl.NumberFormat('id-ID').format(k.jumlahMurid)} murid` }) : { kecil: BELUM }),
    nonaktif: !didukung,
    dipilih: String(k.id) === String(dipilih),
  });
  const tingkat = daftarTingkat(kelas);
  return [
    { nilai: 'semua', teks: kelas.length ? `Semua kelas (${kelas.length})` : 'Semua kelas', dipilih: dipilih === null, luas: true },
    ...tingkat.flatMap((t) => [
      { nilai: `t:${t.id}`, jenis: 'judul', teks: sebutanTingkat(t.nama), dipilih: false },
      ...kelas.filter((k) => k.tingkatId === t.id).map(baris),
    ]),
    ...kelas.filter((k) => k.tingkatId === null).map(baris),
  ];
}

/** `dukungan` hanya diganti di uji; aslinya satu konstanta di sumber/unduh.js. */
const DialogUnduh = ({ hariIni, onTutup, dukungan = DUKUNGAN_UNDUH }) => {
  const toast = useToast();
  const zona = useSchoolTimezone();
  // Tanggal sekolah yang diketahui saat tombol terakhir ditekan; `hariIni` induk baru berganti pada detak menit berikutnya.
  const [tanggalTekan, setTanggalTekan] = useState(hariIni);
  const acuan = tanggalTekan > hariIni ? tanggalTekan : hariIni;
  // Daftar kelas hari sebelumnya tetap dipakai selagi hari baru dimuat; hari belajarnya tidak.
  const peta = useQuery({ ...kueriPeta(acuan), placeholderData: (lama) => lama });
  const data = adalahBelumTersedia(peta.data) ? null : peta.data;
  const kelas = data?.kelas ?? [];
  const petaCocok = Boolean(data) && (!data.tanggal || data.tanggal === acuan);
  const hariBelajar = petaCocok ? (data.hari ?? []).map((h) => h.tanggal) : [];
  const [periode, setPeriode] = useState('hari');
  const [mulai, setMulai] = useState('');
  const [akhir, setAkhir] = useState('');
  const [kelasId, setKelasId] = useState(null);
  const [format, setFormat] = useState(() => formatBawaan(dukungan));
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const sedang = useRef(false);

  const opsi = opsiKelas(kelas, kelasId, dukungan.kelas);
  const terpilih = opsi.find((o) => o.dipilih) ?? opsi[0];
  const ubah = (setel) => (nilai) => { setGalat(''); setel(nilai); };

  const unduh = async () => {
    if (sedang.current) return;
    const kini = tanggalDiZona(zona);
    if (kini !== acuan) {
      setTanggalTekan(kini);
      if (periode === 'tujuh') {
        setGalat('Hari sekolah sudah berganti. Tunggu data hari ini, lalu unduh lagi.');
        return;
      }
    }
    const rentang = rentangUnduh({ periode, hariIni: kini, hariBelajar, mulai, akhir });
    const salah = galatRentang(rentang);
    setGalat(salah);
    if (salah) return;
    const terpilihKelas = kelas.find((k) => String(k.id) === String(kelasId));
    const id = terpilihKelas?.id ?? null;
    // Kelas yang dipilih sudah hilang dari daftar: jangan diam-diam mengunduh semua kelas.
    if (kelasId !== null && id === null) {
      setGalat('Kelas yang dipilih tidak ada lagi di daftar. Pilih ulang.');
      setKelasId(null);
      return;
    }
    const permintaan = permintaanUnduh({ ...rentang, kelasId: id, namaKelas: terpilihKelas?.nama, format }, dukungan);
    const generasi = ambilGenerasiSesi();
    sedang.current = true;
    setSibuk(true);
    try {
      const jawaban = await axiosInstance.get(JALUR_UNDUH, { params: permintaan.params, responseType: 'blob', sesiMasihSama: () => sesiMasihSama(generasi) });
      const berkas = await hasilUnduh(jawaban.headers, permintaan, jawaban.data);
      // Akun sudah berganti: berkas akun sebelumnya tidak disimpan.
      if (!sesiMasihSama(generasi)) return;
      // Diperlakukan sebagai galat: pesan server dibaca bila jawabannya JSON.
      if (!berkas) throw Object.assign(new Error('Jawaban bukan berkas laporan.'), { response: { data: jawaban.data } });
      const { namaBerkas, jenisBerkas } = berkas;
      const url = URL.createObjectURL(new Blob([jawaban.data], { type: jenisBerkas }));
      const tautan = document.createElement('a');
      tautan.href = url;
      tautan.setAttribute('download', namaBerkas);
      document.body.appendChild(tautan);
      tautan.click();
      tautan.remove();
      URL.revokeObjectURL(url);
      toast({ judul: 'Laporan siap', teks: `${namaBerkas} diunduh.` });
      onTutup();
    } catch (err) {
      const pesan = await pesanGalatUnduh(err);
      if (sesiMasihSama(generasi)) setGalat(pesan);
    } finally {
      sedang.current = false;
      setSibuk(false);
    }
  };

  return (
    <DialogDasbor
      open
      onClose={onTutup}
      sibuk={sibuk}
      judul="Unduh laporan kehadiran"
      keterangan="Pilih periode, kelas, dan format berkas."
      galat={galat ? <Galat>{galat}</Galat> : null}
      batal={<Button variant="text" disabled={sibuk} onClick={onTutup}>Batal</Button>}
      utama={(
        <Button variant="contained" disabled={sibuk} onClick={unduh} startIcon={sibuk ? <CircularProgress size={16} color="inherit" /> : null}>
          {sibuk ? 'Menyiapkan laporan' : 'Unduh laporan'}
        </Button>
      )}
    >
      <Bidang label="Periode" kelompok>
        <DuaKolom>
          {PERIODE.map((p) => {
            const tanpaHari = p.nilai === 'tujuh' && hariBelajar.length === 0;
            return (
              <KartuPilih
                key={p.nilai}
                nama="unduh-periode"
                nilai={p.nilai}
                dipilih={periode === p.nilai}
                nonaktif={tanpaHari}
                keterangan={tanpaHari ? BELUM : undefined}
                onUbah={() => ubah(setPeriode)(p.nilai)}
              >
                {p.label}
              </KartuPilih>
            );
          })}
        </DuaKolom>
        {periode === 'pilih' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', mt: '8px' }}>
            {[['unduh-mulai', 'Tanggal mulai', mulai, setMulai], ['unduh-akhir', 'Tanggal akhir', akhir, setAkhir]].map(([id, label, nilai, setel]) => (
              <Box key={id} sx={pemilihKotak}>
                <Box component="label" htmlFor={id} sx={sembunyi}>{label}</Box>
                <IsianTanggalString id={id} nilai={nilai} onChange={ubah(setel)} slotProps={{ textField: { size: 'small' } }} />
              </Box>
            ))}
          </Box>
        )}
      </Bidang>

      <Bidang label="Kelas" untuk="unduh-kelas">
        <Dropdown
          id="unduh-kelas"
          label="Kelas"
          teks={terpilih.teks}
          opsi={opsi}
          onPilih={(nilai) => ubah(setKelasId)(nilai === 'semua' ? null : nilai.slice(2))}
          cari
          teksCari="Cari kelas"
        />
      </Bidang>

      <Bidang label="Format" kelompok>
        <DuaKolom>
          {[['xlsx', 'Excel (.xlsx)', dukungan.xlsx], ['pdf', 'PDF', true]].map(([nilai, label, didukung]) => (
            <KartuPilih
              key={nilai}
              nama="unduh-format"
              nilai={nilai}
              dipilih={format === nilai}
              nonaktif={!didukung}
              keterangan={didukung ? undefined : BELUM}
              onUbah={() => ubah(setFormat)(nilai)}
            >
              {label}
            </KartuPilih>
          ))}
        </DuaKolom>
      </Bidang>
    </DialogDasbor>
  );
};

DialogUnduh.propTypes = {
  hariIni: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  dukungan: PropTypes.shape({ kelas: PropTypes.bool.isRequired, xlsx: PropTypes.bool.isRequired }),
};

export default DialogUnduh;
