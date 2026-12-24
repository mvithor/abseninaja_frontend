import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, MenuItem, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { rekamSesi } from 'src/utils/cacheSesi';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';
import KolomIsian from '../komponen/KolomIsian';
import BilahSimpan from '../komponen/BilahSimpan';
import { kunciLad, pesanGalat } from '../api';
import { aksesDitolak } from '../galat';
import { muatUlangKelas } from '../nilai-aplikasi/api';
import { KEPASTIAN, kepastianSimpan, pesanSimpanGagal } from '../kepastian';
import { kunciRdm, simpanPengaturanRdm } from './api';
import Bagian from './Bagian';
import useTahanTutup from './useTahanTutup';
import {
  MAKS_KALIMAT, PILIHAN_REMEDIAL, PILIHAN_SUSUNAN, isianBerlaku, kunciLembar, namaMurid, nilaiServer,
  pakaiSemuaSaran, susunBadan, ubahIsian,
} from './aturan';

/** Keterangan isi satu lembar: siapa yang belum bernilai, yang sebagian, dan pembulatan. */
function ringkasLembar(l, petaMurid) {
  return [
    `${l.terisi} murid bernilai`,
    l.tanpa_nilai?.length ? `tanpa nilai: ${namaMurid(petaMurid, l.tanpa_nilai)}` : null,
    l.sebagian?.length ? `nilai TP belum lengkap: ${namaMurid(petaMurid, l.sebagian)}` : null,
    l.dibulatkan ? `${l.dibulatkan} nilai dibulatkan` : null,
  ].filter(Boolean).join('; ');
}

