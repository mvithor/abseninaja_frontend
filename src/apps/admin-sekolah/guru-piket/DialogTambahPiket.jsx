// Tambah jadwal guru piket: mingguan menurut hari ATAU satu tanggal. Server menentukan siapa yang boleh dijadwalkan
// (akun aktif, kategori Guru); penolakannya tampil di dialog.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { Bidang, DuaKolom, Galat, KartuPilih } from '../dasbor/umum/Isian.jsx';
import { isianKotak, pemilihKotak } from '../dasbor/umum/rancangan.js';
import { kunciPiket, opsiGuru, opsiGuruAsal, pesanMuat, tambahPiket } from './api.js';
import { HARI, MAKS_CATATAN, badanPiket, validasiPiket, guruBerId } from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import useKirim from './useKirim.js';
import { useLayar } from '../../../portals/konteksLayar.js';

// Daftar guru lengkap (admin) membawa `User.name` dan NIP; dropdown (Waka) hanya `nama`.
const namaGuru = (g) => g.User?.name || g.nama || '-';

const DialogTambahPiket = ({ onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const queryClient = useQueryClient();
  const [isian, setIsian] = useState({ pegawaiId: '', jenis: 'mingguan', hari: '', tanggal: '', catatan: '' });
  const [sudahCoba, setSudahCoba] = useState(false);
  const layar = useLayar('guru-piket');
  // Daftar guru lengkap hanya untuk admin sekolah.
  const guru = useQuery((layar.waka ? opsiGuruAsal : opsiGuru)(axiosInstance, userId));
  const daftarGuru = guruBerId(guru.data);
  const terpilih = daftarGuru.find((g) => String(g.id) === isian.pegawaiId);

  const kirim = useKirim({
    kirim: (badan) => tambahPiket(axiosInstance, badan),
    muatUlang: () => queryClient.invalidateQueries({ queryKey: kunciPiket(userId) }),
    berhasil: () => onBerhasil(terpilih ? namaGuru(terpilih) : ''),
  });

  const ubah = (bagian) => {
    if (kirim.mengirim) return;
    kirim.hapusGalat();
    setIsian((lama) => ({ ...lama, ...bagian }));
  };
  const galat = sudahCoba ? validasiPiket(isian, hariIni) : {};
  const simpan = () => {
    setSudahCoba(true);
    if (Object.keys(validasiPiket(isian, hariIni)).length === 0) kirim.kirim(badanPiket(isian));
  };

  return (
    <DialogKirim judul="Tambah jadwal piket" tombol="Simpan" kirim={kirim} onKirim={simpan} onTutup={onTutup}>
      <Box inert={kirim.mengirim}>
        <Bidang label="Guru" untuk="piket-guru">
          <Dropdown
            id="piket-guru"
            label="Guru"
            teks={terpilih ? namaGuru(terpilih) : (guru.isPending ? 'Memuat daftar guru' : 'Pilih guru')}
            opsi={daftarGuru.map((g) => ({
              nilai: String(g.id), teks: namaGuru(g), sub: g.nip ? `NIP ${g.nip}` : undefined, dipilih: String(g.id) === isian.pegawaiId,
            }))}
            onPilih={(pegawaiId) => ubah({ pegawaiId })}
            cari
            teksCari="Cari nama guru"
            galat={Boolean(galat.pegawai)}
            nonaktif={!guru.data}
          />
          <Galat>{galat.pegawai}</Galat>
          {guru.isError && (
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Galat>{pesanMuat(guru.error)}</Galat>
              <Button size="small" variant="text" onClick={() => guru.refetch()}>Coba lagi</Button>
            </Box>
          )}
        </Bidang>

        <Bidang label="Berlaku" kelompok>
          <DuaKolom>
            {[['mingguan', 'Setiap minggu'], ['tanggal', 'Satu tanggal']].map(([nilai, teks]) => (
              <KartuPilih key={nilai} nama="piket-jenis" nilai={nilai} dipilih={isian.jenis === nilai} onUbah={() => ubah({ jenis: nilai })}>
                {teks}
              </KartuPilih>
            ))}
          </DuaKolom>
        </Bidang>

        {isian.jenis === 'mingguan' ? (
          <Bidang label="Hari" untuk="piket-hari">
            <Dropdown
              id="piket-hari"
              label="Hari"
              teks={HARI[isian.hari] ?? 'Pilih hari'}
              opsi={Object.entries(HARI).map(([nilai, teks]) => ({ nilai, teks, dipilih: nilai === isian.hari }))}
              onPilih={(hari) => ubah({ hari })}
              galat={Boolean(galat.hari)}
            />
            <Galat>{galat.hari}</Galat>
          </Bidang>
        ) : (
          <Bidang label="Tanggal" untuk="piket-tanggal">
            <Box sx={pemilihKotak}>
              <IsianTanggalString
                id="piket-tanggal"
                nilai={isian.tanggal}
                onChange={(tanggal) => ubah({ tanggal })}
                minDate={ymdKeTanggal(hariIni)}
                error={Boolean(galat.tanggal)}
                slotProps={{ textField: { size: 'small' } }}
              />
            </Box>
            <Galat>{galat.tanggal}</Galat>
          </Bidang>
        )}

        <Bidang label="Catatan (opsional)" untuk="piket-catatan" penghitung={`${isian.catatan.length}/${MAKS_CATATAN}`}>
          <Box
            component="input"
            id="piket-catatan"
            autoComplete="off"
            maxLength={MAKS_CATATAN}
            value={isian.catatan}
            onChange={(e) => ubah({ catatan: e.target.value })}
            aria-invalid={Boolean(galat.catatan)}
            sx={isianKotak}
          />
          <Galat>{galat.catatan}</Galat>
        </Bidang>
      </Box>
    </DialogKirim>
  );
};

DialogTambahPiket.propTypes = { onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired };

export default DialogTambahPiket;
