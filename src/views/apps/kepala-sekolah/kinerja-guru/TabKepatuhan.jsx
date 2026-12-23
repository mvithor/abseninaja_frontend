// Tab Kepatuhan Harian (40.2): satu permintaan per tanggal. Hari berjalan baru terlihat sesudah pencatatan sesudah
// jam pulang; "belum dicatat" adalah keadaan normal, bukan galat.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Dialog, Typography } from '@mui/material';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { geserTanggal } from 'src/apps/admin-sekolah/sesi/waktu';
import { judulTanggal } from 'src/apps/admin-sekolah/dasbor/aturan/waktu';
import { CAKUPAN_KINERJA, infoGalatKinerja, opsiKepatuhan } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { BATAS_TANGGAL } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { pesanTanggalKepatuhan, susunKepatuhan } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import KartuTab from './KartuTab';
import KakiDaftar from './KakiDaftar';
import { useBarisTampil } from './useBarisTampil';
import { Bilah, SelGuru } from './SelGuru';
import { ringkasHari } from './aturanStrip';

const HARI_PILIHAN = 30;

const BarisGuru = ({ b }) => (
  <div className="kg-r" role="row">
    <SelGuru nama={b.nama} mapel={b.mapel} />
    <span className="n" role="cell" data-l="Slot">{b.teksSlot}</span>
    <span className="f" role="cell" data-l="Absensi"><b>{b.teksAbsensi}</b><Bilah persen={b.persenAbsensi} nada={b.persenAbsensi === 100 ? '' : 'w'} /></span>
    <span className="f" role="cell" data-l="Jurnal"><b>{b.teksJurnal}</b><Bilah persen={b.persenJurnal} nada={b.persenJurnal === 100 ? '' : 'w'} /></span>
    <span className="st" role="cell">
      {b.lengkap === null ? '-' : (
        <span className={`ph-tg ${b.lengkap ? 'g' : 'w'}`}><Ikon nama={b.lengkap ? 'okc' : 'alc'} s={14} w={2} />{b.lengkap ? 'Lengkap' : 'Belum lengkap'}</span>
      )}
      <small>{b.penanda}</small>
    </span>
  </div>
);
BarisGuru.propTypes = { b: PropTypes.object.isRequired };

const IsiKepatuhan = ({ isi, tanggal }) => {
  const [hanyaBelum, setHanyaBelum] = useState(false);
  const hari = ringkasHari(isi.baris);
  const kaki = useBarisTampil(hanyaBelum ? hari.baris.filter((b) => b.lengkap === false) : hari.baris);
  return (
    <>
      {isi.keadaan !== 'ok' && (
        <div className="kx-hol" role="status">
          <span className="ico"><Ikon nama={isi.keadaan === 'libur' ? 'sun' : 'clock'} s={22} /></span>
          <div>
            <b>{isi.pesan}</b>
            {isi.keadaan === 'libur' && isi.labelHari && <span>{`Keterangan hari: ${isi.labelHari}.`}</span>}
          </div>
        </div>
      )}
      {isi.keadaan === 'ok' && isi.baris.length === 0 && <Typography variant="body2">{isi.pesan}</Typography>}
      {isi.keadaan === 'ok' && isi.baris.length > 0 && (
        <>
          <div className="kg-day">
            <div className="kg-dv">
              <b>{hari.persen === null ? '-' : `${hari.persen.toLocaleString('id-ID')}%`}</b>
              <span>{`${hari.terisi} dari ${hari.wajib} slot lengkap`}</span>
            </div>
            <Bilah persen={hari.persen} nada={hari.persen === 100 ? '' : 'w'} />
            <div className="kx-seg" role="group" aria-label="Tampilkan guru">
              <button type="button" aria-pressed={!hanyaBelum} onClick={() => setHanyaBelum(false)}>Semua</button>
              <button type="button" aria-pressed={hanyaBelum} onClick={() => setHanyaBelum(true)}>{`Belum lengkap ${hari.belumLengkap}`}</button>
            </div>
          </div>
          {kaki.tampil.length === 0 ? (
            <div className="kx-ok"><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Semua guru lengkap</b></div>
          ) : (
            <div className="kg-t kg-t-day" role="table" aria-label={`Kepatuhan guru pada ${formatTanggal(tanggal)}`}>
              <div className="kg-h" role="row">{['Guru', 'Slot', 'Absensi', 'Jurnal', 'Status'].map((k) => <span key={k} role="columnheader">{k}</span>)}</div>
              {kaki.tampil.map((b) => <BarisGuru key={b.kunci} b={b} />)}
            </div>
          )}
          <KakiDaftar {...kaki} />
        </>
      )}
      <CakupanTidakTerverifikasi baris={isi.cakupan} />
    </>
  );
};
IsiKepatuhan.propTypes = { isi: PropTypes.object.isRequired, tanggal: PropTypes.string };

