// Arsip guru menurut rancangan guru.html: satu pemilih tahun ajaran, daftar berkas per semester (rekap kelas, rekap ekskul,
// perangkat ajar). Dipakai portal Guru dan portal Guru Arsip. Tiga GET awal tanpa parameter; tidak ada permintaan per
// baris. Belum ada di backend dan sengaja tidak ditampilkan: pilih banyak dan "Unduh semua (ZIP)" (K10), tag "Berjalan".
import { useMemo } from 'react';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/perangkat-ajar/perangkat.css';
import 'src/apps/guru-sekolah/arsip/arsip.css';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import KartuSemester from 'src/apps/guru-sekolah/arsip/KartuSemester';
import { kelompokSemester } from 'src/apps/guru-sekolah/arsip/arsipGuru';
import { labelTahun } from 'src/apps/guru-sekolah/arsip/tahunArsip';
import useArsipGuru from 'src/apps/guru-sekolah/arsip/useArsipGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';

const JUDUL = 'Arsip';
const SUB = 'Unduh rekap jurnal, absensi, dan nilai, serta perangkat ajar yang pernah diunggah.';

const Rangka = () => (
  <div className="gr-sk" aria-busy="true">
    <span className="sk" style={{ height: 60, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
  </div>
);

const Kosong = ({ judul, teks }) => (
  <section className="kt">
    <div className="kx-ok">
      <b>{judul}</b>
      <span>{teks}</span>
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
  const arsip = useArsipGuru();
  const { memuat, tahun, tahunId, namaTahun, sumber, unit } = arsip;

  const galatSumber = Object.entries(sumber).filter(([, s]) => s.status === 'galat');
  const semuaGalat = galatSumber.length === Object.keys(sumber).length;
  const galatUtama = galatSumber[0]?.[1].galat ?? null;
  const sisaJeda = useSisaJeda(galatUtama?.detik, galatSumber.length);

  const kelompok = useMemo(
    () => kelompokSemester(unit, { namaTahun, tampilBelum: false }),
    [unit, namaTahun],
  );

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
  } else if (!tahun.length) {
    isi = <Kosong judul="Belum ada arsip" teks="Arsip muncul setelah ada penugasan mengajar, ekskul, atau perangkat ajar yang diunggah." />;
  } else if (!unit.length && !galatSumber.length) {
    isi = <Kosong judul="Belum ada berkas" teks="Tidak ada berkas pada tahun ajaran ini." />;
  } else {
    isi = (
      <div className="ga-pg">
        {!aktif && <CatatanTahunLalu nama={namaTahun} />}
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
        <div className="ga-l">
          {kelompok.map((k) => <KartuSemester key={k.id} kelompok={k} />)}
        </div>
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
                <Dropdown id="ga-y" label="Tahun ajaran" teks={teksTahun} opsi={opsiTahun} onPilih={arsip.pilihTahun} />
              </div>
            </div>
          )}
        </div>
        {isi}
      </div>
    </HalamanKepsek>
  );
};

export default ArsipGuru;
