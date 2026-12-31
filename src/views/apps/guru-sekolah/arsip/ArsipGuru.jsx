// Arsip guru menurut rancangan guru.html: satu pemilih tahun ajaran, daftar berkas per semester (rekap kelas, rekap ekskul,
// perangkat ajar). Dipakai portal Guru dan portal Guru Arsip. Tiga GET awal tanpa parameter; tidak ada permintaan per
// baris. Pilih banyak dan "Unduh semua (ZIP)" hanya untuk perangkat ajar (rekap tidak masuk ZIP). Belum ada di backend
// dan sengaja tidak ditampilkan: tag "Berjalan".
import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import PdfPreviewDialog from 'src/components/perangkat-ajar/PdfPreviewDialog';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/perangkat-ajar/perangkat.css';
import 'src/apps/guru-sekolah/arsip/arsip.css';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import KartuSemester from 'src/apps/guru-sekolah/arsip/KartuSemester';
import ToolbarArsip from 'src/apps/guru-sekolah/arsip/ToolbarArsip';
import {
  cacahBelumTersedia, hitungJenis, kelompokSemester, parameterUnduh, saringUnit,
} from 'src/apps/guru-sekolah/arsip/arsipGuru';
import { jalurBerkasArsipPerangkat, namaCadanganPerangkat } from 'src/apps/guru-sekolah/arsip/arsipPerangkat';
import { idZip, ukuranZip } from 'src/apps/guru-sekolah/arsip/arsipZip';
import { formatUkuranFile } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { labelTahun } from 'src/apps/guru-sekolah/arsip/tahunArsip';
import useArsipGuru from 'src/apps/guru-sekolah/arsip/useArsipGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import useUnduhArsip from 'src/apps/guru-sekolah/arsip/useUnduhArsip';
import useUnduhPerangkat from 'src/apps/guru-sekolah/arsip/useUnduhPerangkat';
import useUnduhZip from 'src/apps/guru-sekolah/arsip/useUnduhZip';

const JUDUL = 'Arsip';
const SUB = 'Unduh rekap jurnal, absensi, dan nilai, serta perangkat ajar yang pernah diunggah.';

