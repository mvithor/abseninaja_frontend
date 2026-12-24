// "Guru pengganti": daftar penggantian dalam rentang tanggal (bawaan hari ini, paling lama 31 hari).
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, ButtonBase } from '@mui/material';
import { IconReplace } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { zonaSah } from '../dasbor/aturan/waktu.js';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { PONSEL, useSekarang } from '../dasbor/umum/layar.js';
import { Bidang, Galat } from '../dasbor/umum/Isian.jsx';
import { pemilihKotak, tombolKecil } from '../dasbor/umum/rancangan.js';
import { opsiPenggantian } from './api.js';
import { bisaDiubah, galatRentang, lewatBatas, urutkanPenggantian } from './aturan.js';
import BagianPerlu from './BagianPerlu.jsx';
import BingkaiDaftar, { IsiDaftar } from './BingkaiDaftar.jsx';
import DaftarResponsif from './DaftarResponsif.jsx';
import DialogBatalPenggantian from './DialogBatalPenggantian.jsx';
import DialogGantiPengganti from './DialogGantiPengganti.jsx';
import DialogTunjukPengganti from './DialogTunjukPengganti.jsx';
import { segarkanPenggantian } from './muatUlangPenggantian.js';
import { KOLOM_PENGGANTIAN } from './kolomPenggantian.jsx';
import { useLayar } from '../../../portals/konteksLayar.js';
import { TEKS_DISEMBUNYIKAN } from '../../../portals/aksesLayar.js';

// Di ponsel dua kolom hanya bila tiap kotak mendapat 200 px; lebih sempit dari itu tanggalnya terpotong, jadi satu kolom.
const PilihanRentang = ({ dari, sampai, onDari, onSampai, galat }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 170px))', gap: '8px', [PONSEL]: { width: '100%', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' } }}>
    {[['ganti-dari', 'Dari', dari, onDari], ['ganti-sampai', 'Sampai', sampai, onSampai]].map(([id, teks, nilai, ubah]) => (
      <Bidang key={id} label={teks} untuk={id}>
        <Box sx={pemilihKotak}>
          <IsianTanggalString id={id} nilai={nilai} onChange={ubah} error={Boolean(galat)} slotProps={{ textField: { size: 'small' } }} />
        </Box>
      </Bidang>
    ))}
  </Box>
);
PilihanRentang.propTypes = {
  dari: PropTypes.string.isRequired, sampai: PropTypes.string.isRequired, onDari: PropTypes.func.isRequired,
  onSampai: PropTypes.func.isRequired, galat: PropTypes.string,
};

