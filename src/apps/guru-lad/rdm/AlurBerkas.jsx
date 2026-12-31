import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, Typography,
} from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import { rekamSesi } from 'src/utils/cacheSesi';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { aksesDitolak } from '../galat';
import { isiRdm, pratinjauRdm } from './api';
import {
  NAMA_JENIS, butirSetuju, halanganUnduh, lengkapiPeta, pesanBerkas, susunKonfirmasi, tambahBerkas, tandaPilihan,
} from './berkas';
import { namaMurid } from './aturan';
import Bagian from './Bagian';
import DaftarMasalah from './DaftarMasalah';
import PemilihBerkas from './PemilihBerkas';
import CocokkanMurid from './CocokkanMurid';
import Bandingkan from './Bandingkan';

/** Jeda sesudah pilihan murid terakhir sebelum templat diperiksa ulang, supaya beberapa klik menjadi satu kiriman. */
const JEDA_PERIKSA_MS = 1200;

const petunjukUnggah = (jumlahKolom) => [
  'Isi bobot di RDM lebih dulu. Tanpa bobot, nilai rapor di RDM tidak terhitung.',
  'Unggah berkas Sumatif di menu Sumatif dan berkas SAS di menu SAS. Jangan membuka atau menyimpan ulang berkasnya.',
  `Tunggu sampai tanda centang muncul, lalu pastikan kolom ${jumlahKolom > 1 ? `1 sampai ${jumlahKolom}` : '1'} terisi di tabel.`,
  'Untuk SAS, tekan Simpan sesudah nilainya muncul.',
  'Nilai yang sudah diketik di RDM pada nomor yang sama akan tertimpa.',
  'Sudah menekan Kirim di RDM? Tekan Batal Kirim dulu. Bila tidak bisa, minta wali kelas membuka kuncinya.',
  'Ingin mengosongkan nilai yang sudah ada di RDM? Ubah langsung di RDM, jangan lewat berkas.',
  'Sesudah berkas masuk ke RDM, periksa hasilnya lewat langkah 5, Bandingkan.',
];

/**
 * Langkah 2 sampai 5. Templat hanya dipegang di memori. Berkas terisi hanya bisa diunduh dari pratinjau terakhir:
 * pilihan murid atau data nilai yang berubah membuat pratinjau usang, lalu templat diperiksa ulang.
 */
