// Tunjuk guru pengganti: tanggal (hari ini sampai 14 hari ke depan), guru yang digantikan, jam pelajarannya, pengganti,
// dan alasan. Jam dipilih dari jadwal satu guru, jadi selalu satu guru asal. Layar ini tidak tahu apakah guru asal
// berizin: jenis alasan dipilih pengguna, dan server yang menolak bila tidak cocok.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { Bidang, DuaKolom, Galat, KartuPilih } from '../dasbor/umum/Isian.jsx';
import { isianKotak, pemilihKotak } from '../dasbor/umum/rancangan.js';
import { kunciJadwalGuru, opsiGuruAsal, opsiJadwalGuru, opsiPenggantian, pesanMuat, tunjukPengganti } from './api.js';
import {
  HARI, LABEL_ALASAN, MAKS_ALASAN, MAKS_SESI, adalahYMD, badanTunjuk, batasTunjuk, denganTitik, hariIso, penggantiPerSesi,
  guruBerId, sesiPadaTanggal, validasiTunjuk, waktuJadwal,
} from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import PilihKandidat from './PilihKandidat.jsx';
import muatUlangPenggantian from './muatUlangPenggantian.js';
import useKandidat from './useKandidat.js';
import useKirim from './useKirim.js';

const namaGuru = (g) => g?.name || g?.nama || g?.nama_guru || '-';

const Catatan = ({ children }) => (
  <Typography variant="body2" color="textSecondary" component="p">{children}</Typography>
);
Catatan.propTypes = { children: PropTypes.node.isRequired };

const GalatMuatan = ({ kueri }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
    <Galat>{pesanMuat(kueri.error)}</Galat>
    <Button size="small" variant="text" onClick={() => kueri.refetch()}>Coba lagi</Button>
  </Box>
);
GalatMuatan.propTypes = { kueri: PropTypes.object.isRequired };

