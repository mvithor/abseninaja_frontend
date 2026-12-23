// Tab Peringkat (40.3): satu permintaan per halaman peringkat (50 baris). Peringkat dan nilai dihitung server; layar ini
// hanya menata. Tanpa ekspor, cetak, salin semua, atau tindak lanjut dari peringkat.
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Collapse, Dialog, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import {
  CAKUPAN_KINERJA, infoGalatKinerja, opsiPeringkat,
} from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import {
  BATAS_BARIS_PERINGKAT, KOMPONEN_PERINGKAT, PESAN_PERINGKAT, URUTAN_PERINGKAT, komponenAman, komponenTampil, pesanRentangKinerja, susunPeringkat, urutanAman,
} from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import ChipTema from 'src/apps/kepala-sekolah/komponen/ChipTema';
import KartuTab from './KartuTab';
import SebaranNilai from './SebaranNilai';
import { susunGabungan } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import 'src/apps/kepala-sekolah/desain/kg.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import KakiDaftar from './KakiDaftar';
import { useBarisTampil } from './useBarisTampil';

const WARNA_STATUS = Object.freeze({ terperingkat: 'success', belum_cukup_data: 'warning', dikecualikan: 'grey.500' });

const SelStatus = ({ baris }) => (
  <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
    <ChipTema label={baris.statusLabel} warna={WARNA_STATUS[baris.status] ?? 'grey.500'} />
    {baris.keterangan && <Typography variant="caption" color="text.secondary">{baris.keterangan}</Typography>}
  </Box>
);
SelStatus.propTypes = { baris: PropTypes.object.isRequired };

const NilaiKomponen = ({ komponen }) => (
  <>
    <Typography variant="body2" fontWeight={komponen.berlaku ? 700 : 400} color={komponen.berlaku ? 'text.primary' : 'text.secondary'}>{komponen.teksNilai}</Typography>
    {komponen.rincian && <Typography variant="caption" color="text.secondary" display="block">{komponen.rincian}</Typography>}
  </>
);
NilaiKomponen.propTypes = { komponen: PropTypes.object.isRequired };

const NilaiGabungan = ({ gabungan }) => (
  <>
    <Typography variant="body2" fontWeight={600}>{gabungan.teks}</Typography>
    {gabungan.nilai !== null && <span className="kg-bar" aria-hidden="true"><i style={{ width: `${gabungan.nilai}%` }} /></span>}
    {gabungan.teksDipakai && <Typography variant="caption" color="text.secondary" display="block">{gabungan.teksDipakai}</Typography>}
  </>
);
NilaiGabungan.propTypes = { gabungan: PropTypes.object.isRequired };

