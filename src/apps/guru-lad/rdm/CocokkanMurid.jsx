import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Checkbox, Chip, FormControlLabel, MenuItem, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';
import KolomIsian from '../komponen/KolomIsian';
import {
  ALASAN, KEADAAN, perluDipilih, tindakanBaris,
} from './berkas';

const nisnTeks = (nisn) => (nisn ? `NISN ${nisn}` : 'NISN kosong');
const angka = (v) => (v === null || v === undefined ? 'kosong' : v);

/** Jawaban server untuk baris ini sudah mencerminkan pilihan guru. */
const sudahDiterapkan = (b, pilihan) => (pilihan[b.kunci] === null
  ? b.keadaan === 'DILEWATI'
  : b.keadaan === 'DIKONFIRMASI' && b.siswa_id === pilihan[b.kunci]);

function Kolom({ judul, children }) {
  const w = warnaRingkasan(useTheme());
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: w.sekunder }}>{judul}</Typography>
      {children}
    </Box>
  );
}
Kolom.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

const Nama = ({ nama, nisn }) => (
  <>
    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: 'anywhere' }}>{nama}</Typography>
    <Typography sx={{ fontSize: 13 }}>{nisnTeks(nisn)}</Typography>
  </>
);
Nama.propTypes = { nama: PropTypes.string, nisn: PropTypes.string };

/** Nilai yang akan ditulis ke baris ini, hanya untuk jenis berkas yang diunggah. */
function NilaiBaris({ baris, adaSumatif, adaSas }) {
  const p = baris.perkiraan;
  const butir = [
    ...(adaSumatif ? (baris.nilai ?? []).map((v, i) => [`Kolom ${i + 1}`, v]) : []),
    ...(adaSas ? [['SAS', baris.sas]] : []),
  ];
  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}>
        {butir.map(([label, v]) => (
          <Typography key={label} component="span" sx={{ fontSize: 14, whiteSpace: 'nowrap', color: v === null || v === undefined ? 'error.main' : 'inherit' }}>
            {`${label}: `}<b>{angka(v)}</b>
          </Typography>
        ))}
      </Box>
      {adaSumatif && p && (
        <Box component="details" sx={{ mt: 0.5 }}>
          <Box component="summary" sx={{ cursor: 'pointer', fontSize: 13 }}>
            {p.rapor === null || p.rapor === undefined ? `Rerata ${angka(p.rerata)}` : `Perkiraan rapor ${p.rapor} (rerata ${angka(p.rerata)})`}
          </Box>
          {p.capaian && <Typography sx={{ fontSize: 13 }}>{p.capaian}</Typography>}
          {p.bimbingan && <Typography sx={{ fontSize: 13 }}>{p.bimbingan}</Typography>}
        </Box>
      )}
    </>
  );
}
NilaiBaris.propTypes = { baris: PropTypes.object.isRequired, adaSumatif: PropTypes.bool, adaSas: PropTypes.bool };