const TabKepatuhan = ({ userId, hariIni, jabatanKecil }) => {
  // Tanggal dipilih sebagai draf; permintaan baru hanya dikirim lewat "Terapkan tanggal". Mengetik tidak memicu permintaan.
  const [draf, setDraf] = useState(hariIni);
  const [tanggal, setTanggal] = useState(hariIni);
  const [lain, setLain] = useState(false);
  const galatTanggal = pesanTanggalKepatuhan(draf, hariIni);
  const judulHasil = useRef(null);
  const kueri = useQuery(opsiKepatuhan({
    klien: axiosInstance, userId, tanggal, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);

  return (
    <Box ref={wadah}>
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <Dialog open={lain} onClose={() => setLain(false)} maxWidth="xs" fullWidth aria-labelledby="kepatuhan-lain">
        <Box sx={{ p: '24px' }}>
          <Box component="h2" id="kepatuhan-lain" sx={{ m: 0, mb: 1.5, fontSize: '18px', fontWeight: 600 }}>Tanggal lain</Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
            <Box sx={{ width: { xs: '100%', sm: 220 } }}>
              <PemilihTanggal
                id="kepatuhan-tanggal"
                name="tanggal"
                label="Tanggal"
                value={ymdKeTanggal(draf) ?? null}
                onChange={(nilai) => setDraf(tanggalKeYMD(nilai))}
                disabled={kueri.isFetching}
                minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
                maxDate={ymdKeTanggal(hariIni)}
                error={galatTanggal !== null}
                helperText={galatTanggal ?? undefined}
              />
            </Box>
            <Box sx={{ pt: { sm: 0.5 } }}>
              <Button
                variant="contained"
                onClick={() => { setTanggal(draf); setLain(false); }}
                disabled={kueri.isFetching || galatTanggal !== null || draf === tanggal}
              >
                Terapkan tanggal
              </Button>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button color="inherit" onClick={() => setLain(false)}>Batal</Button></Box>
        </Box>
      </Dialog>
      <KartuTab
        judul="Kepatuhan guru per hari"
        sub="Slot mengajar dengan absensi dan jurnal sudah terisi. Baris Belum final masih bisa berubah sampai batas finalisasi."
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.kepatuhan}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        aksi={(
          <div className="kg-hari">
          <Dropdown
            id="kepatuhan-hari" label="Tanggal" nonaktif={kueri.isFetching} teks={judulTanggal(tanggal)}
            opsi={[
              ...Array.from({ length: HARI_PILIHAN }, (_, n) => geserTanggal(hariIni, -n)).map((t) => ({ nilai: t, teks: `${judulTanggal(t)}${t === hariIni ? ' (hari ini)' : ''}`, dipilih: t === tanggal })),
              { nilai: 'lain', teks: 'Tanggal lain...', dipilih: false },
            ]}
            onPilih={(v) => { if (v === 'lain') { setLain(true); return; } setDraf(v); setTanggal(v); }}
            abaikanPilihUlang
          />
          </div>
        )}
        anak={(data, meta, penuh) => <IsiKepatuhan isi={susunKepatuhan({ data, meta, hari_berjalan: penuh?.hari_berjalan })} tanggal={tanggal} />}
      />
    </Box>
  );
};

TabKepatuhan.propTypes = { userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), hariIni: PropTypes.string.isRequired, jabatanKecil: PropTypes.string };

export default TabKepatuhan;