const DialogTunjukPengganti = ({ onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const queryClient = useQueryClient();
  const [isian, setIsian] = useState(() => ({ tanggal: hariIni, guruId: '', sesi: [], jenis: '', alasan: '' }));
  const [sudahCoba, setSudahCoba] = useState(false);
  const { min, max } = batasTunjuk(hariIni);
  const tanggalSah = adalahYMD(isian.tanggal) && isian.tanggal >= min && isian.tanggal <= max;

  const guru = useQuery(opsiGuruAsal(axiosInstance, userId));
  const jadwal = useQuery({ ...opsiJadwalGuru(axiosInstance, userId, isian.guruId), enabled: Boolean(isian.guruId) });
  // Penanda jam yang sudah punya pengganti. Bila gagal dimuat, server tetap menolak pengganti kedua.
  const harian = useQuery({ ...opsiPenggantian(axiosInstance, userId, isian.tanggal, isian.tanggal), enabled: tanggalSah });

  const daftarGuru = guruBerId(guru.data);
  const guruTerpilih = daftarGuru.find((g) => String(g.id) === isian.guruId);
  const jamHariItu = tanggalSah ? sesiPadaTanggal(jadwal.data, isian.tanggal) : [];
  const terganti = penggantiPerSesi(harian.data, isian.tanggal);
  const sesi = isian.sesi.filter((id) => !terganti.has(id) && jamHariItu.some((j) => j.id === id));
  const kandidat = useKandidat({ tanggal: isian.tanggal, jadwalIds: sesi });
  const lengkap = { ...isian, sesi, penggantiId: kandidat.idSah };

  const kirim = useKirim({
    kirim: (badan) => tunjukPengganti(axiosInstance, badan),
    muatUlang: (berhasil) => {
      muatUlangPenggantian(queryClient, userId, berhasil);
      if (!berhasil) queryClient.invalidateQueries({ queryKey: kunciJadwalGuru(userId, isian.guruId) });
    },
    berhasil: (hasil, badan) => {
      const pengganti = hasil?.pengganti?.nama || kandidat.terpilih?.nama || '-';
      const asal = hasil?.guru_asal?.nama || namaGuru(guruTerpilih);
      const dilewati = hasil?.dilewati_terisi?.length ?? 0;
      const teks = denganTitik(`${pengganti} menggantikan ${asal}`);
      onBerhasil(badan.tanggal, dilewati ? `${teks} ${dilewati} jam pelajaran dilewati karena sudah diisi.` : teks);
    },
  });

  const ubah = (bagian) => {
    if (kirim.mengirim) return;
    kirim.hapusGalat();
    setIsian((lama) => ({ ...lama, ...bagian }));
  };
  const galat = sudahCoba ? validasiTunjuk(lengkap, hariIni) : {};
  const simpan = () => {
    setSudahCoba(true);
    if (Object.keys(validasiTunjuk(lengkap, hariIni)).length === 0) kirim.kirim(badanTunjuk(lengkap));
  };
  const centang = (id, dipilih) => ubah({ sesi: dipilih ? [...sesi, id] : sesi.filter((s) => s !== id) });
  const wajibAlasan = isian.jenis === 'BERHALANGAN';

  let daftarJam;
  if (!isian.guruId) daftarJam = <Catatan>Pilih guru yang digantikan untuk melihat jam pelajarannya.</Catatan>;
  else if (!tanggalSah) daftarJam = <Catatan>Pilih tanggal untuk melihat jam pelajaran.</Catatan>;
  else if (jadwal.isError && !jadwal.data) daftarJam = <GalatMuatan kueri={jadwal} />;
  else if (!jadwal.data) daftarJam = <Catatan>Memuat jam pelajaran</Catatan>;
  else if (jamHariItu.length === 0) {
    daftarJam = <Catatan>{`Tidak ada jam pelajaran KBM guru ini pada hari ${HARI[hariIso(isian.tanggal)]}.`}</Catatan>;
  } else {
    daftarJam = jamHariItu.map((j) => {
      const sudah = terganti.get(j.id);
      const dipilih = sesi.includes(j.id);
      return (
        <KartuPilih
          key={j.id}
          jenis="checkbox"
          nilai={j.id}
          dipilih={dipilih}
          nonaktif={Boolean(sudah) || (!dipilih && sesi.length >= MAKS_SESI)}
          onUbah={(e) => centang(j.id, e.target.checked)}
        >
          <Box component="span" sx={{ display: 'block', py: 1, borderRadius: 0, overflowWrap: 'anywhere' }}>
            {`${j.kelas || '-'} · ${j.mata_pelajaran || '-'}`}
            <Box component="small" sx={{ display: 'block', fontSize: '14px' }}>{waktuJadwal(j.waktu)}</Box>
            {sudah && <Box component="small" sx={{ display: 'block', fontSize: '14px' }}>{`Sudah ada pengganti: ${sudah}`}</Box>}
          </Box>
        </KartuPilih>
      );
    });
  }

  return (
    <DialogKirim
      judul="Tunjuk pengganti"
      tombol="Tunjuk pengganti"
      kirim={kirim}
      tunggu={kandidat.memeriksa}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <Box inert={kirim.mengirim}>
        <Bidang label="Tanggal" untuk="piket-tanggal-ganti">
          <Box sx={pemilihKotak}>
            <IsianTanggalString
              id="piket-tanggal-ganti"
              nilai={isian.tanggal}
              onChange={(tanggal) => ubah({ tanggal, sesi: [] })}
              minDate={ymdKeTanggal(min)}
              maxDate={ymdKeTanggal(max)}
              error={Boolean(galat.tanggal)}
              slotProps={{ textField: { size: 'small' } }}
            />
          </Box>
          <Galat>{galat.tanggal}</Galat>
        </Bidang>

        <Bidang label="Guru yang digantikan" untuk="piket-guru-asal">
          <Dropdown
            id="piket-guru-asal"
            label="Guru yang digantikan"
            teks={guruTerpilih ? namaGuru(guruTerpilih) : (guru.isPending ? 'Memuat daftar guru' : 'Pilih guru')}
            opsi={daftarGuru.map((g) => ({ nilai: String(g.id), teks: namaGuru(g), dipilih: String(g.id) === isian.guruId }))}
            onPilih={(guruId) => ubah({ guruId, sesi: [] })}
            abaikanPilihUlang
            cari
            teksCari="Cari nama guru"
            galat={Boolean(galat.guru)}
            nonaktif={!guru.data}
          />
          <Galat>{galat.guru}</Galat>
          {guru.isError && <GalatMuatan kueri={guru} />}
        </Bidang>

        <Bidang label={sesi.length ? `Jam pelajaran (${sesi.length}/${MAKS_SESI})` : 'Jam pelajaran'} kelompok>
          {daftarJam}
          <Galat>{galat.sesi}</Galat>
        </Bidang>

        <PilihKandidat
          kandidat={kandidat}
          onPilih={(id) => { if (!kirim.mengirim) { kirim.hapusGalat(); kandidat.pilih(id); } }}
          galat={galat.pengganti}
        />

        <Bidang label="Jenis alasan" kelompok>
          <DuaKolom>
            {Object.entries(LABEL_ALASAN).map(([nilai, teks]) => (
              <KartuPilih key={nilai} nama="piket-jenis-alasan" nilai={nilai} dipilih={isian.jenis === nilai} onUbah={() => ubah({ jenis: nilai })}>
                {teks}
              </KartuPilih>
            ))}
          </DuaKolom>
          <Catatan>Pilih Izin bila guru yang digantikan punya izin pada tanggal itu, Berhalangan bila tidak.</Catatan>
          <Galat>{galat.jenis}</Galat>
        </Bidang>

        <Bidang label={wajibAlasan ? 'Alasan (wajib)' : 'Alasan (opsional)'} untuk="piket-alasan" penghitung={`${isian.alasan.length}/${MAKS_ALASAN}`}>
          <Box
            component="textarea"
            id="piket-alasan"
            maxLength={MAKS_ALASAN}
            value={isian.alasan}
            onChange={(e) => ubah({ alasan: e.target.value })}
            aria-required={wajibAlasan}
            aria-invalid={Boolean(galat.alasan)}
            sx={(t) => ({ ...isianKotak(t), display: 'inline-block', p: '10px 14px', minHeight: 80, resize: 'vertical' })}
          />
          <Galat>{galat.alasan}</Galat>
        </Bidang>
      </Box>
    </DialogKirim>
  );
};

DialogTunjukPengganti.propTypes = { onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired };

export default DialogTunjukPengganti;