const DaftarKartu = ({ baris, selalu = false }) => (
  <Box component="ul" sx={{ display: selalu ? 'grid' : { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
    {baris.map((b, urut) => (
      <Box component="li" key={`${b.nama}-${urut}`} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'baseline' }}>
          <Box>
            <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{b.nama}</Typography>
            {b.mapel && <Typography variant="caption" color="text.secondary" display="block">{b.mapel}</Typography>}
          </Box>
          <Typography variant="body2" sx={{ flexShrink: 0 }}>{`Peringkat: ${b.teksPeringkat}`}</Typography>
        </Box>
        <SelStatus baris={b} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="body2">Nilai gabungan</Typography>
          <Box sx={{ textAlign: 'right' }}><NilaiGabungan gabungan={b.gabungan} /></Box>
        </Box>
        {komponenTampil(b.komponen).map((k) => (
          <Box key={k.kunci} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
            <Typography variant="body2">{k.label}</Typography>
            <Box sx={{ textAlign: 'right' }}><NilaiKomponen komponen={k} /></Box>
          </Box>
        ))}
      </Box>
    ))}
  </Box>
);
DaftarKartu.propTypes = { baris: PropTypes.array.isRequired, selalu: PropTypes.bool };

// Warna bilah nilai gabungan seperti rancangan: 80 atau lebih biru, 70 sampai 79 kuning, di bawah 70 merah.
const nadaBilah = (nilai) => (nilai >= 80 ? '' : nilai >= 70 ? ' w' : ' r');

// Sel-sel dipanggil sebagai fungsi (bukan komponen) supaya markup tabel rancangan tetap satu pohon.
const selGuru = (b) => (
  <span className="who" role="cell">
    <span className="ph-av" aria-hidden="true">{inisialNama(b.nama)}</span>
    <span>
      <b title={b.nama}>{b.nama}</b>
      {b.status === 'terperingkat' ? b.mapel && <small>{b.mapel}</small> : <SelStatus baris={b} />}
    </span>
  </span>
);

const selGabungan = (g) => (
  <span className="gb" role="cell">
    {g.nilai === null ? <span className="kg-na">{g.teks}</span> : <b>{g.teks}</b>}
    {g.nilai !== null && <span className={`kg-bar${nadaBilah(g.nilai)}`} aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, g.nilai))}%` }} /></span>}
    {g.nilai !== null && g.teksDipakai && <small>{g.teksDipakai}</small>}
  </span>
);

const selKomponen = (k) => (
  <span className="cm" role="cell" key={k.kunci}>
    {k.berlaku ? <b>{k.teksNilai}</b> : <span className="kg-na">{k.teksNilai}</span>}
    {k.rincian && <small>{k.rincian}</small>}
  </span>
);

export const TabelPeringkat = ({ isi, onBuka }) => {
  const kolom = komponenTampil(isi.baris[0]?.komponen ?? []);
  return (
    <Box sx={{ display: { xs: 'none', md: 'block' }, maxWidth: '100%' }}>
      <div
        className="kg-t kg-t-rank"
        role="table"
        aria-label={`Peringkat guru menurut ${isi.labelKomponen}`}
        style={{ '--c': `36px minmax(190px,1.5fr) minmax(150px,1.1fr) repeat(${kolom.length},minmax(76px,.7fr))` }}
      >
        <div className="kg-h" role="row">
          <span role="columnheader">#</span>
          <span role="columnheader">Guru</span>
          <span role="columnheader">Nilai gabungan</span>
          {kolom.map((k) => <span className="cm" role="columnheader" key={k.kunci}>{k.label}</span>)}
        </div>
        {isi.baris.map((b, urut) => (
          <div
            className="kg-r"
            role="row"
            data-kgg=""
            tabIndex={0}
            key={`${b.nama}-${urut}`}
            onClick={() => onBuka?.(b)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onBuka?.(b); }}
          >
            <span className="rk" role="cell">{b.status === 'terperingkat' ? b.teksPeringkat : '-'}</span>
            {selGuru(b)}
            {selGabungan(b.gabungan)}
            {komponenTampil(b.komponen).map(selKomponen)}
          </div>
        ))}
      </div>
      <p className="kx-fo" style={{ marginTop: 12 }}>
        Nilai 0 sampai 100; pecahan di bawah nilai adalah pembilang per penyebut.
      </p>
    </Box>
  );
};
TabelPeringkat.propTypes = { isi: PropTypes.object.isRequired, onBuka: PropTypes.func };

export const PanelCara = ({ cara }) => {
  const [buka, setBuka] = useState(false);
  const idPanel = useId();
  return (
    <Box sx={{ mt: 2 }}>
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        aria-expanded={buka}
        aria-controls={idPanel}
        onClick={() => setBuka((n) => !n)}
      >
        {buka ? 'Sembunyikan cara menghitung' : 'Cara menghitung'}
      </Button>
      <Collapse in={buka} id={idPanel} role="region" aria-label="Cara menghitung peringkat">
        <Box sx={{ mt: 1.5, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: '8px', display: 'grid', gap: 1 }}>
          <Typography variant="body2">{cara.bobot}</Typography>
          <Typography variant="body2">{cara.ambang}</Typography>
          <Typography variant="body2">{cara.catatan}</Typography>
          {cara.umum && <Typography variant="body2">{cara.umum}</Typography>}
          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
            {cara.daftar.map((d) => (
              <Box key={d.kunci}>
                <Typography component="dt" variant="subtitle2" fontWeight={600}>{d.label}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>{d.teks}</Typography>
              </Box>
            ))}
          </Box>
          {cara.versi && <Typography variant="caption" color="text.secondary">{`Versi rumus: ${cara.versi}`}</Typography>}
        </Box>
      </Collapse>
    </Box>
  );
};
PanelCara.propTypes = { cara: PropTypes.object.isRequired };

/** Sepuluh baris dulu; klik baris membuka rincian guru dari data baris itu (tanpa panggilan tambahan). */
const Daftar = ({ isi }) => {
  const [rinci, setRinci] = useState(null);
  const kaki = useBarisTampil(isi.baris);
  return (
    <>
      <DaftarKartu baris={kaki.tampil} />
      <TabelPeringkat isi={{ ...isi, baris: kaki.tampil }} onBuka={setRinci} />
      <KakiDaftar {...kaki} />
      <Dialog open={Boolean(rinci)} onClose={() => setRinci(null)} maxWidth="xs" fullWidth aria-labelledby="kg-rinci">
        {rinci && (
          <Box sx={{ p: '24px' }}>
            <Box component="h2" id="kg-rinci" sx={{ m: 0, mb: 1.5, fontSize: '18px', fontWeight: 600 }}>{rinci.nama}</Box>
            <DaftarKartu baris={[rinci]} selalu />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button color="inherit" onClick={() => setRinci(null)}>Tutup</Button></Box>
          </Box>
        )}
      </Dialog>
    </>
  );
};
Daftar.propTypes = { isi: PropTypes.object.isRequired };

export const IsiPeringkat = ({
  isi, gabungan, halaman, memuat, onHalaman,
}) => (
  <>
    {isi.keadaan === 'ada' && gabungan && <SebaranNilai gabungan={gabungan} />}
    {isi.keadaan !== 'ada' && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_PERINGKAT[isi.keadaan]}</Alert>}
    {isi.keadaan === 'ada' && (
      <>
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          {`${isi.totalGuru} guru: ${isi.jumlahTerperingkat} terperingkat, ${isi.jumlahBelumCukup} data belum cukup, ${isi.jumlahDikecualikan} tidak diperingkat.`}
        </Typography>
        {isi.semuaBelumCukup && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_PERINGKAT.belum_cukup_semua}</Alert>}
        <Daftar isi={isi} />
      </>
    )}
    {/* Pengendali halaman tetap ada pada halaman kosong di luar jangkauan (jumlah guru turun): selalu ada jalan kembali. */}
    {isi.adaPengendaliHalaman && (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 2 }}>
        <Button variant="outlined" size="small" disabled={halaman <= 1 || memuat} onClick={() => onHalaman(halaman - 1)}>Sebelumnya</Button>
        <Typography variant="body2">{isi.teksHalaman}</Typography>
        <Button variant="outlined" size="small" disabled={!isi.adaHalamanBerikutnya || memuat} onClick={() => onHalaman(halaman + 1)}>Berikutnya</Button>
        {isi.keadaan === 'halaman_kosong' && (
          <Button variant="text" size="small" disabled={memuat} onClick={() => onHalaman(1)}>Ke halaman 1</Button>
        )}
      </Box>
    )}
  </>
);
IsiPeringkat.propTypes = {
  isi: PropTypes.object.isRequired, gabungan: PropTypes.object, halaman: PropTypes.number.isRequired, memuat: PropTypes.bool, onHalaman: PropTypes.func.isRequired,
};

const TabPeringkat = ({ userId, hariIni, rentang, jabatanKecil, onTampil }) => {
  const [komponen, setKomponen] = useState('gabungan');
  const [urutan, setUrutan] = useState('terbaik');
  const [halaman, setHalaman] = useState(1);
  const judulHasil = useRef(null);
  // Periode baru selalu mulai dari halaman 1; halaman lama bisa di luar jangkauannya.
  const kunciRentang = `${rentang.dari}|${rentang.sampai}`;
  const [rentangLalu, setRentangLalu] = useState(kunciRentang);
  if (rentangLalu !== kunciRentang) {
    setRentangLalu(kunciRentang);
    setHalaman(1);
  }
  // "Unduh" di kepala halaman mengikuti yang sedang tampil di sini.
  useEffect(() => { onTampil?.({ komponen, urutan, halaman }); }, [komponen, urutan, halaman, onTampil]);
  const masukan = {
    dari: rentang.dari, sampai: rentang.sampai, komponen, urutan, halaman, batas: BATAS_BARIS_PERINGKAT,
  };
  const kueri = useQuery(opsiPeringkat({
    klien: axiosInstance, userId, masukan, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);
  const terkunci = kueri.isFetching;


  return (
    <Box ref={wadah}>
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <KartuTab
        pesanTidakAktif={pesanRentangKinerja(rentang, hariIni)}
        judul="Peringkat guru"
        sub="Dihitung sampai kemarin. Hari berjalan baru ikut dihitung sesudah tercatat dan final."
        aksi={(
          <div className="kg-ctl">
            <Dropdown
              id="peringkat-komponen" label="Peringkat menurut" nonaktif={terkunci}
              teks={komponen === 'gabungan' ? 'Nilai gabungan' : komponenTampil(KOMPONEN_PERINGKAT).find((k) => k.nilai === komponen)?.label}
              opsi={komponenTampil(KOMPONEN_PERINGKAT).map((k) => ({ nilai: k.nilai, teks: k.nilai === 'gabungan' ? 'Nilai gabungan' : k.label, dipilih: k.nilai === komponen }))}
              onPilih={(v) => { setKomponen(komponenAman(v)); setHalaman(1); }}
              abaikanPilihUlang
            />
            <div className="kx-seg" role="group" aria-label="Urutan">
              {URUTAN_PERINGKAT.filter((u) => u.nilai !== 'nama').map((u) => (
                <button type="button" key={u.nilai} aria-pressed={urutan === u.nilai} disabled={terkunci} onClick={() => { setUrutan(urutanAman(u.nilai)); setHalaman(1); }}>{u.label}</button>
              ))}
            </div>
          </div>
        )}
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.peringkat}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        tinggiMuat={220}
        anak={(data, meta) => (
          <IsiPeringkat
            isi={susunPeringkat({ data, meta }, { komponen, jabatanKecil })}
            gabungan={susunGabungan(meta)}
            halaman={halaman}
            memuat={kueri.isFetching}
            onHalaman={setHalaman}
          />
        )}
      />
    </Box>
  );
};

TabPeringkat.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), hariIni: PropTypes.string.isRequired,
  rentang: PropTypes.object.isRequired, jabatanKecil: PropTypes.string, onTampil: PropTypes.func,
};

export default TabPeringkat;