function BarisMurid({
  baris, belum, pilihan, petaMurid, adaSumatif, adaSas, sibuk, kabar, onPilih, onUbah,
}) {
  const w = warnaRingkasan(useTheme());
  const dipilih = baris.kunci in pilihan;
  const menunggu = dipilih && !sudahDiterapkan(baris, pilihan);
  const tindakan = tindakanBaris(baris, belum, pilihan);
  const rupa = KEADAAN[baris.keadaan] ?? KEADAAN.TIDAK_ADA;
  const namaDipilih = dipilih && pilihan[baris.kunci] !== null ? petaMurid.get(pilihan[baris.kunci]) : null;
  const dilewati = dipilih ? pilihan[baris.kunci] === null : baris.keadaan === 'DILEWATI';
  const id = `rdm-baris-${baris.kunci}`;
  // Templat Sumatif dan SAS sering menaruh murid di baris yang sama: nomornya cukup ditulis sekali.
  const nomor = [...new Set(baris.baris ?? [])].join(' dan ');
  return (
    <Box component="li" aria-labelledby={id} sx={{ listStyle: 'none', border: `1px solid ${w.garis}`, borderRadius: '7px', p: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography id={id} sx={{ fontSize: 13, color: w.sekunder }}>{`Baris ${nomor}: ${baris.nama_rdm}`}</Typography>
        <Chip size="small" variant="outlined" color={menunggu ? 'default' : rupa.warna} label={menunggu ? 'Menunggu diperiksa' : rupa.label} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
        <Kolom judul="Di RDM"><Nama nama={baris.nama_rdm} nisn={baris.nisn_rdm} /></Kolom>
        <Kolom judul={!menunggu && baris.keadaan === 'PERLU_KONFIRMASI' ? 'Usulan di Abseninaja' : 'Di Abseninaja'}>
          {menunggu && (namaDipilih
            ? <Nama nama={namaDipilih.nama} nisn={namaDipilih.nisn} />
            : <Typography sx={{ fontSize: 14 }}>Baris ini dilewati.</Typography>)}
          {!menunggu && (baris.siswa_id && !dilewati
            ? <Nama nama={baris.nama} nisn={baris.nisn} />
            : <Typography sx={{ fontSize: 14 }}>{dilewati ? 'Baris ini dilewati.' : 'Belum ada murid yang dipilih.'}</Typography>)}
        </Kolom>
        {/* Nilai hanya ditampilkan di samping nama yang dipakai server untuk menghitungnya. */}
        <Kolom judul={baris.keadaan === 'PERLU_KONFIRMASI' && !dipilih ? 'Nilai usulan' : 'Nilai yang akan ditulis'}>
          {!menunggu && baris.siswa_id && !dilewati
            ? <NilaiBaris baris={baris} adaSumatif={adaSumatif} adaSas={adaSas} />
            : <Typography sx={{ fontSize: 14 }}>{menunggu && namaDipilih ? 'Tampil sesudah diperiksa.' : 'Tidak diisi.'}</Typography>}
        </Kolom>
      </Box>
      {baris.alasan && !dipilih && <Typography sx={{ mt: 1, fontSize: 13 }}>{ALASAN[baris.alasan] ?? ''}</Typography>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'flex-end', mt: dipilih || tindakan.lewati ? 1.5 : 0 }}>
        {tindakan.setuju !== null && (
          <Button variant="contained" disabled={sibuk} onClick={() => onPilih(baris.kunci, tindakan.setuju)} aria-label={`Setuju: ${baris.nama_rdm} adalah ${baris.nama}`}>
            Setuju, murid yang sama
          </Button>
        )}
        {tindakan.daftar.length > 0 && (
          <KolomIsian
            id={`${id}-pilih`}
            label="Atau pilih murid lain"
            // Ada satu pilihan per baris: baris yang dimaksud disebut, juga bagi pembaca layar (aria-describedby).
            bantuan={`Untuk baris ${nomor}.`}
            pilih
            value=""
            disabled={sibuk}
            onChange={(e) => { if (e.target.value !== '') onPilih(baris.kunci, Number(e.target.value)); }}
            sx={{ flex: '1 1 240px', maxWidth: 420 }}
          >
            <MenuItem value="" disabled>Pilih murid</MenuItem>
            {tindakan.daftar.map((idMurid) => {
              const m = petaMurid.get(idMurid);
              return <MenuItem key={idMurid} value={idMurid}>{`${m?.nama ?? idMurid} (${nisnTeks(m?.nisn)})`}</MenuItem>;
            })}
          </KolomIsian>
        )}
        {tindakan.lewati && (
          <Button variant="outlined" color="inherit" disabled={sibuk} onClick={() => onPilih(baris.kunci, null)} aria-label={`Lewati baris ${baris.nama_rdm}`}>
            Lewati baris ini
          </Button>
        )}
        {dipilih && (
          <Button variant="outlined" color="inherit" disabled={sibuk} onClick={() => onUbah(baris.kunci)} aria-label={`Ubah pilihan untuk ${baris.nama_rdm}`}>
            Ubah pilihan
          </Button>
        )}
      </Box>
      {kabar && <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>{kabar}</Box>}
    </Box>
  );
}
BarisMurid.propTypes = {
  baris: PropTypes.object.isRequired,
  belum: PropTypes.array,
  pilihan: PropTypes.object.isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  adaSumatif: PropTypes.bool,
  adaSas: PropTypes.bool,
  sibuk: PropTypes.bool,
  kabar: PropTypes.node,
  onPilih: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
};

/**
 * Pencocokan murid per baris templat, urut seperti di berkas. Tidak ada yang dipilih tanpa tindakan guru.
 * `kabar` (status atau galat pemeriksaan) menempel pada kartu baris `kabarDi`; bila kartunya tidak tampil, di atas daftar.
 */
export default function CocokkanMurid({
  pratinjau, kabar, kabarDi, ...sisa
}) {
  const [hanyaPerlu, setHanyaPerlu] = useState(false);
  const semua = pratinjau.murid ?? [];
  const perlu = semua.filter((b) => perluDipilih(b, sisa.pilihan));
  const tampil = hanyaPerlu ? perlu : semua;
  const jenis = new Set((pratinjau.berkas ?? []).map((b) => b.jenis));
  const diKartu = tampil.some((b) => b.kunci === kabarDi);
  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography role="status" sx={{ fontSize: 14, fontWeight: 600 }}>
          {`${semua.length} baris di templat, ${perlu.length} perlu dipilih.`}
        </Typography>
        <FormControlLabel
          control={<Checkbox checked={hanyaPerlu} onChange={(e) => setHanyaPerlu(e.target.checked)} />}
          label="Tampilkan yang perlu dipilih saja"
        />
      </Box>
      {!diKartu && kabar}
      <Box component="ul" sx={{ m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {tampil.map((b) => (
          <BarisMurid
            key={b.kunci}
            baris={b}
            belum={pratinjau.murid_belum_berpasangan}
            adaSumatif={jenis.has('SUMATIF')}
            adaSas={jenis.has('SAS')}
            kabar={b.kunci === kabarDi ? kabar : null}
            {...sisa}
          />
        ))}
      </Box>
    </>
  );
}

CocokkanMurid.propTypes = {
  pratinjau: PropTypes.object.isRequired,
  pilihan: PropTypes.object.isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  sibuk: PropTypes.bool,
  kabar: PropTypes.node,
  kabarDi: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
};