const Rangka = () => (
  <div className="gr-sk" aria-busy="true">
    <span className="sk" style={{ height: 60, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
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

const CatatanTahunLalu = ({ nama }) => (
  <div className="gp-note mute">
    <IkonGuru nama="lock" s={20} />
    <p>Tahun ajaran <b>{nama}</b> sudah berakhir. Berkas tidak berubah lagi.</p>
  </div>
);

const NAMA_SUMBER = Object.freeze({ rekap: 'Rekap kelas', ekskul: 'Rekap ekskul', perangkat: 'Perangkat ajar' });

const ArsipGuru = () => {
  const userId = useSelector((state) => state.user.userId);
  const arsip = useArsipGuru();
  const unduh = useUnduhArsip();
  const unduhPerangkat = useUnduhPerangkat(userId);
  const unduhZip = useUnduhZip();
  // Paket yang dicentang, milik satu akun: `{ pemilik, kunci: { [kunciPaket]: true } }`.
  const [centang, setCentang] = useState({ pemilik: userId, kunci: {} });
  const pilihan = centang.pemilik === userId ? centang.kunci : {};
  const ubahPilihan = (paket, ya) => setCentang((lama) => {
    const kunci = { ...(lama.pemilik === userId ? lama.kunci : {}) };
    paket.forEach((p) => { if (ya) kunci[p.kunci] = true; else delete kunci[p.kunci]; });
    return { pemilik: userId, kunci };
  });
  const kosongkanPilihan = () => setCentang({ pemilik: userId, kunci: {} });
  // Pratinjau milik satu akun: ganti akun menutupnya.
  const [pratinjau, setPratinjau] = useState(null);
  const pratinjauKini = pratinjau?.pemilik === userId ? pratinjau : null;
  const lihat = (d) => setPratinjau({
    pemilik: userId,
    fileUrl: jalurBerkasArsipPerangkat(d.dokumen_id, d.versi, 'pdf'),
    judul: [d.jenis, [d.mapel, d.kelas].filter((x) => x !== '-').join(' ')].filter(Boolean).join(' · '),
    namaFile: namaCadanganPerangkat(d, 'pdf'),
  });
  const { memuat, tahun, tahunId, namaTahun, sumber, unit } = arsip;
  const [f, setF] = useState('semua');
  const [sm, setSm] = useState('semua');
  const [q, setQ] = useState('');
  const [tampilBelum, setTampilBelum] = useState(false);
  const aturUlang = () => { setF('semua'); setSm('semua'); setQ(''); };
  const pilihTahun = (id) => {
    unduh.batalkan();
    unduhPerangkat.batalkan();
    unduhZip.batalkan();
    kosongkanPilihan();
    setPratinjau(null);
    aturUlang();
    setTampilBelum(false);
    arsip.pilihTahun(id);
  };

  const galatSumber = Object.entries(sumber).filter(([, s]) => s.status === 'galat');
  const semuaGalat = galatSumber.length === Object.keys(sumber).length;
  const galatUtama = galatSumber[0]?.[1].galat ?? null;
  const sisaJeda = useSisaJeda(galatUtama?.detik, galatSumber.length);

  const jumlah = useMemo(() => hitungJenis(unit), [unit]);
  const tampil = useMemo(() => saringUnit(unit, { f, sm, q }), [unit, f, sm, q]);
  const jumlahBelum = cacahBelumTersedia(tampil);
  const kelompok = useMemo(
    () => kelompokSemester(tampil, { namaTahun, tampilBelum }),
    [tampil, namaTahun, tampilBelum],
  );

  const bisaZip = (u) => u.t === 'p' && idZip(u).length > 0;
  const paketTampil = tampil.filter(bisaZip);
  // Pilihan bertahan walau tersaring (rancangan); paket yang sudah tidak ada di daftar tidak ikut dihitung.
  const terpilih = unit.filter((u) => bisaZip(u) && pilihan[u.kunci]);
  const ukuranTerpilih = terpilih.reduce((jumlahByte, p) => jumlahByte + ukuranZip(p), 0);
  const unduhPilihan = async () => {
    if (await unduhZip.unduh({ kunci: 'zip:pilihan', dokumenId: terpilih.flatMap(idZip) })) kosongkanPilihan();
  };
  // Tanpa satu pun paket yang bisa di-ZIP, kolom kotak centang tidak dipasang (baris tidak menjorok sia-sia).
  const zip = unduhZip.tersedia && unit.some(bisaZip) ? {
    pilihan,
    onPilih: (paket, ya) => ubahPilihan([paket], ya),
    onUnduh: (paket) => unduhZip.unduh({ kunci: `zip:${paket.kunci}`, dokumenId: idZip(paket) }),
    berjalan: unduh.berjalan,
    dikunci: unduh.dikunci,
  } : null;

  const aktif = tahun.find((t) => t.id === tahunId)?.aktif ?? false;
  const opsiTahun = tahun.map((t) => ({ nilai: t.id, teks: labelTahun(t), dipilih: t.id === tahunId }));
  const teksTahun = opsiTahun.find((o) => o.dipilih)?.teks ?? 'Pilih tahun ajaran';

  let isi;
  if (memuat) {
    isi = <Rangka />;
  } else if (arsip.ditolak || semuaGalat) {
    isi = (
      <section className="kt">
        <GalatKp
          judul="Arsip belum bisa dimuat"
          pesan={galatUtama?.pesan.replace(/\d+ detik/, `${Math.max(sisaJeda, 0)} detik`)}
          onUlang={galatUtama?.bisaCobaLagi && !arsip.ditolak ? arsip.ulang : undefined}
          ulangDikunci={sisaJeda}
        />
      </section>
    );
  } else if (!tahun.length && !galatSumber.length) {
    isi = <Kosong judul="Belum ada arsip" teks="Arsip muncul setelah ada penugasan mengajar, ekskul, atau perangkat ajar yang diunggah." />;
  } else if (!unit.length && !galatSumber.length) {
    isi = <Kosong judul="Belum ada berkas" teks="Tidak ada berkas pada tahun ajaran ini." />;
  } else {
    isi = (
      <div className="ga-pg">
        {tahunId && !aktif && <CatatanTahunLalu nama={namaTahun} />}
        {galatSumber.length > 0 && (
          <div className="gp-note" role="alert">
            <IkonGuru nama="alt" s={20} />
            <p>{`${galatSumber.map(([jenis]) => NAMA_SUMBER[jenis]).join(' dan ')} belum bisa dimuat. ${galatSumber[0][1].galat.pesan}`}</p>
            {galatUtama?.bisaCobaLagi && (
              <button type="button" className="kx-lk" disabled={sisaJeda > 0} onClick={arsip.ulang}>
                {sisaJeda > 0 ? `Coba lagi dalam ${sisaJeda} detik` : 'Coba lagi'}
              </button>
            )}
          </div>
        )}
        {unduh.sisaJeda > 0 && (
          <div className="gp-note mute" role="status">
            <IkonGuru nama="clk" s={20} />
            <p>{`Unduhan dijeda, aktif lagi dalam ${unduh.sisaJeda} detik.`}</p>
          </div>
        )}
        {[['rekap', unduh], ['perangkat', unduhPerangkat], ['zip', unduhZip]].map(([jenisUnduh, u]) => u.galat && (
          <div className="gp-note" role="alert" key={jenisUnduh}>
            <IkonGuru nama="alt" s={20} />
            <p>{u.galat.pesan}</p>
            <button type="button" className="kx-lk" onClick={u.tutupGalat}>Tutup</button>
          </div>
        ))}
        {/* Tanpa satu berkas pun (sumber lain galat): cukup catatan di atas, tanpa penyaring dan daftar kosong. */}
        {unit.length > 0 && (
          <>
            <ToolbarArsip f={f} onUbahF={setF} sm={sm} onUbahSm={setSm} q={q} onUbahQ={setQ} jumlah={jumlah} />
            <div className={zip ? 'ga-l zip' : 'ga-l'}>
              {tampil.length === 0 ? (
                <Kosong
                  judul="Tidak ada berkas yang cocok"
                  teks="Ubah kata kunci atau pilihan di atas."
                  aksi={<button type="button" className="kx-lk" onClick={aturUlang}>Atur ulang</button>}
                />
              ) : (
                <>
                  {(jumlahBelum > 0 || (zip && paketTampil.length > 0)) && (
                    <div className="ga-top">
                      {zip && paketTampil.length > 0 && (
                        <label className="ga-ck all">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua berkas yang tampil"
                            checked={paketTampil.every((p) => pilihan[p.kunci])}
                            onChange={(e) => ubahPilihan(paketTampil, e.target.checked)}
                          />
                          <span>{`Pilih semua yang tampil (${paketTampil.length})`}</span>
                        </label>
                      )}
                      {jumlahBelum > 0 && (
                        <button type="button" className="kx-lk" aria-pressed={tampilBelum} onClick={() => setTampilBelum((b) => !b)}>
                          {`${tampilBelum ? 'Sembunyikan' : 'Tampilkan'} ${jumlahBelum} berkas yang belum tersedia`}
                        </button>
                      )}
                    </div>
                  )}
                  {zip && terpilih.length > 0 && (
                    <div className="ga-bulk" role="status">
                      <b>{`${terpilih.length} berkas dipilih`}</b>
                      <span>{`sekitar ${formatUkuranFile(ukuranTerpilih).replace('.', ',')}`}</span>
                      <button
                        type="button"
                        className="bt"
                        aria-disabled={unduh.berjalan === 'zip:pilihan' || undefined}
                        disabled={unduh.dikunci && unduh.berjalan !== 'zip:pilihan'}
                        onClick={unduhPilihan}
                      >
                        {unduh.berjalan === 'zip:pilihan'
                          ? <span className="spin" aria-hidden="true" />
                          : <IkonGuru nama="dl" s={16} w={2} />}
                        Unduh ZIP
                      </button>
                      <button type="button" className="kx-lk" onClick={kosongkanPilihan}>Batalkan pilihan</button>
                    </div>
                  )}
                  {kelompok.map((k) => (
                    <KartuSemester
                      key={k.id}
                      kelompok={k}
                      berjalan={unduh.berjalan}
                      dikunci={unduh.dikunci}
                      onUnduh={(u) => unduh.unduh(parameterUnduh(u))}
                      perangkat={{ berjalan: unduhPerangkat.berjalan, unduh: unduhPerangkat.unduh, lihat }}
                      zip={zip}
                    />
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan="Arsip rekap mengajar dan perangkat ajar guru">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub"><span>{SUB}</span></div>
          </div>
          {opsiTahun.length > 0 && (
            <div className="kx-acts">
              <div className="gp-dd">
                <Dropdown id="ga-y" label="Tahun ajaran" teks={teksTahun} opsi={opsiTahun} onPilih={pilihTahun} abaikanPilihUlang />
              </div>
            </div>
          )}
        </div>
        {isi}
      </div>
      <PdfPreviewDialog
        open={Boolean(pratinjauKini)}
        onClose={() => setPratinjau(null)}
        fileUrl={pratinjauKini?.fileUrl}
        judul={pratinjauKini?.judul}
        namaFile={pratinjauKini?.namaFile}
      />
    </HalamanKepsek>
  );
};

export default ArsipGuru;
