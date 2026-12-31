// Dialog "Buat pengumuman" sesuai rancangan. Keputusan isian ada di aturan.js dan sasaran.js; komponen ini hanya
// menyambungnya.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import IsianJamString from '../../../components/forms/pemilih/IsianJamString.jsx';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { TZ_LABEL, useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { opsiKelasDropdown, opsiTingkat } from '../opsiDropdown.js';
import {
  MAKS_HARI_JADWAL, MAKS_ISI, MAKS_JUDUL, TUJUAN, bentukBadan, galatBatas, hariIni, isianAwal, periksaPilihan, petaGalat,
  sasaranGalat, validasiKirim,
} from './aturan.js';
import { pilihSasaran, susunOpsiSasaran, teksSasaran } from './sasaran.js';
import { KUNCI_DAFTAR, kirimPengumuman } from './api.js';
import DialogDasbor from '../dasbor/umum/DialogDasbor.jsx';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { Bidang, DuaKolom, KartuPilih } from '../dasbor/umum/Isian.jsx';
import { isianKotak, kotakInfo, pemilihKotak, sembunyi } from '../dasbor/umum/rancangan.js';
import { kueriPeta } from '../dasbor/kueri.js';
import { GalatIsian } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';

/**
 * Kunci lama bisa dijawab server dengan catatan yang sudah dihentikan: tidak ada yang dikirim, jadi tidak boleh disebut
 * terkirim.
 */
const DIHENTIKAN = Object.freeze({ ditarik: 'sudah ditarik', dibatalkan: 'sudah dibatalkan' });

/** Gagal memuat pilihan tingkat atau kelas: pesan dan tombol coba lagi. */
const GalatPilihan = ({ kueri, pesan }) => {
  // Saat luring kueri dijeda TanStack: bukan galat, tetapi daftarnya juga tidak akan datang.
  if (kueri.fetchStatus === 'paused' && !kueri.data) return <GalatIsian pesan="Sedang luring. Daftar dimuat saat tersambung lagi." />;
  if (!kueri.isError) return null;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <GalatIsian pesan={pesan} />
      <Button size="small" variant="text" onClick={() => kueri.refetch()} sx={AREA_SENTUH}>Coba lagi</Button>
    </Box>
  );
};
GalatPilihan.propTypes = { kueri: PropTypes.object.isRequired, pesan: PropTypes.string.isRequired };

