// Perangkat Ajar guru menurut rancangan guru.html: matriks jenis x penugasan, penyaring status, lembar rincian, Draf dan
// Finalisasi. Satu GET daftar per semester (hitungan memakai modul bersama, tidak ada permintaan per baris); riwayat versi
// hanya diminta saat satu dokumen dibuka. Minta buka kunci (K11) hanya muncul bila server mendukungnya.
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/perangkat-ajar/perangkat.css';
import CatatanPerangkat from 'src/apps/guru-sekolah/perangkat-ajar/CatatanPerangkat';
import DialogFinalisasi from 'src/apps/guru-sekolah/perangkat-ajar/DialogFinalisasi';
import DialogMintaBukaKunci from 'src/apps/guru-sekolah/perangkat-ajar/DialogMintaBukaKunci';
import { useBatalBukaKunci } from 'src/apps/guru-sekolah/perangkat-ajar/useBukaKunci';
import LampiranWordDialog from 'src/apps/guru-sekolah/perangkat-ajar/LampiranWordDialog';
import LembarRincian from 'src/apps/guru-sekolah/perangkat-ajar/LembarRincian';
import MatriksPerangkat from 'src/apps/guru-sekolah/perangkat-ajar/MatriksPerangkat';
import ToolbarPerangkat from 'src/apps/guru-sekolah/perangkat-ajar/ToolbarPerangkat';
import UnggahPerangkatAjarDialog from 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog';
import { uraiGalatDaftarGuru } from 'src/components/perangkat-ajar/galatDaftarGuru';
import { hitungPenyaring, hitungPerangkat } from 'src/components/perangkat-ajar/hitunganPerangkat';
import { susunMatriks } from 'src/components/perangkat-ajar/matriksGuru';
import { calonPermintaan } from 'src/components/perangkat-ajar/permintaanBukaKunci';
import PdfPreviewDialog from 'src/components/perangkat-ajar/PdfPreviewDialog';
import { GURU_API, labelPenugasan } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { labelSemester, useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { usePerangkatSaya } from 'src/components/perangkat-ajar/usePerangkatSaya';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';

const JUDUL = 'Perangkat Ajar Saya';
const SUB_WORD = 'Unggah perangkat ajar dalam format PDF; Word (.docx) dapat disertakan. Unggahan terkunci otomatis setelah tenggat.';
const SUB_PDF = 'Unggah perangkat ajar dalam format PDF. Unggahan terkunci otomatis setelah tenggat.';

const Rangka = () => (
  <div className="gr-sk" aria-busy="true">
    <span className="sk" style={{ height: 70, borderRadius: 12 }} />
    <span className="sk" style={{ height: 60, borderRadius: 12 }} />
    <span className="sk" style={{ height: 320, borderRadius: 12 }} />
  </div>
);

const Kosong = ({ judul, teks, aksi }) => (
  <section className="kt">
    <div className="kx-ok">
      <b>{judul}</b>
      <span>{teks}</span>
      {aksi}
    </div>
  </section>
);

// Hitung mundur dari jeda server (Retry-After) setiap galat baru muncul.
const useSisaJeda = (detik, kunci) => {
  const [sisa, setSisa] = useState(0);
  useEffect(() => {
    setSisa(detik ?? 0);
    if (!detik) return undefined;
    const t = setInterval(() => setSisa((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [detik, kunci]);
  return sisa;
};

const labelOpsiSemester = (s) => `${labelSemester(s)}${s.is_aktif ? ' (Aktif)' : ''}`;

const PerangkatAjarSaya = () => {
  const timezone = useSchoolTimezone();
  const [q, setQ] = useState('');
  const [penyaring, setPenyaring] = useState('semua');
  const [sheet, setSheet] = useState(null);
  const [targetUnggah, setTargetUnggah] = useState(null);
  const [targetLampiran, setTargetLampiran] = useState(null);
  const [targetKunci, setTargetKunci] = useState(null);
  const [pratinjau, setPratinjau] = useState(null);
  const [finalisasiBuka, setFinalisasiBuka] = useState(false);
  const [info, setInfo] = useState('');

  const {
    options: semesterOptions, semesterId, setSemesterId, semesterTerpilih, isArsip, isLoading: semesterMemuat,
  } = useSemesterTerpilih(GURU_API);
  const {
    penugasanList, lampiranWord, finalisasi, isLoading, isPending, isFetching, isPaused, isError, error, refetch,
    dataUpdatedAt, errorUpdatedAt,
  } = usePerangkatSaya(semesterId, { refetchOnWindowFocus: false });

  const now = useMemo(() => new Date(), [dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const galat = isError ? uraiGalatDaftarGuru(error) : null;
  const sisaJeda = useSisaJeda(galat?.detik, errorUpdatedAt);
  const hitungan = useMemo(() => hitungPerangkat(penugasanList, now), [penugasanList, now]);
  const jumlahPenyaring = useMemo(() => hitungPenyaring(penugasanList, now), [penugasanList, now]);
  const matriks = useMemo(() => susunMatriks(penugasanList, { q, penyaring }, now), [penugasanList, q, penyaring, now]);
  const semesterLabel = semesterTerpilih ? labelSemester(semesterTerpilih) : '';
  const bisaFinalisasi = finalisasi && !isArsip;

  // Tautan notifikasi membawa ?dokumen=: kartunya dibuka sekali sesudah daftar dijawab server (isPending, bukan isLoading:
  // saat luring kueri terjeda). Dokumen yang tidak ada lagi: cukup halamannya. Parameter lain (semester) dipertahankan.
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const dokumenTujuan = new URLSearchParams(search).get('dokumen');
  useEffect(() => {
    if (!dokumenTujuan || !semesterId || isPending || isError) return;
    const penugasan = penugasanList.find((p) => p.dokumen?.some((d) => d.id === dokumenTujuan));
    if (!penugasan && (isFetching || isPaused)) return;
    if (penugasan) setSheet({ penugasanId: penugasan.id, dokumenId: dokumenTujuan });
    const sisa = new URLSearchParams(search);
    sisa.delete('dokumen');
    const teks = sisa.toString();
    navigate(teks ? `${pathname}?${teks}` : pathname, { replace: true });
  }, [dokumenTujuan, semesterId, isPending, isFetching, isPaused, isError, penugasanList, pathname, search, navigate]);

  const pilihanSemester = semesterOptions.map((s) => ({ nilai: s.id, teks: labelOpsiSemester(s), dipilih: s.id === semesterId }));
  const teksSemester = pilihanSemester.find((o) => o.dipilih)?.teks ?? 'Pilih semester';

  // Lembar membaca dokumen terbaru dari daftar, supaya keadaannya ikut segar setelah unggah atau finalisasi.
  const sheetPenugasan = sheet ? penugasanList.find((p) => p.id === sheet.penugasanId) : null;
  const sheetDokumen = sheetPenugasan?.dokumen?.find((d) => d.id === sheet.dokumenId) ?? null;

  const kabarkan = (pesan) => {
    setInfo(pesan);
    setTimeout(() => setInfo(''), 6000);
  };
  const calonMinta = isArsip ? null : calonPermintaan(penugasanList, now);
  const batalMinta = useBatalBukaKunci(kabarkan);
  const bukaMinta = (penugasan, dokumen) => { setSheet(null); setTargetKunci({ penugasan, dokumen }); };
  const bukaUnggah = (penugasan, dokumen) => { setSheet(null); setTargetUnggah({ penugasan, dokumen }); };
  const sesudahUnggah = (pesan) => { setTargetUnggah(null); setTargetLampiran(null); kabarkan(pesan); };

  let isi;
  if (semesterMemuat || (isLoading && !isError)) {
    isi = <Rangka />;
  } else if (!semesterId) {
    isi = <Kosong judul="Belum ada semester ajaran" teks="Perangkat ajar muncul setelah admin sekolah mengatur semester ajaran." />;
  } else if (galat?.jenis === 'tanpa_penugasan') {
    isi = <Kosong judul="Belum ada perangkat ajar" teks={galat.pesan} />;
  } else if (galat) {
    isi = (
      <section className="kt">
        <GalatKp
          judul="Perangkat ajar belum bisa dimuat"
          pesan={galat.jenis === 'batas_laju' || galat.jenis === 'sibuk'
            ? galat.pesan.replace(/\d+ detik/, `${Math.max(sisaJeda, 0)} detik`)
            : galat.pesan}
          onUlang={galat.bisaCobaLagi ? () => refetch() : undefined}
          ulangDikunci={sisaJeda}
        />
      </section>
    );
  } else if (penugasanList.length === 0) {
    isi = <Kosong judul="Belum ada penugasan mengajar" teks="Belum ada penugasan mengajar pada semester ini. Perangkat ajar muncul setelah penugasan diatur admin sekolah." />;
  } else {
    isi = (
      <>
        <CatatanPerangkat
          arsip={isArsip}
          semesterLabel={semesterLabel}
          tenggat={hitungan.tenggatTerdekat}
          terkunci={hitungan.jumlah.terkunci}
          kunciDibuka={hitungan.jumlah.kunci_dibuka}
          draf={hitungan.jumlah.draf}
          bisaFinalisasi={bisaFinalisasi}
          onFinalisasi={() => setFinalisasiBuka(true)}
          timezone={timezone}
          now={now}
          onMinta={calonMinta ? () => bukaMinta(calonMinta.penugasan, calonMinta.dokumen) : undefined}
        />
        <ToolbarPerangkat
          q={q}
          onUbahQ={setQ}
          penyaring={penyaring}
          onUbahPenyaring={setPenyaring}
          jumlah={jumlahPenyaring}
          arsip={isArsip}
        />
        <div className="gp-l">
          {matriks.adaYangCocok ? (
            <MatriksPerangkat
              matriks={matriks}
              timezone={timezone}
              now={now}
              onBuka={(penugasan, dokumen) => setSheet({ penugasanId: penugasan.id, dokumenId: dokumen.id })}
            />
          ) : (
            <Kosong
              judul="Tidak ada perangkat ajar yang cocok"
              teks="Ubah kata kunci atau penyaring status."
              aksi={<button type="button" className="kx-lk" onClick={() => { setQ(''); setPenyaring('semua'); }}>Atur ulang penyaring</button>}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan="Unggah perangkat ajar guru">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub"><span>{lampiranWord ? SUB_WORD : SUB_PDF}</span></div>
          </div>
          <div className="kx-acts">
            <div className="gp-dd">
              <Dropdown id="gp-s" label="Semester" teks={teksSemester} opsi={pilihanSemester} onPilih={(id) => { setSemesterId(id); setPenyaring('semua'); setQ(''); }} abaikanPilihUlang />
            </div>
          </div>
        </div>
        <div className="gp-l">
          {info && <div className="gp-note mute" role="status"><p>{info}</p></div>}
          {isi}
        </div>
      </div>

      <LembarRincian
        buka={Boolean(sheetDokumen)}
        onTutup={() => setSheet(null)}
        penugasan={sheetPenugasan}
        dokumen={sheetDokumen}
        semesterLabel={semesterLabel}
        arsip={isArsip}
        timezone={timezone}
        now={now}
        lampiranWord={lampiranWord}
        onUnggah={bukaUnggah}
        onMinta={bukaMinta}
        onBatalMinta={(dokumen) => { setSheet(null); batalMinta(dokumen); }}
        onLampirkan={(penugasan, dokumen) => { setSheet(null); setTargetLampiran({ penugasan, dokumen }); }}
        onLihat={(penugasan, dokumen, versi, nama) => setPratinjau({
          fileUrl: `${GURU_API}/perangkat-ajar/dokumen/${dokumen.id}/file?versi=${versi}`,
          judul: `${dokumen.jenis?.label ?? 'Dokumen'} · ${labelPenugasan(penugasan)}`,
          namaFile: nama,
        })}
      />

      {targetUnggah && (
        <UnggahPerangkatAjarDialog
          key={`${targetUnggah.penugasan.id}-${targetUnggah.dokumen.jenis?.kode}`}
          target={targetUnggah}
          lampiranWord={lampiranWord}
          draf={finalisasi}
          onClose={() => setTargetUnggah(null)}
          onSuccess={sesudahUnggah}
        />
      )}
      {targetLampiran && (
        <LampiranWordDialog
          key={targetLampiran.dokumen.id}
          target={targetLampiran}
          lampiranWord={lampiranWord}
          onClose={() => setTargetLampiran(null)}
          onSuccess={sesudahUnggah}
        />
      )}
      {targetKunci && (
        <DialogMintaBukaKunci
          key={targetKunci.dokumen.id}
          target={targetKunci}
          timezone={timezone}
          onClose={() => setTargetKunci(null)}
          onSelesai={(pesan) => { setTargetKunci(null); kabarkan(pesan); }}
        />
      )}
      <PdfPreviewDialog
        open={Boolean(pratinjau)}
        onClose={() => setPratinjau(null)}
        fileUrl={pratinjau?.fileUrl}
        judul={pratinjau?.judul}
        namaFile={pratinjau?.namaFile}
      />
      <DialogFinalisasi
        buka={finalisasiBuka}
        onTutup={() => setFinalisasiBuka(false)}
        semesterId={semesterId}
        semesterLabel={semesterLabel}
        onSelesai={(n) => { setFinalisasiBuka(false); kabarkan(n > 0 ? `${n} dokumen terkirim ke Waka Kurikulum.` : 'Tidak ada dokumen baru yang dikirim.'); }}
      />
    </HalamanKepsek>
  );
};

export default PerangkatAjarSaya;
