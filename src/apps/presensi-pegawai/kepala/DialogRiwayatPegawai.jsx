// Riwayat SATU pegawai (dibuka eksplisit dari baris rekap). Rentang paling lama 93 hari inklusif; klien mencegah
// rentang yang lebih panjang. Rentang baru dimuat sesudah tombol Terapkan, bukan pada tiap ketikan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import PanelSamping from 'src/apps/admin-sekolah/sesi/PanelSamping';
import { inisialNama, geserTanggal } from 'src/apps/admin-sekolah/sesi/aturan';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { RUPA_STATUS, menitTerlambat } from 'src/apps/kepala-sekolah/pegawai/aturanPegawai';
import { LencanaPegawai, PenandaTanpaPulang } from 'src/apps/kepala-sekolah/pegawai/TabelPegawai';
import 'src/apps/kepala-sekolah/desain/dasar.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import { opsiRiwayatPegawai } from '../kueriPresensi';
import {
  HARI_RIWAYAT_MAKS, LABEL_TANPA_PULANG, PESAN_FITUR_MATI, adalahTanpaKeterangan, adalahTanpaPulang, barisTampilan, formatTanggal,
  hariIniDiZona, jamDiZona, labelStatusBaris, rentangBawaanRiwayat, validasiRentang,
} from '../aturanPresensi';
import { PanelGalat, PanelMemuat } from '../PanelKeadaan';
import { keteranganPresensiMulai } from '../presensiMulai';

const PRESET = [30, 60, 93];
const BARIS_AWAL = 8;
const UBIN = [['Hadir', ['HADIR', 'TERLAMBAT'], 'HADIR'], ['Terlambat', ['TERLAMBAT'], 'TERLAMBAT'], ['Izin', ['IZIN'], 'IZIN'], ['Sakit', ['SAKIT'], 'SAKIT'], ['Belum', ['BELUM_PRESENSI'], 'BELUM_PRESENSI']];
const warna = (status) => RUPA_STATUS[status]?.nada ?? 'libur';

