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
import Ikon from '../../../components/ui/Ikon.jsx';
import { VARIABEL } from '../../../theme/admin/variabel.js';
import { ambilKalender, kunciKalenderAdmin } from '../../agenda-akademik/apiAgendaAkademik.js';
import { rentangBulan } from '../../agenda-akademik/aturanAgenda.js';
import { tanggalLibur } from '../sesi/tanggal/aturanKalender.js';
import { Bidang, Galat } from '../dasbor/umum/Isian.jsx';
import { isianKotak, pemilihKotak } from '../dasbor/umum/rancangan.js';
import { kunciPiket, opsiGuru, opsiGuruAsal, pesanMuat, tambahPiket } from './api.js';
import { HARI, MAKS_CATATAN, badanPiket, validasiPiket, guruBerId, sudahDiJadwal } from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import useKirim from './useKirim.js';
import { useLayar } from '../../../portals/konteksLayar.js';

// Daftar guru lengkap (admin) membawa `User.name` dan NIP; dropdown (Waka) hanya `nama`.
const namaGuru = (g) => g.User?.name || g.nama || '-';

const KOSONG = { pegawaiId: '', jenis: 'mingguan', hari: '', tanggal: '', catatan: '' };

/** Tanggal libur menurut kalender akademik; satu permintaan per bulan yang dipilih. */
const useLibur = (tanggal) => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const bulan = tanggal.slice(0, 7);
  const kueri = useQuery({
    queryKey: kunciKalenderAdmin(userId, 'sesi-mengajar', sekolahId, bulan),
    queryFn: () => ambilKalender(axiosInstance, rentangBulan(bulan)),
    enabled: Boolean(bulan),
    staleTime: 5 * 60_000,
  });
  return Boolean(tanggal) && tanggalLibur(kueri.data?.hari).has(tanggal);
};

const DialogTambahPiket = ({ awal, daftar, sekolah, onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const queryClient = useQueryClient();
  const [isian, setIsian] = useState({ ...KOSONG, ...awal });
  const [cari, setCari] = useState('');
  const [sudahCoba, setSudahCoba] = useState(false);
  const layar = useLayar('guru-piket');
  // Daftar guru lengkap hanya untuk admin sekolah.
  const guru = useQuery((layar.waka ? opsiGuruAsal : opsiGuru)(axiosInstance, userId));
  const daftarGuru = guruBerId(guru.data);
  const terpilih = daftarGuru.find((g) => String(g.id) === isian.pegawaiId);
  const libur = useLibur(isian.jenis === 'tanggal' ? isian.tanggal : '');
  const adaDiJadwal = (id) => sudahDiJadwal(daftar, isian, id);
  const halangan = (libur && 'Tanggal itu libur, tidak ada piket.')
    || (isian.pegawaiId && adaDiJadwal(isian.pegawaiId) && 'Guru ini sudah ada di jadwal piket tersebut.') || '';
  const kata = cari.trim().toLowerCase();
  const cocok = daftarGuru.filter((g) => !kata || namaGuru(g).toLowerCase().includes(kata));
  const hariPilihan = sekolah ?? Object.keys(HARI).map(Number);
  const jadwalGuru = (id) => {
    const hari = daftar.filter((p) => !p.tanggal && String(p.pegawai_id) === String(id)).map((p) => p.hari_iso).sort((a, b) => a - b);
    return hari.length ? `Piket ${hari.map((h) => HARI[h]).join(', ')}` : 'Belum punya jadwal piket';
  };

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
    <DialogKirim
      judul="Tambah jadwal piket"
      keterangan="Setiap minggu atau pada satu tanggal"
      tombol="Simpan"
      kirim={kirim}
      tunggu={Boolean(halangan)}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <Box className="ui gp-dlg" style={VARIABEL} inert={kirim.mengirim}>
        <fieldset>
          <legend>Berlaku</legend>
          <div className="gp-pil">
            {[['mingguan', 'Setiap minggu'], ['tanggal', 'Satu tanggal']].map(([nilai, teks]) => (
              <label key={nilai} className={isian.jenis === nilai ? 'on' : ''}>
                <input type="radio" name="piket-jenis" value={nilai} checked={isian.jenis === nilai} onChange={() => ubah({ jenis: nilai })} />{teks}
              </label>
            ))}
          </div>
        </fieldset>

        {isian.jenis === 'mingguan' ? (
          <fieldset id="piket-hari">
            <legend>Hari</legend>
            <div className="gp-pil gp-hr" style={{ '--n': hariPilihan.length }}>
              {hariPilihan.map((h) => (
                <button
                  key={h}
                  type="button"
                  id={`piket-hari-o-${h}`}
                  aria-pressed={isian.hari === String(h)}
                  aria-label={HARI[h]}
                  onClick={() => ubah({ hari: String(h) })}
                >
                  <span className="pj" aria-hidden="true">{HARI[h]}</span>
                  <span className="pd" aria-hidden="true">{HARI[h].slice(0, 3)}</span>
                </button>
              ))}
            </div>
            <Galat>{galat.hari}</Galat>
          </fieldset>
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

        <fieldset id="piket-guru">
          <legend>Guru</legend>
          <label className="wcari">
            <Ikon nama="cari" s={18} />
            <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama guru" aria-label="Cari nama guru" />
          </label>
          <div className="gp-gl" role="radiogroup" aria-label="Guru">
            {cocok.map((g) => {
              const id = String(g.id);
              const ada = adaDiJadwal(id);
              const dipilih = isian.pegawaiId === id && !ada;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  id={`piket-guru-o-${id}`}
                  aria-checked={dipilih}
                  disabled={ada}
                  onClick={() => ubah({ pegawaiId: id })}
                >
                  <i aria-hidden="true" />
                  <span><b>{namaGuru(g)}</b><small>{[g.nip && `NIP ${g.nip}`, jadwalGuru(id)].filter(Boolean).join(' · ')}</small></span>
                  {ada && <em>Sudah di jadwal ini</em>}
                </button>
              );
            })}
            {guru.isPending && <p>Memuat daftar guru</p>}
            {Boolean(guru.data) && cocok.length === 0 && <p>Tidak ada guru dengan nama itu.</p>}
          </div>
          <Galat>{galat.pegawai}</Galat>
          {guru.isError && (
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Galat>{pesanMuat(guru.error)}</Galat>
              <Button size="small" variant="text" onClick={() => guru.refetch()}>Coba lagi</Button>
            </Box>
          )}
        </fieldset>

        <Bidang label="Catatan (opsional)" untuk="piket-catatan" penghitung={`${isian.catatan.length}/${MAKS_CATATAN}`}>
          <Box
            component="input"
            id="piket-catatan"
            autoComplete="off"
            placeholder="Contoh: Gerbang depan"
            maxLength={MAKS_CATATAN}
            value={isian.catatan}
            onChange={(e) => ubah({ catatan: e.target.value })}
            aria-invalid={Boolean(galat.catatan)}
            sx={isianKotak}
          />
          <Galat>{galat.catatan}</Galat>
        </Bidang>
        <Galat>{halangan}</Galat>
      </Box>
    </DialogKirim>
  );
};

DialogTambahPiket.propTypes = {
  awal: PropTypes.shape({ jenis: PropTypes.string, hari: PropTypes.string, tanggal: PropTypes.string }).isRequired,
  daftar: PropTypes.array.isRequired,
  sekolah: PropTypes.arrayOf(PropTypes.number),
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogTambahPiket;
