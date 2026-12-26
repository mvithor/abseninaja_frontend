// Tunjuk guru pengganti, dua kolom: kiri tanggal (hari ini sampai 14 hari ke depan), guru yang tidak hadir, dan jam
// pelajarannya; kanan pengganti dan alasan. Jam yang berlaku pada tanggal itu diambil dari sesi server (jadwal hari lain
// atau khusus ikut), disaring ke satu guru, jadi selalu satu guru asal. Jenis alasan ditentukan server dari izin guru
// asal; jawaban kandidat memberi tahu apakah alasan wajib.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import Ikon from '../../../components/ui/Ikon.jsx';
import { Galat } from '../dasbor/umum/Isian.jsx';
import { pemilihKotak } from '../dasbor/umum/rancangan.js';
import {
  kunciJadwalGuru, kunciSesiTanggal, opsiGuruAsal, opsiJadwalGuru, opsiPenggantian, opsiSesiTanggal,
} from './api.js';
import {
  MAKS_SESI, adalahYMD, batasTunjuk, guruBerId, guruHari, jamGuru, penggantiPerSesi, waktuJadwal,
} from './aturan.js';
import { DialogPengganti, GalatMuatan, IsianAlasan, Label } from './bagianDialog.jsx';
import PilihKandidat from './PilihKandidat.jsx';
import useKandidat from './useKandidat.js';
import useTunjuk from './useTunjuk.js';

const namaGuru = (g) => g?.name || g?.nama || g?.nama_guru || '-';
const Petunjuk = ({ children }) => <p className="gg-petunjuk">{children}</p>;
Petunjuk.propTypes = { children: PropTypes.node.isRequired };

/** Tombol pilihan guru yang membuka daftar berpencarian di bawahnya. Guru tanpa jam hari itu tidak bisa dipilih. */
const PilihGuruAsal = ({ guru, perGuru, guruId, nama, buka, onBuka, onPilih }) => {
  const [cari, setCari] = useState('');
  const q = cari.trim().toLowerCase();
  const daftar = guruBerId(guru.data)
    .filter((g) => !q || namaGuru(g).toLowerCase().includes(q))
    .sort((a, b) => Number(Boolean(perGuru?.get(b.id)?.izin)) - Number(Boolean(perGuru?.get(a.id)?.izin))
      || namaGuru(a).localeCompare(namaGuru(b), 'id'));
  const izin = perGuru?.get(Number(guruId))?.izin;
  let teks = nama || (guru.isPending ? 'Memuat daftar guru' : 'Pilih guru');
  if (nama && izin) teks = `${nama} (${izin.toLowerCase()})`;
  return (
    <>
      <button
        type="button"
        id="piket-guru-asal"
        className="gg-pb"
        aria-expanded={buka}
        disabled={!guru.data}
        onClick={() => onBuka(!buka)}
      >
        <span>{teks}</span>
        <Ikon nama="chev" s={18} />
      </button>
      {buka && (
        <div className="gg-f">
          <label className="wcari">
            <Ikon nama="cari" s={18} />
            <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama guru" aria-label="Cari nama guru" />
          </label>
          <div className="gg-ls" role="radiogroup" aria-label="Guru yang tidak hadir">
            {daftar.map((g) => {
              const hari = perGuru?.get(g.id);
              let ket = '';
              if (perGuru) ket = hari?.jam ? `${hari.jam} jam pelajaran hari itu` : 'Tidak mengajar hari itu';
              return (
                <button
                  key={g.id}
                  id={`piket-guru-asal-o-${g.id}`}
                  type="button"
                  className="gg-op"
                  role="radio"
                  aria-checked={String(g.id) === guruId}
                  disabled={Boolean(perGuru) && !hari?.jam}
                  onClick={() => onPilih(String(g.id))}
                >
                  <i aria-hidden="true" />
                  <span><b>{namaGuru(g)}</b>{ket && <small>{ket}</small>}</span>
                  {hari?.izin && <em>{hari.izin}</em>}
                </button>
              );
            })}
            {daftar.length === 0 && <p className="gg-nihil">Tidak ada guru dengan nama itu.</p>}
          </div>
        </div>
      )}
    </>
  );
};
PilihGuruAsal.propTypes = {
  guru: PropTypes.object.isRequired,
  /** Peta dari `guruHari`; null selagi belum diketahui (memuat, gagal, atau libur). */
  perGuru: PropTypes.instanceOf(Map),
  guruId: PropTypes.string.isRequired,
  nama: PropTypes.string,
  buka: PropTypes.bool.isRequired,
  onBuka: PropTypes.func.isRequired,
  onPilih: PropTypes.func.isRequired,
};

