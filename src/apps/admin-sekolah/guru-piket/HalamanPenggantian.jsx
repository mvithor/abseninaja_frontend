// "Guru pengganti": daftar penggantian dalam rentang tanggal (bawaan hari ini, paling lama 31 hari).
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box } from '@mui/material';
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
import { pemilihKotak } from '../dasbor/umum/rancangan.js';
import Bingkai from '../../../components/ui/Bingkai.jsx';
import KepalaHalaman from '../../../components/ui/KepalaHalaman.jsx';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import { Segmen } from '../../../components/ui/Alat.jsx';
import { TombolTambah } from '../data-sekolah/bagian.jsx';
import '../data-sekolah/dataSekolah.css';
import './guruPiket.css';
import { opsiPenggantian } from './api.js';
import {
  MAKS_HARI_TUNJUK, bisaDiubah, galatRentang, kelasPenggantian, lewatBatas, statusKelas, tambahHari, urutkanDaftar, urutkanPenggantian,
} from './aturan.js';
import BagianPerlu from './BagianPerlu.jsx';
import IsiDaftar from './IsiDaftar.jsx';
import DialogBatalPenggantian from './DialogBatalPenggantian.jsx';
import DialogGantiPengganti from './DialogGantiPengganti.jsx';
import DialogPilihPengganti from './DialogPilihPengganti.jsx';
import DialogTunjukPengganti from './DialogTunjukPengganti.jsx';
import { segarkanPenggantian } from './muatUlangPenggantian.js';
import DialogRincianPenggantian from './DialogRincianPenggantian.jsx';
import TabelPenggantian from './TabelPenggantian.jsx';
import { useLayar } from '../../../portals/konteksLayar.js';
import { TEKS_DISEMBUNYIKAN } from '../../../portals/aksesLayar.js';

const PilihanRentang = ({ dari, sampai, onDari, onSampai, galat }) => (
  <div className="gg-rentang">
    {[['ganti-dari', 'Dari', dari, onDari], ['ganti-sampai', 'Sampai', sampai, onSampai]].map(([id, teks, nilai, ubah]) => (
      <Bidang key={id} label={teks} untuk={id}>
        <Box sx={pemilihKotak}>
          <IsianTanggalString id={id} nilai={nilai} onChange={ubah} error={Boolean(galat)} slotProps={{ textField: { size: 'small' } }} />
        </Box>
      </Bidang>
    ))}
  </div>
);
PilihanRentang.propTypes = {
  dari: PropTypes.string.isRequired, sampai: PropTypes.string.isRequired, onDari: PropTypes.func.isRequired,
  onSampai: PropTypes.func.isRequired, galat: PropTypes.string,
};

const INFO_DAFTAR = 'Siapa menggantikan siapa, dan apakah kelasnya sudah diisi. Belum mulai: jamnya belum tiba. Berlangsung: jamnya sedang berjalan. Sudah diisi: guru pengganti sudah mengisi kehadiran murid. Belum diisi: jam sudah lewat, kehadiran belum diisi. Tidak diisi: harinya sudah lewat tanpa diisi. Dibatalkan: penggantian dicabut. Ganti dan Batalkan ada selama kelas belum diisi, sampai pukul 19.00. Ketuk baris untuk rincian.';