const DialogBuatPengumuman = ({ open, onClose, penyimpanKunci, onBerhasil }) => {
  const zona = useSchoolTimezone();
  const queryClient = useQueryClient();
  const [isian, setIsian] = useState(isianAwal);
  const [sudahCoba, setSudahCoba] = useState(false);
  const [galatServer, setGalatServer] = useState(null);
  const [galatPilihan, setGalatPilihan] = useState(null);
  const [fokusGalat, setFokusGalat] = useState(0);
  // Catatan lama yang dijawab untuk badan ini: `{ status, badan }`.
  const [dihentikan, setDihentikan] = useState(null);
  const isiRef = useRef(null);
  const sedangKirim = useRef(false);

  const ubah = (perubahan) => {
    // Selama POST berjalan isian dibekukan, supaya formulir tetap menggambarkan badan yang sedang dikirim.
    if (sedangKirim.current) return;
    setIsian((lama) => ({ ...lama, ...perubahan }));
    setGalatServer(null);
    setGalatPilihan(null);
    // Isian berubah berarti badan lain, dengan kuncinya sendiri.
    setDihentikan(null);
  };

  const tingkat = useQuery(opsiTingkat(axiosInstance, { enabled: open }));
  const kelas = useQuery(opsiKelasDropdown(axiosInstance, { enabled: open }));
  // Kueri peta dasbor (sudah termuat bila kartunya tampil): hanya untuk mengelompokkan kelas dan jumlah muridnya.
  const peta = useQuery({ ...kueriPeta(hariIni(zona)), enabled: open });
  const daftar = { tingkat: tingkat.data, kelas: kelas.data };

  const mutasi = useMutation(jagaMutasiSesi({
    mutationFn: ({ badan, kunci }) => kirimPengumuman(axiosInstance, badan, kunci),
    onSuccess: (data, { badan }) => {
      // Kuncinya disimpan: mengirim lagi tanpa memilih "pengumuman baru" tetap merujuk catatan yang sama.
      if (Object.hasOwn(DIHENTIKAN, data?.status)) {
        queryClient.invalidateQueries({ queryKey: [...KUNCI_DAFTAR] });
        setDihentikan({ status: data.status, badan });
        return;
      }
      penyimpanKunci.lepas(badan);
      // `true`: layar pindah ke daftar lain, jadi daftar yang ditinggalkan cukup ditandai usang, tidak diambil ulang.
      const pindah = onBerhasil(badan, data) === true;
      queryClient.invalidateQueries({ queryKey: [...KUNCI_DAFTAR], refetchType: pindah ? 'none' : 'active' });
    },
    onError: (galat, { badan }) => {
      const hasil = petaGalat(galat, 'kirim');
      if (hasil.gantiKunci) penyimpanKunci.lepas(badan);
      if (hasil.muatUlang) queryClient.invalidateQueries({ queryKey: [...KUNCI_DAFTAR] });
      setGalatServer(hasil);
      if (hasil.bidang) setFokusGalat((n) => n + 1);
    },
    onSettled: () => { sedangKirim.current = false; },
  }));
  const mengirim = mutasi.isPending;

  useEffect(() => {
    if (fokusGalat === 0) return;
    const sasaran = sasaranGalat(isiRef.current);
    sasaran?.scrollIntoView?.({ block: 'nearest' });
    sasaran?.focus?.();
  }, [fokusGalat]);

  const kirim = () => {
    if (sedangKirim.current) return;
    setSudahCoba(true);
    setGalatServer(null);
    setDihentikan(null);
    const ulang = penyimpanKunci.pernah(bentukBadan(isian, zona));
    if (Object.keys(validasiKirim(isian, { zona, ulang })).length > 0) {
      setFokusGalat((n) => n + 1);
      return;
    }
    const takCocok = periksaPilihan(isian, { tingkat: tingkat.data, kelas: kelas.data });
    if (takCocok) {
      if (takCocok.perubahan) setIsian((lama) => ({ ...lama, ...takCocok.perubahan }));
      setGalatPilihan(takCocok);
      setFokusGalat((n) => n + 1);
      return;
    }
    sedangKirim.current = true;
    const badan = bentukBadan(isian, zona);
    mutasi.mutate({ badan, kunci: penyimpanKunci.untuk(badan) });
  };

  const kirimSebagaiBaru = () => {
    if (sedangKirim.current) return;
    penyimpanKunci.lepas(dihentikan.badan);
    kirim();
  };

  const galatLokal = sudahCoba
    ? validasiKirim(isian, { zona, ulang: penyimpanKunci.pernah(bentukBadan(isian, zona)) })
    : galatBatas(isian, { zona });
  const galatBidang = (nama) => (
    (galatPilihan?.bidang === nama ? galatPilihan.pesan : undefined)
    ?? galatLokal[nama]
    ?? (galatServer?.bidang === nama ? galatServer.pesan : undefined)
  );
  const idGalat = (nama) => (galatBidang(nama) ? `pgm-galat-${nama}` : undefined);
  let galatUmum = galatServer && !galatServer.bidang ? galatServer.pesan : undefined;
  if (dihentikan) galatUmum = `Kiriman sebelumnya dengan isi yang sama ${DIHENTIKAN[dihentikan.status]}, jadi tidak ada yang dikirim sekarang.`;

  const terjadwal = isian.waktu === 'jadwal';
  const galatSasaran = galatBidang('cakupan') ?? galatBidang('tingkat') ?? galatBidang('kelas');

  return (
    <DialogDasbor
      open={open}
      onClose={onClose}
      sibuk={mengirim}
      judul="Buat pengumuman"
      keterangan="Pengumuman muncul sebagai notifikasi di aplikasi wali murid, murid, dan guru."
      galat={galatUmum ? <GalatIsian pesan={galatUmum} /> : null}
      batal={<Button variant="text" onClick={onClose} disabled={mengirim}>Batal</Button>}
      utama={(
        <Button
          variant="contained"
          onClick={dihentikan ? kirimSebagaiBaru : kirim}
          disabled={mengirim}
          startIcon={mengirim ? <CircularProgress size={16} color="inherit" /> : null}
        >
          {dihentikan ? 'Kirim sebagai pengumuman baru' : 'Kirim pengumuman'}
        </Button>
      )}
    >
      <Box ref={isiRef} inert={mengirim}>
        <Bidang label="Judul" untuk="pgm-judul" penghitung={`${isian.judul.length}/${MAKS_JUDUL}`}>
          <Box
            component="input"
            id="pgm-judul"
            autoFocus
            autoComplete="off"
            maxLength={MAKS_JUDUL}
            value={isian.judul}
            onChange={(e) => ubah({ judul: e.target.value })}
            aria-required
            aria-invalid={Boolean(galatBidang('judul'))}
            aria-describedby={idGalat('judul')}
            sx={isianKotak}
          />
          <GalatIsian id="pgm-galat-judul" pesan={galatBidang('judul')} />
        </Bidang>

        <Bidang label="Isi" untuk="pgm-isi" penghitung={`${isian.isi.length}/${MAKS_ISI}`}>
          <Box
            component="textarea"
            id="pgm-isi"
            maxLength={MAKS_ISI}
            value={isian.isi}
            onChange={(e) => ubah({ isi: e.target.value })}
            aria-required
            aria-invalid={Boolean(galatBidang('isi'))}
            aria-describedby={idGalat('isi')}
            sx={(t) => ({ ...isianKotak(t), display: 'inline-block', p: '10px 14px', minHeight: 96, resize: 'vertical' })}
          />
          <GalatIsian id="pgm-galat-isi" pesan={galatBidang('isi')} />
        </Bidang>

        <Bidang label="Tujuan" kelompok tabIndex={-1} data-galat={galatBidang('tujuan') ? 'true' : undefined} aria-describedby={idGalat('tujuan')}>
          <DuaKolom>
            {TUJUAN.map((t) => (
              <KartuPilih
                key={t.nilai}
                jenis="checkbox"
                nilai={t.nilai}
                dipilih={isian.tujuan.includes(t.nilai)}
                onUbah={(e) => ubah({
                  tujuan: e.target.checked ? [...isian.tujuan, t.nilai] : isian.tujuan.filter((n) => n !== t.nilai),
                })}
              >
                {t.label}
              </KartuPilih>
            ))}
          </DuaKolom>
          <GalatIsian id="pgm-galat-tujuan" pesan={galatBidang('tujuan')} />
        </Bidang>

        <Bidang label="Kelas" untuk="pgm-kelas">
          <Dropdown
            id="pgm-kelas"
            label="Kelas"
            teks={teksSasaran({ isian, ...daftar })}
            opsi={susunOpsiSasaran({ isian, ...daftar, peta: peta.data?.kelas })}
            onPilih={(nilai) => ubah(pilihSasaran(isian, nilai, daftar))}
            tetapTerbuka={(nilai) => nilai.startsWith('k:')}
            cari
            teksCari="Cari kelas"
            ganda
            galat={Boolean(galatSasaran)}
            keteranganId={galatSasaran ? 'pgm-galat-kelas' : undefined}
          />
          <GalatIsian id="pgm-galat-kelas" pesan={galatSasaran} />
          <GalatPilihan kueri={tingkat} pesan="Daftar tingkat gagal dimuat." />
          <GalatPilihan kueri={kelas} pesan="Daftar kelas gagal dimuat." />
        </Bidang>

        <Bidang label="Waktu kirim" kelompok tabIndex={-1} data-galat={galatBidang('jadwal') ? 'true' : undefined} aria-describedby={idGalat('jadwal')}>
          <DuaKolom>
            {[['sekarang', 'Kirim sekarang'], ['jadwal', 'Jadwalkan']].map(([nilai, label]) => (
              <KartuPilih key={nilai} nama="pgm-waktu" nilai={nilai} dipilih={isian.waktu === nilai} onUbah={() => ubah({ waktu: nilai })}>
                {label}
              </KartuPilih>
            ))}
          </DuaKolom>
          {terjadwal && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', mt: '8px' }}>
              <Box sx={pemilihKotak}>
                <Box component="label" htmlFor="pgm-tanggal" sx={sembunyi}>Tanggal kirim</Box>
                <IsianTanggalString
                  id="pgm-tanggal"
                  nilai={isian.tanggal}
                  onChange={(tanggal) => ubah({ tanggal })}
                  minDate={ymdKeTanggal(hariIni(zona))}
                  maxDate={ymdKeTanggal(hariIni(zona, Date.now() + MAKS_HARI_JADWAL * 86400000))}
                  error={Boolean(galatBidang('jadwal'))}
                  slotProps={{ textField: { size: 'small' } }}
                />
              </Box>
              <Box sx={pemilihKotak}>
                <Box component="label" htmlFor="pgm-jam" sx={sembunyi}>{`Jam kirim (${TZ_LABEL[zona] ?? zona})`}</Box>
                <IsianJamString
                  id="pgm-jam"
                  nilai={isian.jam}
                  onChange={(jam) => ubah({ jam })}
                  error={Boolean(galatBidang('jadwal'))}
                  slotProps={{ textField: { size: 'small' } }}
                />
              </Box>
            </Box>
          )}
          <GalatIsian id="pgm-galat-jadwal" pesan={galatBidang('jadwal')} />
        </Bidang>

        <Box component="section" aria-label="Tampilan di aplikasi" sx={kotakInfo}>
          <Box component="small" sx={(t) => ({ display: 'block', mb: '6px', fontSize: '14px', color: t.admin.warna.tinta500 })}>
            Tampilan di aplikasi
          </Box>
          <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{isian.judul.trim() || 'Judul pengumuman'}</Box>
          <Box component="span" sx={(t) => ({ display: 'block', fontSize: '15px', color: t.admin.warna.tinta700, whiteSpace: 'pre-wrap' })}>
            {isian.isi.trim() || 'Isi pengumuman akan tampil di sini.'}
          </Box>
        </Box>
      </Box>
    </DialogDasbor>
  );
};

DialogBuatPengumuman.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  penyimpanKunci: PropTypes.shape({
    untuk: PropTypes.func.isRequired, pernah: PropTypes.func.isRequired, lepas: PropTypes.func.isRequired,
  }).isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogBuatPengumuman;