const DialogTunjukPengganti = ({ onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const [isian, setIsian] = useState(() => ({ tanggal: hariIni, guruId: '', sesi: [], alasan: '' }));
  const [bukaGuru, setBukaGuru] = useState(false);
  const { min, max } = batasTunjuk(hariIni);
  const tanggalSah = adalahYMD(isian.tanggal) && isian.tanggal >= min && isian.tanggal <= max;

  const guru = useQuery(opsiGuruAsal(axiosInstance, userId));
  const jadwal = useQuery({ ...opsiJadwalGuru(axiosInstance, userId, isian.guruId), enabled: Boolean(isian.guruId) });
  // Sesi satu tanggal memuat seluruh sekolah: satu permintaan untuk hitungan jam semua guru dan jam guru terpilih.
  const sesiHari = useQuery({
    ...opsiSesiTanggal(axiosInstance, userId, isian.tanggal), enabled: tanggalSah && (bukaGuru || Boolean(isian.guruId)),
  });
  // Penanda jam yang sudah punya pengganti. Bila gagal dimuat, server tetap menolak pengganti kedua.
  const harian = useQuery({ ...opsiPenggantian(axiosInstance, userId, isian.tanggal, isian.tanggal), enabled: tanggalSah });

  const guruTerpilih = guruBerId(guru.data).find((g) => String(g.id) === isian.guruId);
  const namaAsal = guruTerpilih ? namaGuru(guruTerpilih) : '';
  const jamSiap = tanggalSah && Boolean(jadwal.data) && Boolean(sesiHari.data);
  const libur = sesiHari.data?.keadaan === 'libur';
  const jamHariItu = jamSiap && !libur ? jamGuru(sesiHari.data.sesi, isian.guruId, jadwal.data) : [];
  const terganti = penggantiPerSesi(harian.data, isian.tanggal, isian.guruId);
  const sesi = isian.sesi.filter((id) => !terganti.has(id) && jamHariItu.some((j) => j.id === id));
  const kandidat = useKandidat({ tanggal: isian.tanggal, jadwalIds: sesi });

  const { kirim, galat, simpan } = useTunjuk({
    isian: { ...isian, sesi, penggantiId: kandidat.idSah, berizin: kandidat.guruAsal?.berizin },
    namaAsal,
    kandidat,
    muatUlangLain: (queryClient) => {
      queryClient.invalidateQueries({ queryKey: kunciJadwalGuru(userId, isian.guruId) });
      queryClient.invalidateQueries({ queryKey: kunciSesiTanggal(userId, isian.tanggal) });
    },
    onBerhasil,
  });

  const ubah = (bagian) => {
    if (kirim.mengirim) return;
    kirim.hapusGalat();
    setIsian((lama) => ({ ...lama, ...bagian }));
  };
  const pilihGuru = (guruId) => {
    setBukaGuru(false);
    if (guruId !== isian.guruId) ubah({ guruId, sesi: [] });
  };
  const centang = (id, dipilih) => ubah({ sesi: dipilih ? [...sesi, id] : sesi.filter((s) => s !== id) });

  const gagalMuat = [jadwal, sesiHari].find((qr) => qr.isError && !qr.data);
  let daftarJam;
  if (!isian.guruId) daftarJam = <Petunjuk>Pilih guru yang digantikan untuk melihat jam pelajarannya.</Petunjuk>;
  else if (!tanggalSah) daftarJam = <Petunjuk>Pilih tanggal untuk melihat jam pelajaran.</Petunjuk>;
  else if (gagalMuat) daftarJam = <GalatMuatan kueri={gagalMuat} />;
  else if (libur) {
    const ket = sesiHari.data.keteranganLibur;
    daftarJam = <Petunjuk>{`Tanggal ini libur${ket ? ` (${ket})` : ''}. Tidak ada jam pelajaran.`}</Petunjuk>;
  } else if (!jamSiap) daftarJam = <Petunjuk>Memuat jam pelajaran</Petunjuk>;
  else if (jamHariItu.length === 0) daftarJam = <Petunjuk>Tidak ada jam pelajaran guru ini pada tanggal itu.</Petunjuk>;
  else {
    daftarJam = (
      <div className="gg-ls gg-jl" role="group" aria-label="Jam pelajaran">
        {jamHariItu.map((j) => {
          const sudah = terganti.get(j.id);
          const dipilih = sesi.includes(j.id);
          return (
            <label key={j.id} className="gg-op">
              <input
                type="checkbox"
                value={j.id}
                checked={dipilih}
                disabled={Boolean(sudah) || (!dipilih && sesi.length >= MAKS_SESI)}
                onChange={(e) => centang(j.id, e.target.checked)}
              />
              <span>
                <b>{`${waktuJadwal(j.waktu).replace(' - ', ' sampai ')}${j.bagian ? ` (${j.bagian})` : ''}, ${j.kelas || '-'}`}</b>
                <small>{sudah ? `Sudah diganti ${sudah}` : j.mata_pelajaran || '-'}</small>
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <DialogPengganti
      judul="Tunjuk pengganti"
      tombol="Tunjuk pengganti"
      lebar={800}
      kirim={kirim}
      tunggu={kandidat.memeriksa}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <div className="gg-dua">
        <div className="gg-sisi">
          <div className="gg-f">
            <Label
              untuk="piket-tanggal-ganti"
              teks="Tanggal"
              info="Hari ini sampai 14 hari ke depan. Untuk hari ini bisa ditunjuk sampai pukul 19.00, termasuk jam yang sudah lewat."
              sumber="Aturan guru pengganti"
            />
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
          </div>
          <div className="gg-f">
            <Label teks="Guru yang tidak hadir" />
            <PilihGuruAsal
              guru={guru}
              perGuru={sesiHari.data && !libur ? guruHari(sesiHari.data.sesi) : null}
              guruId={isian.guruId}
              nama={namaAsal}
              buka={bukaGuru}
              onBuka={setBukaGuru}
              onPilih={pilihGuru}
            />
            <Galat>{galat.guru}</Galat>
            {guru.isError && <GalatMuatan kueri={guru} />}
          </div>
          <div className="gg-f">
            <Label
              teks="Jam pelajaran"
              info={`Paling banyak ${MAKS_SESI} jam pelajaran sekali tunjuk. Jam yang sudah ada penggantinya tidak bisa dipilih lagi.`}
              sumber="Jadwal pelajaran dan daftar penggantian"
            >
              <span className="gg-n">{sesi.length} dipilih</span>
            </Label>
            {daftarJam}
            <Galat>{galat.sesi}</Galat>
          </div>
        </div>
        <div className="gg-sisi">
          <PilihKandidat
            kandidat={kandidat}
            tanggal={isian.tanggal}
            onPilih={(id) => { if (!kirim.mengirim) { kirim.hapusGalat(); kandidat.pilih(id); } }}
            galat={galat.pengganti}
            kosong="Tidak ada guru yang dapat dipilih di semua jam itu. Pilih jam lebih sedikit."
          />
          <IsianAlasan guruAsal={kandidat.guruAsal} nilai={isian.alasan} onUbah={(alasan) => ubah({ alasan })} galat={galat.alasan} />
        </div>
      </div>
    </DialogPengganti>
  );
};

DialogTunjukPengganti.propTypes = {
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogTunjukPengganti;
