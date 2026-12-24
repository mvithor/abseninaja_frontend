// Dialog "Buat penilaian": satu sesi untuk satu kelas dan mapel, lalu ditautkan ke LAD sesuai pilihan guru. `kunci_buat`
// dibuat sekali per jenis dan kelas selama dialog terbuka, sehingga kirim ulang sesudah jaringan putus tidak membuat sesi ganda.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { rekamSesi } from 'src/utils/cacheSesi';
import { pemakaianLengkap, PEMAKAIAN_AWAL, peranTautan } from '../penilaian-bersama/aturanPemakaian';
import DialogPemakaian from '../penilaian-bersama/DialogPemakaian';
import DialogTimpaIsian from '../penilaian-bersama/DialogTimpaIsian';
import { uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { kirimBerkunci } from '../penilaian-bersama/kirimBerkunci';
import PemakaianPenilaian from '../penilaian-bersama/PemakaianPenilaian';
import { tautkanPenilaian } from '../penilaian-bersama/tautkan';
import usePilihanTp from '../penilaian-bersama/usePilihanTp';
import { badanSesi, judulBawaan, kunciBuat, LABEL_JENIS, periksaSesi, pesanLayar, satuPerKelas } from './aturanSesi';

const BELUM_PASTI = 'Hasil belum pasti. Tekan Buat lagi; sesi yang sama tidak akan dibuat dua kali.';

const FormSesi = ({ api, userId, awal, hariIni, onSelesai, onTutup }) => {
  const [jenis, setJenis] = useState(awal.jenis);
  const [offeringId, setOfferingId] = useState(awal.offeringId ?? '');
  const [judulKetik, setJudulKetik] = useState(null);
  const [tanggal, setTanggal] = useState(() => ymdKeTanggal(hariIni));
  const [kkm, setKkm] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [pakaiKetik, setPakaiKetik] = useState(null);
  const [salah, setSalah] = useState({});
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [timpa, setTimpa] = useState(null);
  // Sesi yang ternyata sudah ada: tautannya dibaca dulu lewat dialog pemakaian, tidak ditimpa dari formulir ini.
  const [sudahAda, setSudahAda] = useState(null);
  const sibukRef = useRef(false);
  const kunciRef = useRef({});
  const tertautRef = useRef(false);
  const hidupRef = useRef(true);
  useEffect(() => {
    hidupRef.current = true;
    return () => { hidupRef.current = false; };
  }, []);

  const kueriKelas = useQuery({
    queryKey: ['guru-penilaian-offering', userId],
    queryFn: () => api.offeringPenilaian({ sesiMasihSama: rekamSesi() }),
    retry: ulangiMuat,
  });
  const daftarKelas = kueriKelas.data?.data ?? [];
  const offering = daftarKelas.find((o) => o.offering_id === offeringId);
  const judul = judulKetik ?? judulBawaan(jenis, offering);
  const pemakaian = pakaiKetik ?? (jenis === 'PAS' ? { ...PEMAKAIAN_AWAL, pilihan: 'PAS' } : PEMAKAIAN_AWAL);
  const tp = usePilihanTp(api, userId, offeringId);

  const tautkan = async ({ id, pesan }, konfirmasiTimpa) => {
    const masihSah = rekamSesi();
    const h = await tautkanPenilaian({
      api, offeringId, asal: 'PENILAIAN_LANGSUNG', asalRef: id, pemakaian, konfirmasiTimpa, konfig: { sesiMasihSama: masihSah },
    });
    // Sesi masuk berganti atau dialog sudah dilepas: tidak ada yang dipindahkan ke layar lain.
    if (!masihSah() || !hidupRef.current) return;
    if (h.status === 'konfirmasi') { setTimpa({ id, pesan, jumlah: h.jumlah }); return; }
    if (h.status === 'tertaut') onSelesai(id, `${pesan} Sudah tertaut ke LAD.`);
    else if (h.status === 'tidak_perlu' || h.status === 'tanpa_kelas') onSelesai(id, pesan);
    else onSelesai(id, `${pesan} Belum tertaut ke LAD: ${h.pesan ?? 'TP tidak cocok.'} Tautkan dari menu kelas LAD.`);
  };

  const jalankan = async (fn) => {
    if (sibukRef.current) return;
    sibukRef.current = true;
    setSibuk(true);
    try { await fn(); } finally { sibukRef.current = false; setSibuk(false); }
  };

  const kirim = () => jalankan(async () => {
    const isian = { jenis, offeringId, judul, kkm, deskripsi, tanggal: tanggalKeYMD(tanggal) };
    const periksa = periksaSesi(isian, hariIni);
    setSalah(periksa);
    setGalat('');
    if (Object.keys(periksa).length) return;
    if (tp.data?.tersedia && !pemakaianLengkap(pemakaian)) {
      setGalat('Pilih paling sedikit satu TP, atau pilih Nanti saja.');
      return;
    }
    const masihSah = rekamSesi();
    // Kunci per jenis dan kelas: mengganti satu kunci yang bentrok tidak mengubah kunci isian lain.
    const tempat = `${jenis}|${offeringId}`;
    kunciRef.current[tempat] ??= kunciBuat();
    let jawab;
    try {
      jawab = await kirimBerkunci(
        () => api.buatPenilaian(badanSesi(isian, kunciRef.current[tempat]), { sesiMasihSama: masihSah }),
        () => { kunciRef.current[tempat] = kunciBuat(); },
      );
    } catch (err) {
      if (!masihSah()) return;
      const u = uraiGalatNilai(err);
      setGalat(u.jenis === 'jaringan' || u.jenis === 'server' ? BELUM_PASTI : pesanLayar(u));
      return;
    }
    if (!masihSah() || !hidupRef.current) return;
    const sesi = jawab.data;
    const pesan = jawab.already_exists
      ? `Sesi ini sudah ada, jadi yang dibuka sesi tersimpan "${sesi.judul}". Tidak ada sesi baru.`
      : 'Sesi penilaian dibuat.';
    // Kelas tanpa LAD (atau sekolah tanpa LAD), atau tidak ada yang dipilih: tidak ada yang ditautkan.
    if (!tp.data?.tersedia || sesi.jenis !== jenis || !peranTautan(pemakaian)) onSelesai(sesi.id, pesan);
    else if (jawab.already_exists) setSudahAda({ id: sesi.id, pesan, masihSah });
    else await tautkan({ id: sesi.id, pesan }, false);
  });

  const galatKelas = kueriKelas.isError ? uraiGalatNilai(kueriKelas.error) : null;

  return (
    <>
      <DialogLaporan
        buka={!timpa && !sudahAda} onTutup={() => !sibukRef.current && onTutup()} judul="Buat penilaian"
        keterangan="Nilai diisi sesudah sesi dibuat."
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Batal</button>
            <button type="button" className="btn-p" disabled={sibuk || tp.isLoading || !daftarKelas.length} onClick={kirim}>
              {sibuk ? 'Membuat...' : 'Buat dan isi nilai'}
            </button>
          </>
        )}
      >
        <div className="pn-form">
          <label className="pn-bidang">
            <span>Jenis</span>
            <select className="sel" value={jenis} disabled={sibuk} onChange={(e) => { setJenis(e.target.value); setPakaiKetik(null); setSalah({}); }}>
              {Object.entries(LABEL_JENIS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <label className="pn-bidang">
            <span>Kelas dan mata pelajaran</span>
            <select
              className="sel" value={offeringId} disabled={sibuk || kueriKelas.isLoading} aria-invalid={Boolean(salah.offeringId) || undefined}
              onChange={(e) => { setOfferingId(e.target.value); setPakaiKetik(null); }}
            >
              <option value="">{kueriKelas.isLoading ? 'Memuat...' : 'Pilih'}</option>
              {daftarKelas.map((o) => <option key={o.offering_id} value={o.offering_id}>{`${o.kelas?.nama_kelas} · ${o.mapel?.nama_mapel}`}</option>)}
            </select>
            {salah.offeringId && <small className="pn-salah" role="alert">{salah.offeringId}</small>}
            {kueriKelas.data && !daftarKelas.length && <small>Belum ada kelas yang diampu pada semester berjalan.</small>}
          </label>
          {galatKelas && (
            <div className="kx-er" role="alert">
              <div>{pesanLayar(galatKelas)}</div>
              <button type="button" className="bt" onClick={() => kueriKelas.refetch()}>Coba lagi</button>
            </div>
          )}
          <label className="pn-bidang">
            <span>Judul</span>
            <input className="inp" type="text" maxLength={255} value={judul} disabled={sibuk} aria-invalid={Boolean(salah.judul) || undefined} onChange={(e) => setJudulKetik(e.target.value)} />
            {salah.judul && <small className="pn-salah" role="alert">{salah.judul}</small>}
          </label>
          {!satuPerKelas(jenis) && (
            <div className="pn-bidang">
              {/* `.kp *` memakai border-box; isian MUI dihitung content-box, tanpa ini tingginya menyusut. */}
              <Box sx={{ '& input': { boxSizing: 'content-box' } }}>
                <PemilihTanggal id="pn-tanggal" label="Tanggal pelaksanaan" value={tanggal} onChange={setTanggal} maxDate={ymdKeTanggal(hariIni)} disabled={sibuk} />
              </Box>
              {salah.tanggal && <small className="pn-salah" role="alert">{salah.tanggal}</small>}
            </div>
          )}
          <label className="pn-bidang">
            <span>Batas tuntas (KKM), boleh kosong</span>
            <input className="inp" type="text" inputMode="numeric" maxLength={3} value={kkm} disabled={sibuk} aria-invalid={Boolean(salah.kkm) || undefined} onChange={(e) => setKkm(e.target.value)} />
            {salah.kkm && <small className="pn-salah" role="alert">{salah.kkm}</small>}
          </label>
          {!satuPerKelas(jenis) && (
            <label className="pn-bidang">
              <span>Catatan atau cakupan materi, boleh kosong</span>
              <textarea className="txa" rows={2} maxLength={1000} value={deskripsi} disabled={sibuk} onChange={(e) => setDeskripsi(e.target.value)} />
            </label>
          )}
          {offeringId && (
            <PemakaianPenilaian
              pilihanTp={tp.data} memuat={tp.isLoading} galat={tp.error} onUlang={() => tp.refetch()}
              nilai={pemakaian} onUbah={setPakaiKetik} mati={sibuk}
            />
          )}
          {galat && <div className="kx-er" role="alert">{galat}</div>}
        </div>
      </DialogLaporan>
      {sudahAda && (
        <DialogPemakaian
          buka api={api} userId={userId} offeringId={offeringId} asal="PENILAIAN_LANGSUNG" asalRef={sudahAda.id}
          kelas={offering ? `${offering.kelas?.nama_kelas} · ${offering.mapel?.nama_mapel}` : ''} awal={pemakaian}
          onSelesai={() => { tertautRef.current = true; }}
          onTutup={() => {
            if (!sudahAda.masihSah() || !hidupRef.current) return;
            onSelesai(sudahAda.id, `${sudahAda.pesan} ${tertautRef.current ? 'Pemakaian di LAD disimpan.' : 'Pemakaian di LAD tidak diubah.'}`);
          }}
        />
      )}
      <DialogTimpaIsian
        buka={Boolean(timpa)} jumlah={timpa?.jumlah} sibuk={sibuk}
        onTimpa={() => jalankan(() => tautkan(timpa, true))}
        onBatal={() => !sibukRef.current && onSelesai(timpa.id, `${timpa.pesan} Tidak ditautkan ke LAD.`)}
      />
    </>
  );
};

FormSesi.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  awal: PropTypes.shape({ jenis: PropTypes.string.isRequired, offeringId: PropTypes.string }).isRequired,
  hariIni: PropTypes.string.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default FormSesi;