const IsiHalaman = ({ tanggalAwal }) => {
  const userId = useSelector((state) => state.user?.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniSekolah(zona);
  // Berdetak tiap menit: tombol Ganti dan Pilih pengganti hilang saat batas server lewat, tanpa memuat ulang.
  const sekarang = useSekarang();
  const lewat = (p) => lewatBatas(p.tanggal, p.jam_selesai, zonaSah(zona), sekarang);
  // "Hari ini" (bawaan) atau "Tanggal lain" dengan rentang sendiri: awalnya sepekan lalu sampai tanggal terjauh yang bisa
  // ditunjuk, supaya penggantian mendatang (termasuk dari "Perlu pengganti") ikut tampil.
  // `tanggalAwal` selain hari ini (tautan notifikasi) membuka "Tanggal lain" pada satu tanggal itu.
  const awalLain = Boolean(tanggalAwal) && tanggalAwal !== hariIni;
  const [tampilan, setTampilan] = useState(awalLain ? 'lain' : 'ini');
  const [dari, setDari] = useState(() => (awalLain ? tanggalAwal : tambahHari(hariIni, -7)));
  const [sampai, setSampai] = useState(() => (awalLain ? tanggalAwal : tambahHari(hariIni, MAKS_HARI_TUNJUK)));
  const lain = tampilan === 'lain';
  const rentang = lain ? [dari, sampai] : [hariIni, hariIni];
  const galat = galatRentang(...rentang);
  const kueri = useQuery({ ...opsiPenggantian(axiosInstance, userId, ...rentang), enabled: !galat });
  const [rinci, setRinci] = useState(null);
  const toast = useToast();
  const layar = useLayar('guru-pengganti');
  // Server tidak mengirim teks alasan kepada Waka, termasuk ada tidaknya. BERHALANGAN selalu beralasan, jadi ditulis
  // disembunyikan; IZIN boleh tanpa alasan, jadi tanpa teks tidak ditulis apa pun.
  const tampil = (data) => (layar.disembunyikan('alasan')
    ? data.map((p) => (p.alasan_jenis === 'BERHALANGAN' && !p.alasan ? { ...p, alasan: TEKS_DISEMBUNYIKAN } : p))
    : data);
  // { jenis: 'tunjuk' | 'pilih' | 'ganti' | 'batal', sasaran?, awal? }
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
    // Penggantian di luar yang tampil: tampilan dipindah ke tanggalnya supaya terlihat.
    if (galat || tanggal < rentang[0] || tanggal > rentang[1]) {
      if (tanggal === hariIni) setTampilan('ini');
      else {
        setTampilan('lain');
        if (galatRentang(dari, sampai) || tanggal < dari || tanggal > sampai) {
          setDari(tanggal);
          setSampai(tanggal);
        }
      }
    }
    sesudahTulis({ judul: 'Pengganti ditunjuk', teks });
  };

  // Baris "Perlu pengganti" membuka "Pilih pengganti": tanggal, guru, dan jamnya sudah tetap. `blok` = baris yang dipilih.
  const pilihPengganti = (p, blok) => setDialog({
    jenis: 'pilih',
    awal: { tanggal: p.tanggal, guruNama: p.guru_asal?.nama ?? '', sesi: p.jadwal_ids ?? [], blok },
  });

  const sebutan = (p) => `${p.guru_asal?.nama || '-'} di ${kelasPenggantian(p)}`;
  const bolehUbah = (p) => bisaDiubah(p, hariIni) && !lewat(p);
  const tombolGanti = (p) => (
    <button type="button" className="dabt polos gg-mini" aria-haspopup="dialog" aria-label={`Ganti pengganti untuk ${sebutan(p)}`} onClick={() => setDialog({ jenis: 'ganti', sasaran: p })}>
      Ganti
    </button>
  );
  const aksiGanti = (p) => (bolehUbah(p) ? tombolGanti(p) : null);
  // Batalkan tidak dibatasi jam oleh server; hanya Ganti yang hilang sesudah batas.
  const aksi = (p) => (bisaDiubah(p, hariIni) ? (
    <>
      {aksiGanti(p)}
      <button type="button" className="dabt polos gg-mini" aria-haspopup="dialog" aria-label={`Batalkan penggantian ${sebutan(p)}`} onClick={() => setDialog({ jenis: 'batal', sasaran: p })}>
        Batalkan
      </button>
    </>
  ) : null);
  const status = (p) => statusKelas(p, zonaSah(zona), sekarang);
  const dariRinci = (jenis) => () => {
    const sasaran = rinci;
    setRinci(null);
    setDialog({ jenis, sasaran });
  };

  let daftar;
  if (galat) daftar = <Galat>{galat}</Galat>;
  else {
    daftar = (
      <IsiDaftar
        kueri={kueri}
        kosong={{
          ikon: IconReplace,
          judul: 'Tidak ada penggantian',
          keterangan: lain ? 'Belum ada penggantian pada rentang tanggal ini.' : 'Belum ada guru pengganti hari ini.',
        }}
      >
        {(data) => (
          <TabelPenggantian
            key={rentang.join(':')}
            baris={lain ? urutkanDaftar(tampil(data)) : urutkanPenggantian(tampil(data))}
            perTanggal={lain}
            hariIni={hariIni}
            status={status}
            aksi={aksi}
            onRinci={setRinci}
          />
        )}
      </IsiDaftar>
    );
  }

  return (
    <Bingkai kelas="ds gg">
      <div className="ds-badan">
        <KepalaHalaman judul="Guru Pengganti" sub={['Penggantian jam pelajaran yang dipilih guru piket, admin sekolah, atau Waka Kurikulum.']}>
          <TombolTambah label="Tunjuk pengganti" onClick={() => setDialog({ jenis: 'tunjuk' })} />
        </KepalaHalaman>
        <BagianPerlu onPilih={pilihPengganti} aksiGanti={aksiGanti} lewat={lewat} />
        <section className="kt gg-kartu">
          <div className="gg-jd">
            <div className="ds-lbl">
              <h2>Daftar penggantian</h2>
              <KeteranganSumber judul="Daftar penggantian" teks={INFO_DAFTAR} sumber="Penggantian dan kehadiran murid" />
            </div>
            <Segmen
              label="Tanggal yang ditampilkan"
              nilai={tampilan}
              onPilih={setTampilan}
              opsi={[{ nilai: 'ini', label: 'Hari ini' }, { nilai: 'lain', label: 'Tanggal lain' }]}
            />
          </div>
          {lain && <PilihanRentang dari={dari} sampai={sampai} onDari={setDari} onSampai={setSampai} galat={galat} />}
          {daftar}
        </section>
      </div>

      {rinci && (
        <DialogRincianPenggantian
          baris={rinci}
          status={status(rinci)}
          onTutup={() => setRinci(null)}
          onGanti={bolehUbah(rinci) ? dariRinci('ganti') : undefined}
          onBatal={bisaDiubah(rinci, hariIni) ? dariRinci('batal') : undefined}
        />
      )}
      {dialog?.jenis === 'tunjuk' && <DialogTunjukPengganti onTutup={tutup} onBerhasil={sesudahDitunjuk} />}
      {dialog?.jenis === 'pilih' && <DialogPilihPengganti awal={dialog.awal} onTutup={tutup} onBerhasil={sesudahDitunjuk} />}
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
    </Bingkai>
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