const IsiHalaman = ({ tanggalAwal }) => {
  const userId = useSelector((state) => state.user?.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniSekolah(zona);
  // Berdetak tiap menit: tombol Ganti dan Pilih pengganti hilang saat batas server lewat, tanpa memuat ulang.
  const sekarang = useSekarang();
  const lewat = (p) => lewatBatas(p.tanggal, p.jam_selesai, zonaSah(zona), sekarang);
  const [dari, setDari] = useState(tanggalAwal ?? hariIni);
  const [sampai, setSampai] = useState(tanggalAwal ?? hariIni);
  const galat = galatRentang(dari, sampai);
  const kueri = useQuery({ ...opsiPenggantian(axiosInstance, userId, dari, sampai), enabled: !galat });
  const toast = useToast();
  const layar = useLayar('guru-pengganti');
  // Server tidak mengirim teks alasan kepada Waka, termasuk ada tidaknya. BERHALANGAN selalu beralasan, jadi ditulis
  // disembunyikan; IZIN boleh tanpa alasan, jadi tanpa teks tidak ditulis apa pun.
  const tampil = (data) => (layar.disembunyikan('alasan')
    ? data.map((p) => (p.alasan_jenis === 'BERHALANGAN' && !p.alasan ? { ...p, alasan: TEKS_DISEMBUNYIKAN } : p))
    : data);
  // { jenis: 'tunjuk' | 'ganti' | 'batal', sasaran?, awal? }
  const [dialog, setDialog] = useState(null);
  const tutup = () => setDialog(null);
  // Daftar diambil ulang SESUDAH dialog lepas dan rentang pindah: tidak ada GET untuk tampilan yang segera dibuang.
  const queryClient = useQueryClient();
  const [tulisan, setTulisan] = useState(0);
  useEffect(() => {
    if (tulisan) segarkanPenggantian(queryClient, userId);
  }, [tulisan, queryClient, userId]);
  const sesudahTulis = (pemberitahuan) => {
    tutup();
    setTulisan((n) => n + 1);
    toast(pemberitahuan);
  };

  const sesudahDitunjuk = (tanggal, teks) => {
    // Penggantian di luar rentang yang tampil: rentang dipindah ke tanggalnya supaya terlihat.
    if (galat || tanggal < dari || tanggal > sampai) {
      setDari(tanggal);
      setSampai(tanggal);
    }
    sesudahTulis({ judul: 'Pengganti ditunjuk', teks });
  };

  // Baris "Perlu pengganti" membuka dialog tunjuk dengan tanggal, guru, dan jamnya sudah terisi.
  const pilihPengganti = (p) => setDialog({
    jenis: 'tunjuk',
    awal: { tanggal: p.tanggal, guruId: String(p.guru_asal?.pegawai_id ?? ''), guruNama: p.guru_asal?.nama ?? '', sesi: p.jadwal_ids ?? [] },
  });

  const sebutan = (p) => `${p.guru_asal?.nama || '-'} di ${p.kelas || '-'}`;
  const tombolGanti = (p) => (
    <ButtonBase aria-haspopup="dialog" aria-label={`Ganti pengganti untuk ${sebutan(p)}`} onClick={() => setDialog({ jenis: 'ganti', sasaran: p })} sx={tombolKecil(false)}>
      Ganti
    </ButtonBase>
  );
  const aksiGanti = (p) => (bisaDiubah(p, hariIni) && !lewat(p) ? tombolGanti(p) : null);
  const aksi = (p) => {
    if (!bisaDiubah(p, hariIni)) return null;
    return (
      <Box sx={{ display: 'inline-flex', gap: '8px', justifyContent: 'flex-end', borderRadius: 0 }}>
        {aksiGanti(p)}
        <ButtonBase aria-haspopup="dialog" aria-label={`Batalkan penggantian ${sebutan(p)}`} onClick={() => setDialog({ jenis: 'batal', sasaran: p })} sx={tombolKecil(true)}>
          Batalkan
        </ButtonBase>
      </Box>
    );
  };

  return (
    <BingkaiDaftar
      judul="Guru pengganti"
      keterangan="Penggantian jam pelajaran yang dipilih guru piket, admin sekolah, atau Waka Kurikulum."
      tombol="Tunjuk pengganti"
      onTombol={() => setDialog({ jenis: 'tunjuk' })}
      sebelum={<BagianPerlu onPilih={pilihPengganti} aksiGanti={aksiGanti} lewat={lewat} />}
      judulKartu="Daftar penggantian"
      idJudul="piket-judul-penggantian"
      aksiKartu={<PilihanRentang dari={dari} sampai={sampai} onDari={setDari} onSampai={setSampai} galat={galat} />}
    >
      {galat ? <Galat>{galat}</Galat> : (
        <IsiDaftar
          kueri={kueri}
          kosong={{ ikon: IconReplace, judul: 'Tidak ada penggantian', keterangan: 'Belum ada penggantian pada rentang tanggal ini.' }}
        >
          {(data) => (
            <DaftarResponsif
              key={`${dari}:${sampai}`}
              label="Daftar penggantian"
              satuan="penggantian"
              kolom={KOLOM_PENGGANTIAN}
              baris={urutkanPenggantian(tampil(data))}
              kunci={(p) => p.kelompok_id}
              ambang={900}
              aksi={aksi}
            />
          )}
        </IsiDaftar>
      )}

      {dialog?.jenis === 'tunjuk' && <DialogTunjukPengganti awal={dialog.awal} onTutup={tutup} onBerhasil={sesudahDitunjuk} />}
      {dialog?.jenis === 'ganti' && (
        <DialogGantiPengganti
          sasaran={dialog.sasaran}
          onTutup={tutup}
          onBerhasil={(nama) => sesudahTulis({ judul: 'Pengganti diganti', teks: nama })}
        />
      )}
      {dialog?.jenis === 'batal' && (
        <DialogBatalPenggantian
          sasaran={dialog.sasaran}
          onTutup={tutup}
          onBerhasil={() => sesudahTulis({ judul: 'Penggantian dibatalkan' })}
        />
      )}
    </BingkaiDaftar>
  );
};

// Akun atau sekolah berganti: halaman dipasang ulang, sehingga dialog, rentang, dan pemberitahuan lama ikut hilang.
// `tanggalAwal` (tautan notifikasi): rentang awal satu tanggal itu; tanpanya hari ini.
const HalamanPenggantian = ({ tanggalAwal }) => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  return (
    <PenyediaToast key={`${userId}:${sekolahId}`}>
      <IsiHalaman tanggalAwal={tanggalAwal} />
    </PenyediaToast>
  );
};

IsiHalaman.propTypes = { tanggalAwal: PropTypes.string };
HalamanPenggantian.propTypes = { tanggalAwal: PropTypes.string };

export default HalamanPenggantian;