export default function AlurBerkas({
  kelasId, rdm, dasar, bacaan, petaMurid, adaDraf, menyegarkan, tahan, onUsang, onMengisi,
}) {
  const [berkas, setBerkas] = useState([]);
  const [pesanPilih, setPesanPilih] = useState('');
  const [pilihan, setPilihan] = useState({});
  const [hasil, setHasil] = useState(null); // { data, tanda, dasar }
  const [sibuk, setSibuk] = useState(null); // 'periksa' atau 'isi'
  const [status, setStatus] = useState('');
  const [galat, setGalat] = useState(''); // pemeriksaan templat; menghentikan periksa ulang otomatis
  const [galatUnduh, setGalatUnduh] = useState('');
  const [catatan, setCatatan] = useState(null); // { teks, diperiksa }: mengapa unduhan batal
  const [barisTerakhir, setBarisTerakhir] = useState(null); // baris yang terakhir diubah guru
  const [centang, setCentang] = useState(() => new Set());
  const [diunduh, setDiunduh] = useState(false);
  const berjalan = useRef(false);
  // Naik setiap kali berkas diganti: jawaban untuk berkas lama dibuang.
  const generasi = useRef(0);
  const terpasang = useRef(true);
  const pengontrol = useRef(null);
  // Pengisian berkas yang sedang berjalan ({ dasar, gugur }) dan keadaan terkini untuk membandingkannya.
  const isian = useRef(null);
  const kini = useRef(null);
  kini.current = { dasar, menyegarkan, tahan };
  // Halaman ditinggalkan: kiriman yang berjalan dibatalkan, termasuk yang sedang menunggu dikirim ulang.
  useEffect(() => {
    terpasang.current = true;
    return () => {
      terpasang.current = false;
      pengontrol.current?.abort();
    };
  }, []);

  const tanda = tandaPilihan(pilihan);
  const usang = !hasil || hasil.tanda !== tanda || hasil.dasar !== dasar;
  const pratinjau = hasil?.data;
  const peta = useMemo(() => lengkapiPeta(petaMurid, pratinjau), [petaMurid, pratinjau]);

  const ganti = (daftar) => {
    generasi.current += 1;
    setBerkas(daftar);
    setPilihan({});
    setHasil(null);
    setCentang(new Set());
    setDiunduh(false);
    setGalat('');
    setGalatUnduh('');
    setCatatan(null);
    setStatus('');
    setBarisTerakhir(null);
  };
  const tambah = (baru) => {
    const hasilPilih = tambahBerkas(berkas, baru);
    setPesanPilih(hasilPilih.valid ? '' : hasilPilih.pesan);
    if (hasilPilih.valid && hasilPilih.daftar !== berkas) ganti(hasilPilih.daftar);
  };

  /** Satu kiriman pada satu waktu. `terima` hanya dipanggil bila berkas dan sesi akunnya masih sama. */
  const kirim = async (jenis, permintaan, terima, tolak) => {
    if (berjalan.current) return;
    berjalan.current = true;
    const milik = generasi.current;
    const masihSah = rekamSesi();
    const sah = () => terpasang.current && masihSah() && generasi.current === milik;
    const kendali = new AbortController();
    pengontrol.current = kendali;
    setSibuk(jenis);
    setGalat('');
    setGalatUnduh('');
    try {
      const jawaban = await permintaan({
        signal: kendali.signal,
        onStatus: (s) => { if (sah()) setStatus(s.tahap === 'menunggu_ulang' ? s.pesan : ''); },
      });
      if (sah()) terima(jawaban);
    } catch (error) {
      if (sah() && !error.infoUnggah?.dibatalkan) tolak(error);
    } finally {
      berjalan.current = false;
      setSibuk(null);
      setStatus('');
    }
  };

  /** Akses dicabut atau kelas terputus: pratinjau berisi data murid dibuang, lalu keadaan rapor dibaca ulang. */
  const buangBilaDitolak = (error) => {
    if (!aksesDitolak(error)) return;
    setHasil(null);
    setDiunduh(false);
    onUsang();
  };

  const periksa = () => {
    // Selama nilai dari aplikasi diperbarui, pratinjau akan membaca salinan yang belum tentu lengkap.
    if (menyegarkan) return undefined;
    const dikirim = { tanda, dasar };
    const baris = barisTerakhir;
    const konfirmasi = susunKonfirmasi(pilihan);
    return kirim(
      'periksa',
      (opsi) => pratinjauRdm(kelasId, berkas, konfirmasi, opsi),
      (data) => {
        setHasil({ ...dikirim, data });
        // Kabar pemeriksaan berikutnya tidak lagi menempel pada baris dari perubahan yang sudah diperiksa.
        setBarisTerakhir((lama) => (lama === baris ? null : lama));
        // Penjelasan unduhan yang batal bertahan selama pemeriksaan ulangnya sendiri, tidak sampai perubahan berikutnya.
        setCatatan((lama) => (lama && !lama.diperiksa ? { ...lama, diperiksa: true } : null));
      },
      (error) => {
        setCatatan(null);
        buangBilaDitolak(error);
        if (error.response?.data?.kode === 'KONFIRMASI_TIDAK_SAH') {
          setPilihan({});
          setHasil(null);
          setGalat('Pilihan murid tidak lagi sesuai dengan templat, jadi dikosongkan. Periksa templat lagi.');
          return;
        }
        setGalat(pesanBerkas(error, 'Templat belum dapat diperiksa. Coba lagi.', berkas.map((f) => f.name)));
      },
    );
  };

  const periksaUlang = () => {
    setCatatan(null);
    return periksa();
  };

  // Sesudah pemeriksaan pertama, setiap perubahan pilihan atau nilai memeriksa ulang sendiri. Gagal: menunggu guru.
  useEffect(() => {
    if (!hasil || !usang || sibuk || galat || menyegarkan) return undefined;
    const t = setTimeout(periksa, JEDA_PERIKSA_MS);
    return () => clearTimeout(t);
    // `periksa` baru tiap render; yang menentukan adalah isi pilihan dan datanya.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasil, usang, sibuk, galat, tanda, dasar, menyegarkan]);

  /** Nilai berubah atau sedang diperbarui sejak pengisian dimulai: berkasnya tidak boleh dipakai. */
  const berubahSejak = (ini) => kini.current.dasar !== ini.dasar || Boolean(kini.current.menyegarkan) || Boolean(kini.current.tahan);
  const gugurkan = (ini) => {
    ini.gugur = true;
    setCatatan({ teks: 'Nilai diperbarui selagi berkas diisi, jadi berkas tidak diunduh. Templat diperiksa ulang.', diperiksa: false });
    setHasil((lama) => lama && { ...lama, tanda: null });
  };
  // Membatalkan kiriman, termasuk yang sedang menunggu dikirim ulang karena server sibuk.
  useEffect(() => {
    const ini = isian.current;
    if (sibuk !== 'isi' || !berjalan.current || !ini || ini.gugur || !berubahSejak(ini)) return;
    pengontrol.current?.abort();
    gugurkan(ini);
  }, [sibuk, dasar, menyegarkan, tahan]);

  // Selama mengisi, penyegaran dari halaman induk dimatikan.
  useEffect(() => { onMengisi?.(sibuk === 'isi'); }, [sibuk, onMengisi]);
  useEffect(() => () => onMengisi?.(false), [onMengisi]);

  const unduh = (indeks) => {
    if (berjalan.current) return undefined;
    const ini = { dasar, gugur: false };
    isian.current = ini;
    const info = pratinjau.berkas.find((b) => b.indeks === indeks);
    const file = berkas[indeks];
    const setuju = butirSetuju(pratinjau).filter((b) => centang.has(b.kunci)).map((b) => b.kode);
    setCatatan(null);
    return kirim(
      'isi',
      (opsi) => isiRdm(kelasId, {
        berkas: file, konfirmasi: susunKonfirmasi(pilihan), sidik: info.sidik, setuju,
      }, opsi),
      (blob) => {
        // Jawaban bisa tiba sebelum efek pembatalan sempat berjalan.
        if (ini.gugur || berubahSejak(ini)) { gugurkan(ini); return; }
        // Nama sama dengan berkas yang diunggah, supaya guru mengenalinya saat mengunggah ke RDM.
        picuUnduhBlob(blob, file.name);
        setDiunduh(true);
      },
      (error) => {
        if (ini.gugur) return;
        const data = error.response?.data;
        const pesan = pesanBerkas(error, 'Berkas belum dapat diisi. Coba lagi.', [file.name]);
        if (['PRATINJAU_USANG', 'BELUM_SIAP', 'BELUM_DISETUJUI'].includes(data?.kode)) {
          // Yang dilihat guru sudah tidak berlaku: baca ulang nilai, lalu periksa templat lagi.
          setCatatan({ teks: `${pesan} Templat diperiksa ulang.`, diperiksa: false });
          setHasil((lama) => lama && { ...lama, tanda: null });
          onUsang();
          return;
        }
        setGalatUnduh(pesan);
        buangBilaDitolak(error);
      },
    );
  };

  /** Keputusan baru atas satu baris: pesan lama gugur, dan pemeriksaan ulang berjalan lagi. */
  const sesudahMemilih = (kunci) => {
    setGalat('');
    setGalatUnduh('');
    setCatatan(null);
    setDiunduh(false);
    setBarisTerakhir(kunci);
  };
  const pilih = (kunci, siswaId) => { sesudahMemilih(kunci); setPilihan((p) => ({ ...p, [kunci]: siswaId })); };
  const ubah = (kunci) => {
    sesudahMemilih(kunci);
    setPilihan((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== kunci)));
  };
  const centangkan = (kunci, nyala) => setCentang((lama) => {
    const baru = new Set(lama);
    if (nyala) baru.add(kunci); else baru.delete(kunci);
    return baru;
  });

  const halangan = tahan || halanganUnduh({
    pratinjau, usang, adaDraf, centang, gagal: Boolean(galat),
  });
  // Diulang di langkah 3 dan 4: langkah 2 bisa berada beberapa layar di atas tempat guru sedang bekerja.
  // `role="note"` supaya pembaca layar tidak mengumumkan pesan yang sama tiga kali.
  const tunggu = sibuk === 'periksa' ? status : '';
  const kabarPeriksa = (galat || tunggu) ? (
    <>
      {tunggu && <Alert severity="info" role="note">{tunggu}</Alert>}
      {galat && (
        <Alert severity="error" role="note" action={<Button color="inherit" size="small" onClick={periksaUlang}>Periksa lagi</Button>}>
          {galat}
        </Alert>
      )}
    </>
  ) : null;
  const jumlahKolom = (rdm.lembar ?? []).filter((l) => l.ke).length;
  const semester = `${rdm.kelas?.semester ?? ''} ${rdm.kelas?.tahun_ajaran ?? ''}`.trim();

  return (
    <>
      <Bagian judul="2. Unggah templat" keterangan="Templat Sumatif dan SAS kosong dari RDM. Boleh salah satu dulu.">
        <Alert severity="info" icon={false}>
          <Typography sx={{ fontSize: 14 }}>Unduh templat baru dari RDM, jangan memakai yang lama.</Typography>
          <Typography sx={{ fontSize: 14 }}>{`Pastikan RDM sedang di semester ${semester}.`}</Typography>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Jangan membuka kunci, mengurutkan, atau memindah baris templat.</Typography>
        </Alert>
        <PemilihBerkas
          label="Pilih templat (.xlsx)"
          daftar={berkas}
          onTambah={tambah}
          onHapus={(nama) => { setPesanPilih(''); ganti(berkas.filter((f) => f.name !== nama)); }}
          disabled={Boolean(sibuk)}
        />
        {pesanPilih && <Alert severity="warning">{pesanPilih}</Alert>}
        <Box>
          <Button variant="contained" disabled={berkas.length === 0 || Boolean(sibuk) || menyegarkan || (!usang && !galat && !galatUnduh)} onClick={periksaUlang}>
            {hasil ? 'Periksa lagi' : 'Periksa templat'}
          </Button>
        </Box>
        {sibuk === 'periksa' && (
          <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CircularProgress size={18} />
            <Typography sx={{ fontSize: 14 }}>Memeriksa templat...</Typography>
          </Box>
        )}
        {sibuk !== 'isi' && status && <Alert severity="info">{status}</Alert>}
        {galat && <Alert severity="error">{galat}</Alert>}
        {(pratinjau?.berkas ?? []).map((b) => (
          <Alert key={b.indeks} severity={b.kelas_sama === false || b.mapel_sama === false ? 'warning' : 'success'} icon={false}>
            <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
              {`${berkas[b.indeks]?.name}: templat ${NAMA_JENIS[b.jenis] ?? b.jenis}, kelas ${b.kelas_rdm}, mapel ${b.mapel_rdm}, ${b.jumlah_murid} murid.`}
            </Typography>
            {b.mapel_sama === false && (
              <Typography sx={{ fontSize: 14 }}>{`Mapel di templat ${b.mapel_rdm}, sedangkan mapel kelas ini ${rdm.kelas?.mapel}.`}</Typography>
            )}
          </Alert>
        ))}
      </Bagian>

      {pratinjau?.murid && (
        <Bagian judul="3. Cocokkan murid" keterangan="Periksa nama di RDM, nama di Abseninaja, NISN, dan nilai yang akan ditulis.">
          {usang && !sibuk && <Alert severity="info">Ada perubahan yang belum diperiksa. Tampilan di bawah berasal dari pemeriksaan sebelumnya.</Alert>}
          <DaftarMasalah masalah={pratinjau.masalah} petaMurid={peta} />
          <CocokkanMurid
            pratinjau={pratinjau}
            pilihan={pilihan}
            petaMurid={peta}
            sibuk={sibuk === 'isi'}
            kabar={kabarPeriksa}
            kabarDi={barisTerakhir}
            onPilih={pilih}
            onUbah={ubah}
          />
        </Bagian>
      )}

      {pratinjau?.murid && (
        <Bagian judul="4. Unduh berkas terisi" keterangan="Berkas diberi nama yang sama dengan templat yang diunggah.">
          {butirSetuju(pratinjau).map((b) => (
            <FormControlLabel
              key={b.kunci}
              sx={{ alignItems: 'flex-start', m: 0, '& .MuiCheckbox-root': { pt: 0 } }}
              control={<Checkbox checked={centang.has(b.kunci)} onChange={(e) => centangkan(b.kunci, e.target.checked)} />}
              label={`Saya tahu: ${b.pesan}${b.siswaIds.length ? ` (${namaMurid(peta, b.siswaIds)})` : ''}`}
            />
          ))}
          {halangan && <Alert severity="warning">{halangan}</Alert>}
          {kabarPeriksa}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            {(pratinjau.berkas ?? []).map((b) => (
              <Button
                key={b.indeks}
                variant="contained"
                startIcon={<IconDownload size={18} />}
                disabled={Boolean(halangan) || Boolean(sibuk)}
                onClick={() => unduh(b.indeks)}
              >
                {`Unduh berkas ${NAMA_JENIS[b.jenis] ?? b.jenis} terisi`}
              </Button>
            ))}
          </Box>
          {sibuk === 'isi' && <Typography role="status" sx={{ fontSize: 14 }}>Mengisi berkas...</Typography>}
          {sibuk === 'isi' && status && <Alert severity="info">{status}</Alert>}
          {catatan && <Alert severity="warning">{catatan.teks}</Alert>}
          {galatUnduh && <Alert severity="error">{galatUnduh}</Alert>}
          {diunduh && (
            <Alert severity="success" icon={false}>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Berkas sudah diunduh. Langkah berikutnya di RDM:</Typography>
              <Box component="ol" sx={{ m: 0, mt: 0.5, pl: 2.5, borderRadius: 0 }}>
                {petunjukUnggah(jumlahKolom).map((t) => <Typography component="li" key={t} sx={{ fontSize: 14, lineHeight: 1.6 }}>{t}</Typography>)}
              </Box>
            </Alert>
          )}
        </Bagian>
      )}

      <Bandingkan kelasId={kelasId} konfirmasi={susunKonfirmasi(pilihan)} dasar={dasar} bacaan={bacaan} petaMurid={peta} onDitolak={onUsang} />
    </>
  );
}

AlurBerkas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  rdm: PropTypes.object.isRequired,
  /** Identitasnya berubah bila nilai atau pengaturan di server dibaca ulang dan berbeda. */
  dasar: PropTypes.any.isRequired,
  /** Berubah pada setiap bacaan baru, walau isinya sama; hanya dipakai Bandingkan. */
  bacaan: PropTypes.string,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  adaDraf: PropTypes.bool,
  /** Penyegaran nilai dari aplikasi sedang berjalan: pratinjau menunggu. */
  menyegarkan: PropTypes.bool,
  /** Alasan unduhan ditahan karena nilai aplikasi belum dipastikan terbaru; kosong berarti tidak. */
  tahan: PropTypes.string,
  /** Diberi tahu saat berkas mulai dan selesai diisi. */
  onMengisi: PropTypes.func,
  onUsang: PropTypes.func.isRequired,
};
