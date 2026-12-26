// Isi halaman "Buat penilaian": satu sesi untuk satu kelas dan mapel, lalu ditautkan ke LAD sesuai pilihan guru.
// `kunci_buat` dibuat sekali per jenis dan kelas selama halaman terbuka, sehingga kirim ulang sesudah jaringan putus tidak
// membuat sesi ganda. Mid dan Ujian Semester yang sudah ada dibuka, bukan dibuat lagi.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { rekamSesi } from 'src/utils/cacheSesi';
import BilahSimpan from '../desain/BilahSimpan';
import IkonGuru from '../desain/IkonGuru';
import { pemakaianLengkap, PEMAKAIAN_AWAL, peranTautan } from '../penilaian-bersama/aturanPemakaian';
import DialogPemakaian from '../penilaian-bersama/DialogPemakaian';
import DialogTimpaIsian from '../penilaian-bersama/DialogTimpaIsian';
import { uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { kirimBerkunci } from '../penilaian-bersama/kirimBerkunci';
import PemakaianPenilaian from '../penilaian-bersama/PemakaianPenilaian';
import { tautkanPenilaian } from '../penilaian-bersama/tautkan';
import usePilihanTp from '../penilaian-bersama/usePilihanTp';
import { muatSemua } from './aturanDaftar';
import { badanSesi, judulBawaan, kunciBuat, LABEL_TAMPIL, periksaSesi, pesanLayar, satuPerKelas } from './aturanSesi';

const BELUM_PASTI = 'Hasil belum pasti. Tekan Buat lagi; sesi yang sama tidak akan dibuat dua kali.';
const KKM_AWAL = '75';

const Bidang = ({ label, untuk, ket, galat, lebar = false, children }) => (
  <div className={lebar ? 'pnb-fld dua' : 'pnb-fld'}>
    {untuk ? <label htmlFor={untuk}>{label}</label> : <span>{label}</span>}
    {children}
    {ket && <small>{ket}</small>}
    {galat && <small className="pnb-galat" role="alert">{galat}</small>}
  </div>
);
Bidang.propTypes = {
  label: PropTypes.string.isRequired, untuk: PropTypes.string, ket: PropTypes.string, galat: PropTypes.string,
  lebar: PropTypes.bool, children: PropTypes.node,
};

const FormSesi = ({ api, userId, awal, hariIni, onSelesai, onTutup, onBuka }) => {
  const [jenis, setJenis] = useState(awal.jenis);
  const [offeringId, setOfferingId] = useState(awal.offeringId ?? '');
  const [judulKetik, setJudulKetik] = useState(null);
  const [tanggal, setTanggal] = useState(() => ymdKeTanggal(hariIni));
  const [kkm, setKkm] = useState(KKM_AWAL);
  const [deskripsi, setDeskripsi] = useState('');
  const [pakaiKetik, setPakaiKetik] = useState(null);
  // Sesudah tombol Buat ditekan sekali, galat isian mengikuti isian yang sedang tampil.
  const [dicoba, setDicoba] = useState(false);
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
  const satu = satuPerKelas(jenis);
  // Daftar Mid atau Ujian Semester per kelas: satu permintaan (per halaman server), kunci sama dengan halaman daftar.
  const kueriSatu = useQuery({
    queryKey: ['guru-penilaian-sesi', userId, jenis],
    queryFn: () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      return muatSemua((page, limit) => api.daftarPenilaian({ jenis, page, limit }, konfig), 100, (b) => b.offering_id);
    },
    enabled: satu,
    gcTime: 0,
    retry: ulangiMuat,
  });
  const daftarKelas = kueriKelas.data?.data ?? [];
  const offering = daftarKelas.find((o) => o.offering_id === offeringId);
  const tersimpan = satu && offeringId
    ? (kueriSatu.data?.data ?? []).find((r) => r.offering_id === offeringId && r.penilaian_id)
    : null;
  const judul = judulKetik ?? judulBawaan(jenis, offering);
  const pemakaian = pakaiKetik ?? (jenis === 'PAS' ? { ...PEMAKAIAN_AWAL, pilihan: 'PAS' } : PEMAKAIAN_AWAL);
  const tp = usePilihanTp(api, userId, offeringId);
  // Sekolah atau akun tanpa LAD: kartunya tidak ditampilkan.
  const tanpaLad = Boolean(tp.error) && ['akses', 'hilang', 'belum_ada'].includes(uraiGalatNilai(tp.error).jenis);

  const isian = { jenis, offeringId, judul, kkm, deskripsi, tanggal: tanggalKeYMD(tanggal) };
  const salah = dicoba ? periksaSesi(isian, hariIni) : {};

  const tautkan = async ({ id, pesan }, konfirmasiTimpa) => {
    const masihSah = rekamSesi();
    const h = await tautkanPenilaian({
      api, offeringId, asal: 'PENILAIAN_LANGSUNG', asalRef: id, pemakaian, konfirmasiTimpa, konfig: { sesiMasihSama: masihSah },
    });
    // Sesi masuk berganti atau halaman sudah ditinggalkan: tidak ada yang dipindahkan ke layar lain.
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
    setDicoba(true);
    setGalat('');
    if (Object.keys(periksaSesi(isian, hariIni)).length) return;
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
  const sebutKelas = (o) => `${o.kelas?.nama_kelas} · ${o.mapel?.nama_mapel}`;
  const opsiJenis = Object.entries(LABEL_TAMPIL).map(([nilai, teks]) => ({ nilai, teks, dipilih: nilai === jenis }));
  const opsiKelas = [
    { nilai: '', teks: 'Pilih kelas', dipilih: !offeringId },
    ...daftarKelas.map((o) => ({ nilai: o.offering_id, teks: sebutKelas(o), dipilih: o.offering_id === offeringId })),
  ];
  let teksKelas = offering ? sebutKelas(offering) : 'Pilih kelas';
  if (kueriKelas.isLoading) teksKelas = 'Memuat...';

  const isiJudul = (
    <Bidang label="Judul" untuk="pn-judul" galat={salah.judul} lebar={!satu}>
      <input
        id="pn-judul" className="inp" type="text" maxLength={255} value={judul} disabled={sibuk} placeholder="Terisi sesudah kelas dipilih"
        aria-invalid={Boolean(salah.judul) || undefined} onChange={(e) => setJudulKetik(e.target.value)}
      />
    </Bidang>
  );
  const isiKkm = (
    <Bidang label="Batas tuntas (KKTP)" untuk="pn-kkm" ket="Boleh kosong." galat={salah.kkm}>
      <input
        id="pn-kkm" className="inp" type="text" inputMode="numeric" maxLength={3} value={kkm} disabled={sibuk}
        aria-invalid={Boolean(salah.kkm) || undefined} onChange={(e) => setKkm(e.target.value)}
      />
    </Bidang>
  );

  return (
    <>
      <section className="kt pnb-kt">
        <h2>Penilaian</h2>
        <div className="pnb-grid">
          <Bidang label="Jenis">
            <Dropdown
              id="pn-jenis" label="Jenis" teks={LABEL_TAMPIL[jenis]} opsi={opsiJenis} nonaktif={sibuk} abaikanPilihUlang
              onPilih={(v) => { setJenis(v); setPakaiKetik(null); setDicoba(false); setGalat(''); }}
            />
          </Bidang>
          <Bidang label="Kelas dan mata pelajaran" galat={salah.offeringId}>
            <Dropdown
              id="pn-kelas" label="Kelas dan mata pelajaran" teks={teksKelas} opsi={opsiKelas} cari teksCari="Cari kelas"
              nonaktif={sibuk || Boolean(kueriKelas.isLoading)} galat={Boolean(salah.offeringId)} abaikanPilihUlang
              onPilih={(v) => { setOfferingId(v); setPakaiKetik(null); setGalat(''); }}
            />
          </Bidang>
          {tersimpan && (
            <div className="pnb-ada" role="status">
              <IkonGuru nama="alt" />
              <p>{`${LABEL_TAMPIL[jenis]} untuk ${offering?.kelas?.nama_kelas ?? 'kelas ini'} sudah ada. Hanya satu per kelas, jadi tombol di bawah membuka yang tersimpan.`}</p>
            </div>
          )}
          {!tersimpan && !satu && (
            <>
              <Bidang label="Tanggal pelaksanaan" untuk="pn-tanggal" galat={salah.tanggal}>
                {/* `.kp *` memakai border-box; isian MUI dihitung content-box, tanpa ini tingginya menyusut. */}
                <Box sx={{ width: '100%', '& input': { boxSizing: 'content-box' } }}>
                  <PemilihTanggal id="pn-tanggal" value={tanggal} onChange={setTanggal} maxDate={ymdKeTanggal(hariIni)} disabled={sibuk} />
                </Box>
              </Bidang>
              {isiKkm}
              {isiJudul}
              <Bidang label="Catatan atau cakupan materi (opsional)" untuk="pn-catatan" lebar>
                <textarea id="pn-catatan" className="txa" rows={1} maxLength={1000} value={deskripsi} disabled={sibuk} onChange={(e) => setDeskripsi(e.target.value)} />
              </Bidang>
            </>
          )}
          {!tersimpan && satu && <>{isiJudul}{isiKkm}</>}
        </div>
        {kueriKelas.data && !daftarKelas.length && <p className="pnb-ket">Belum ada kelas yang diampu pada semester berjalan.</p>}
        {galatKelas && (
          <div className="kx-er" role="alert">
            <div>{pesanLayar(galatKelas)}</div>
            <button type="button" className="bt" onClick={() => kueriKelas.refetch()}>Coba lagi</button>
          </div>
        )}
      </section>

      {!tersimpan && !tanpaLad && (
        <section className="kt pnb-kt">
          <h2>Dipakai untuk apa di LAD?</h2>
          {offeringId ? (
            <PemakaianPenilaian
              pilihanTp={tp.data} memuat={tp.isLoading} galat={tp.error} onUlang={() => tp.refetch()}
              nilai={pemakaian} onUbah={setPakaiKetik} mati={sibuk} sembunyikanJudul
            />
          ) : <p className="pnb-ket">Pilih kelas dulu supaya daftar TP tampil.</p>}
        </section>
      )}
      {galat && <div className="kx-er" role="alert">{galat}</div>}

      <BilahSimpan>
        <button type="button" className="btn-t" disabled={sibuk} onClick={onTutup}>Batal</button>
        {tersimpan ? (
          <button type="button" className="btn-p" onClick={() => onBuka(tersimpan.penilaian_id)}>{`Buka ${LABEL_TAMPIL[jenis]}`}</button>
        ) : (
          <button type="button" className="btn-p" disabled={sibuk || tp.isLoading || !daftarKelas.length} onClick={kirim}>
            {sibuk ? 'Membuat...' : 'Buat dan isi nilai'}
          </button>
        )}
      </BilahSimpan>

      {sudahAda && (
        <DialogPemakaian
          buka api={api} userId={userId} offeringId={offeringId} asal="PENILAIAN_LANGSUNG" asalRef={sudahAda.id}
          kelas={offering ? sebutKelas(offering) : ''} awal={pemakaian}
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
  /** Membuka Mid atau Ujian Semester yang sudah tersimpan. */
  onBuka: PropTypes.func,
};

export default FormSesi;