function KartuLembar({
  lembar, nilai, galat, petaMurid, kktpKelas, onUbah, sibuk,
}) {
  const w = warnaRingkasan(useTheme());
  const bab = lembar.jenis === 'BAB';
  const kunciKalimat = kunciLembar(lembar, 'ringkasan');
  const kunciKktp = kunciLembar(lembar, 'kktp');
  const nama = bab ? `Bab ${lembar.rumusan}` : `TP ${lembar.kode}`;
  const kalimat = nilai(kunciKalimat);
  const dasarId = `rdm-${lembar.jenis}-${lembar.id}`;
  return (
    <Box component="li" sx={{ listStyle: 'none', border: `1px solid ${w.garis}`, borderRadius: '7px', p: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
      <Typography component="h4" sx={{ fontSize: 15, fontWeight: 600, color: w.ink, m: 0 }}>
        {lembar.ke ? `Kolom ${lembar.ke}` : 'Tidak dikirim (belum ada nilai)'}
        {` · ${nama}`}
      </Typography>
      {!bab && (
        <Typography sx={{ fontSize: 14, color: w.sekunder, overflowWrap: 'anywhere' }}>
          {[lembar.bab, lembar.rumusan].filter(Boolean).join(': ')}
        </Typography>
      )}
      <Typography sx={{ fontSize: 13, color: w.sekunder, mb: 1.5 }}>{ringkasLembar(lembar, petaMurid)}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 140px' }, gap: 1.5, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0 }}>
          <KolomIsian
            id={`${dasarId}-kalimat`}
            label={`Kalimat rapor ${nama}`}
            value={kalimat}
            onChange={(e) => onUbah(kunciKalimat, e.target.value)}
            disabled={sibuk}
            galat={galat[kunciKalimat]}
            inputProps={{ maxLength: MAKS_KALIMAT }}
            bantuan={lembar.saran_ringkasan && kalimat !== lembar.saran_ringkasan ? `Saran: ${lembar.saran_ringkasan}` : undefined}
          />
          {lembar.saran_ringkasan && kalimat.trim() === '' && (
            <Button size="small" disabled={sibuk} onClick={() => onUbah(kunciKalimat, lembar.saran_ringkasan)} aria-label={`Pakai saran untuk ${nama}`}>
              Pakai saran
            </Button>
          )}
        </Box>
        {bab ? (
          <Typography sx={{ fontSize: 14, color: w.sekunder, pt: { md: 4 } }}>{`KKTP dipakai: ${lembar.kktp_dipakai}`}</Typography>
        ) : (
          <KolomIsian
            id={`${dasarId}-kktp`}
            label={`KKTP ${nama}`}
            value={nilai(kunciKktp)}
            onChange={(e) => onUbah(kunciKktp, e.target.value)}
            disabled={sibuk}
            galat={galat[kunciKktp]}
            inputMode="numeric"
            placeholder={String(kktpKelas ?? '')}
            bantuan={`Kosong berarti ${kktpKelas ?? 'KKTP kelas'}`}
          />
        )}
      </Box>
    </Box>
  );
}

KartuLembar.propTypes = {
  lembar: PropTypes.object.isRequired,
  nilai: PropTypes.func.isRequired,
  galat: PropTypes.object.isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  kktpKelas: PropTypes.number,
  onUbah: PropTypes.func.isRequired,
  sibuk: PropTypes.bool,
};

/** Bobot, remedial, susunan, serta kalimat rapor dan KKTP per TP atau bab. Tidak ada yang tersimpan diam-diam. */
export default function PengaturanRdm({
  kelasId, rdm, petaMurid, onKotor,
}) {
  const qc = useQueryClient();
  const [edit, setEdit] = useState({});
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const mengirim = useRef(false);

  const server = useMemo(() => nilaiServer(rdm), [rdm]);
  const berlaku = useMemo(() => isianBerlaku(edit, server), [edit, server]);
  const { badan, galat } = useMemo(() => susunBadan(edit, server), [edit, server]);
  const jumlahKotor = Object.keys(berlaku).length;
  const nilai = (k) => berlaku[k] ?? server[k] ?? '';
  const ubah = (k, v) => setEdit((lama) => ubahIsian(lama, server, k, v));
  // Data server baru: draf yang tidak berlaku lagi dibuang dari state, supaya tidak muncul kembali kemudian.
  useEffect(() => {
    setEdit((lama) => {
      const sisa = isianBerlaku(lama, server);
      return Object.keys(sisa).length === Object.keys(lama).length ? lama : sisa;
    });
  }, [server]);

  useTahanTutup(jumlahKotor > 0);
  useEffect(() => { onKotor(jumlahKotor); }, [jumlahKotor, onKotor]);
  useEffect(() => () => onKotor(0), [onKotor]);

  const simpan = async () => {
    if (mengirim.current || Object.keys(galat).length > 0) return;
    // Isian yang hanya beda spasi: tidak ada yang perlu dikirim.
    if (Object.keys(badan).length === 0) { setEdit({}); return; }
    mengirim.current = true;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    const kunci = kunciRdm(kelasId);
    try {
      const jawaban = await simpanPengaturanRdm(kelasId, badan, masihSah);
      if (!masihSah()) return;
      // Jawabannya sama dengan GET /rdm. Bacaan lama yang masih terbang dibatalkan dulu supaya tidak menimpanya.
      await qc.cancelQueries({ queryKey: kunci });
      if (!masihSah()) return;
      qc.setQueryData(kunci, jawaban);
      // KKTP per TP ikut dipakai analisis: data kelas, evaluasi, dan ringkasan yang tersimpan sudah usang.
      if (badan.tp?.some((t) => 'kktp' in t)) qc.invalidateQueries({ queryKey: kunciLad.daftarKelas });
      setEdit({});
      setPesan({ jenis: 'success', teks: 'Pengaturan rapor disimpan.' });
    } catch (error) {
      if (!masihSah()) return;
      setPesan(pesanSimpanGagal(error, { teksPasti: pesanGalat(error, 'Pengaturan belum tersimpan. Coba lagi.'), objek: 'pengaturan' }));
      if (aksesDitolak(error)) muatUlangKelas(qc, kelasId);
      else if (kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI) qc.invalidateQueries({ queryKey: kunci });
    } finally {
      mengirim.current = false;
      setSibuk(false);
    }
  };

  const lembar = rdm.lembar ?? [];
  const adaSaran = lembar.some((l) => l.saran_ringkasan && nilai(kunciLembar(l, 'ringkasan')).trim() === '');
  const saranBobot = rdm.saran_bobot;
  const bobotKosong = nilai('sumatif') === '' && nilai('sas') === '';
  const remedial = PILIHAN_REMEDIAL.find((p) => p.nilai === nilai('remedial'));

  return (
    <Bagian judul="Pengaturan rapor" keterangan="Bobot dipakai untuk perkiraan nilai rapor. Di RDM, bobot tetap diisi sendiri.">
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' }, gap: 1.5, alignItems: 'start' }}>
        <KolomIsian
          id="rdm-bobot-sumatif"
          label="Bobot Sumatif"
          value={nilai('sumatif')}
          onChange={(e) => ubah('sumatif', e.target.value)}
          disabled={sibuk}
          galat={galat.sumatif}
          inputMode="numeric"
        />
        <KolomIsian
          id="rdm-bobot-sas"
          label="Bobot SAS"
          value={nilai('sas')}
          onChange={(e) => ubah('sas', e.target.value)}
          disabled={sibuk}
          galat={galat.sas}
          inputMode="numeric"
        />
        <KolomIsian
          id="rdm-remedial"
          label="Nilai remedial"
          pilih
          value={nilai('remedial')}
          onChange={(e) => ubah('remedial', e.target.value)}
          disabled={sibuk}
          bantuan={remedial?.bantuan}
          sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}
        >
          {PILIHAN_REMEDIAL.map((p) => <MenuItem key={p.nilai} value={p.nilai}>{p.label}</MenuItem>)}
        </KolomIsian>
        <KolomIsian
          id="rdm-susunan"
          label="Susunan kolom"
          pilih
          value={nilai('susunan')}
          onChange={(e) => ubah('susunan', e.target.value)}
          disabled={sibuk}
          bantuan={berlaku.susunan ? 'Simpan dulu untuk melihat daftar kolom yang baru.' : 'RDM menerima paling banyak 15 kolom.'}
          sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}
        >
          {PILIHAN_SUSUNAN.map((p) => <MenuItem key={p.nilai} value={p.nilai}>{p.label}</MenuItem>)}
        </KolomIsian>
      </Box>
      {saranBobot && bobotKosong && (
        <Box>
          <Button
            variant="outlined"
            disabled={sibuk}
            onClick={() => setEdit((lama) => ubahIsian(ubahIsian(lama, server, 'sumatif', String(saranBobot.sumatif)), server, 'sas', String(saranBobot.sas)))}
          >
            {`Pakai bobot kelas lain: ${saranBobot.sumatif} dan ${saranBobot.sas}`}
          </Button>
        </Box>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography sx={{ fontSize: 14, maxWidth: '70ch' }}>
          RDM mencetak kalimat sebagai &quot;Menunjukkan penguasaan yang baik dalam ...&quot;. Tulis sebagai frasa berhuruf kecil di depan.
          Analisis memakai KKTP TP bila diisi, selain itu KKTP kelas.
        </Typography>
        <Button variant="outlined" disabled={!adaSaran || sibuk} onClick={() => setEdit((lama) => pakaiSemuaSaran(lama, server, lembar))}>
          Pakai semua saran
        </Button>
      </Box>
      {lembar.length > 0 && (
        <Box component="ul" sx={{ m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {lembar.map((l) => (
            <KartuLembar
              key={`${l.jenis}-${l.id}`}
              lembar={l}
              nilai={nilai}
              galat={galat}
              petaMurid={petaMurid}
              kktpKelas={rdm.kelas?.kktp}
              onUbah={ubah}
              sibuk={sibuk}
            />
          ))}
        </Box>
      )}
      {pesan && <AlertOtomatis severity={pesan.jenis} pemicu={pesan} tombolTutup onTutup={() => setPesan(null)}>{pesan.teks}</AlertOtomatis>}
      <BilahSimpan
        jumlahKotor={jumlahKotor}
        sibuk={sibuk}
        adaGalat={Object.keys(galat).length > 0}
        onBuang={() => { setEdit({}); setPesan(null); }}
        onSimpan={simpan}
        labelSimpan="Simpan pengaturan"
        labelSel="isian"
      />
    </Bagian>
  );
}

PengaturanRdm.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  rdm: PropTypes.object.isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  onKotor: PropTypes.func.isRequired,
};