/** Rincian harian rancangan (`pg-hl`): tanggal dan status, tiga jam, dan Koreksi. */
const RincianHarian = ({ daftar, zona, onKoreksi }) => {
  const [semua, setSemua] = useState(false);
  return (
    <>
      <ul className="pg-hl">
        {(semua ? daftar : daftar.slice(0, BARIS_AWAL)).map((baris) => {
          const t = barisTampilan(baris, zona);
          const tambahan = [t.lokasi, ...t.tanda].filter(Boolean).join(', ');
          return (
            <li key={baris.tanggal}>
              <span className="dt">
                <b>{formatTanggal(baris.tanggal)}</b>
                <LencanaPegawai status={baris.status} tanpaKeterangan={adalahTanpaKeterangan(baris)} />
                <PenandaTanpaPulang baris={baris} />
                {t.dikoreksi && <small className="kor">Dikoreksi</small>}
                {tambahan && <small>{tambahan}</small>}
              </span>
              <span className="tm">
                <span><small>Masuk</small>{t.masuk ?? '-'}</span>
                <span><small>Pulang</small>{t.pulang ?? '-'}</span>
                <span><small>Terlambat</small>{menitTerlambat(baris)}</span>
              </span>
              <button type="button" className="bt" aria-label={`Koreksi ${formatTanggal(baris.tanggal)}`} onClick={(e) => onKoreksi(baris, e.currentTarget)}>Koreksi</button>
            </li>
          );
        })}
      </ul>
      {daftar.length > BARIS_AWAL && (
        <button type="button" className="kx-lk" onClick={() => setSemua((v) => !v)}>{semua ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${daftar.length} hari`}</button>
      )}
    </>
  );
};
RincianHarian.propTypes = { daftar: PropTypes.array.isRequired, zona: PropTypes.string.isRequired, onKoreksi: PropTypes.func.isRequired };

/** Hitungan status dan petak per hari (lama ke baru) dari daftar yang dimuat. */
const Ringkas = ({ daftar }) => (
  <>
    <div className="pg-st5">
      {UBIN.map(([label, status, rupa]) => (
        <div key={label}>
          <span style={{ color: `var(--${warna(rupa)}-t)` }}><Ikon nama={RUPA_STATUS[rupa].ikon} s={18} w={2} /></span>
          <b>{daftar.filter((b) => status.includes(b.status)).length}</b>
          <small>{label}</small>
        </div>
      ))}
    </div>
    <h3>{`Riwayat ${daftar.filter((b) => b.status !== 'LIBUR').length} hari`}</h3>
    <div className="ph-dg pg-dg">
      {[...daftar].sort((a, b) => a.tanggal.localeCompare(b.tanggal)).filter((b) => b.status !== 'LIBUR').map((b) => (
        <span className="ph-dc" key={b.tanggal} title={`${formatTanggal(b.tanggal)}: ${labelStatusBaris(b)}${adalahTanpaPulang(b) ? `. ${LABEL_TANPA_PULANG}` : ''}`} style={{ background: `var(--${warna(b.status)}-l)`, color: `var(--${warna(b.status)}-t)` }}>
          <Ikon nama={RUPA_STATUS[b.status]?.ikon ?? 'cal'} s={14} w={2} />
        </span>
      ))}
    </div>
  </>
);
Ringkas.propTypes = { daftar: PropTypes.array.isRequired };

const DialogRiwayatPegawai = ({ buka, userId, pegawai, zona, onTutup, onKoreksi, onMasukUlang }) => {
  const hariIni = hariIniDiZona(zona);
  const [isian, setIsian] = useState(() => rentangBawaanRiwayat(hariIni));
  const [rentang, setRentang] = useState(() => rentangBawaanRiwayat(hariIni));
  const [galatRentang, setGalatRentang] = useState(null);
  const kueri = useQuery({
    ...opsiRiwayatPegawai(axiosInstance, userId, { pegawaiId: pegawai.pegawai_id, ...rentang }),
    enabled: buka,
  });

  const terapkan = () => {
    const { galat } = validasiRentang(isian.dari, isian.sampai);
    setGalatRentang(galat);
    if (!galat) setRentang({ dari: isian.dari, sampai: isian.sampai });
  };

  const zonaData = kueri.data?.zona || zona;
  const sebelumDicatat = keteranganPresensiMulai(kueri.data?.presensi_mulai, rentang.dari);
  let isi;
  if (kueri.isPending) isi = <PanelMemuat teks="Memuat riwayat pegawai..." />;
  else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={onMasukUlang}
      />
    );
  } else if (kueri.data.daftar.length === 0) {
    isi = <Typography variant="body2" color="text.secondary" role="status">{sebelumDicatat ?? 'Tidak ada catatan pada rentang ini.'}</Typography>;
  } else {
    isi = (
      <>
        {sebelumDicatat && <Typography variant="body2" color="text.secondary" role="status">{sebelumDicatat}</Typography>}
        <Ringkas daftar={kueri.data.daftar} />
        <h3>Rincian harian</h3>
        <RincianHarian
          daftar={kueri.data.daftar}
          zona={zonaData}
          onKoreksi={(baris, pemicu) => onKoreksi({
            tanggal: baris.tanggal, masuk: jamDiZona(baris.masuk_at, zonaData) ?? '', pulang: jamDiZona(baris.pulang_at, zonaData) ?? '',
          }, pemicu)}
        />
      </>
    );
  }

  const pilihPreset = (n) => {
    const baru = { dari: geserTanggal(hariIni, 1 - n), sampai: hariIni };
    setIsian(baru);
    setRentang(baru);
    setGalatRentang(null);
  };

  return (
    <PanelSamping buka={buka} onTutup={onTutup} labelledby="judul-riwayat-pegawai" lebar={620}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, p: '20px 24px 12px' }}>
        <Box>
          <Box component="h2" id="judul-riwayat-pegawai" sx={{ m: 0, fontSize: '18px', fontWeight: 600 }}>Riwayat presensi</Box>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {pegawai.nama}{pegawai.kategori ? ` (${pegawai.kategori})` : ''}
          </Typography>
        </Box>
        <Button color="inherit" onClick={onTutup} sx={{ minHeight: 44 }}>Tutup</Button>
      </Box>
      <Box className="kp" style={VARIABEL} sx={{ flex: 1, overflowY: 'auto', px: 3, pb: 2 }}>
        <div className="ph-sh">
          <div className="ph-sp">
            <span className="ph-av lg" aria-hidden="true">{inisialNama(pegawai.nama)}</span>
            <div><b>{pegawai.nama}</b><small>{pegawai.jabatan ?? pegawai.kategori}</small></div>
          </div>
          <div className="kx-seg pg-per" role="group" aria-label="Rentang riwayat">
            {PRESET.map((n) => (
              <button type="button" key={n} aria-pressed={rentang.sampai === hariIni && rentang.dari === geserTanggal(hariIni, 1 - n)} disabled={kueri.isFetching} onClick={() => pilihPreset(n)}>{`${n} hari`}</button>
            ))}
          </div>
          <details style={{ margin: '8px 0 12px' }}>
            <summary>Rentang lain</summary>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', columnGap: 2 }}>
              <Box>
                <CustomFormLabel htmlFor="riwayat-dari" sx={{ mt: 1.5 }}>Dari tanggal</CustomFormLabel>
                <IsianTanggalString id="riwayat-dari" nilai={isian.dari} onChange={(dari) => setIsian((s) => ({ ...s, dari }))} />
              </Box>
              <Box>
                <CustomFormLabel htmlFor="riwayat-sampai" sx={{ mt: 1.5 }}>Sampai tanggal</CustomFormLabel>
                <IsianTanggalString id="riwayat-sampai" nilai={isian.sampai} onChange={(sampai) => setIsian((s) => ({ ...s, sampai }))} />
              </Box>
              <Button variant="outlined" onClick={terapkan} sx={{ minHeight: 44, mt: 1.5 }} disabled={kueri.isFetching}>Terapkan</Button>
            </Box>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
              Rentang paling lama {HARI_RIWAYAT_MAKS} hari.
            </Typography>
          </details>
          <Box role="alert">
            {galatRentang && <Typography variant="body2" color="error">{galatRentang}</Typography>}
          </Box>
          <Box aria-busy={kueri.isFetching} sx={{ mt: 1 }}>{isi}</Box>
        </div>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: '12px 24px', borderTop: '1px solid', borderColor: 'divider' }}>
        <Button
          variant="outlined" sx={{ minHeight: 44 }} startIcon={<Ikon nama="ubah" s={16} w={1.8} />}
          onClick={(e) => onKoreksi({ tanggal: hariIni, masuk: '', pulang: '' }, e.currentTarget)}
        >
          Koreksi presensi
        </Button>
      </Box>
    </PanelSamping>
  );
};

DialogRiwayatPegawai.propTypes = {
  buka: PropTypes.bool.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  pegawai: PropTypes.shape({ pegawai_id: PropTypes.number, nama: PropTypes.string, kategori: PropTypes.string }).isRequired,
  zona: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  onKoreksi: PropTypes.func.isRequired,
  onMasukUlang: PropTypes.func,
};

export default DialogRiwayatPegawai;
