// Unduh presensi untuk guru mapel: satu kartu per semester, satu baris per bulan, rincian di panel samping, PDF satu bulan
// atau satu semester. Server hanya punya riwayat per bulan: satu permintaan per bulan tahun ajaran yang dipilih (paling
// banyak 12), dimuat BERURUTAN, mulai dari bulan terbaru.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQueries } from '@tanstack/react-query';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import PanelSamping from 'src/apps/guru-sekolah/desain/PanelSamping';
import GalatPresensi, { LuringPresensi } from 'src/apps/guru-sekolah/presensi/GalatPresensi';
import { bulanPresensi } from 'src/apps/guru-sekolah/presensi/aturanPresensiGuru';
import { labelBulan } from 'src/apps/agenda-akademik/aturanAgenda';
import { opsiRiwayatSaya } from './kueriPresensi';
import {
  daftarTahunAjaran, jumlahRingkas, namaBerkas, rincianBulan, ringkasBulan, semesterTahunAjaran, susunBerkas,
  susunBerkasSemester, tahunAjaranDariBulan,
} from './unduhPresensi';
import useUnduhPdfPresensi from './unduhPresensiPdf';
import axiosInstance from 'src/utils/axiosInstance';
import { pilihNamaSekolah } from 'src/utils/sekolahSesi';
import './unduhPresensi.css';

const KOLOM = [['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['izin', 'Izin'], ['sakit', 'Sakit'], ['belum', 'Belum presensi']];
const TEKS_KOSONG = 'Tombol unduh aktif bila sudah ada catatan presensi.';

/** Kalimat kalender tentang bulan itu (mis. presensi baru dicatat mulai tanggal tertentu); kosong bila tidak ada. */
const keteranganBulan = (x) => (x ? bulanPresensi(x.bulan, x.daftar, x.hariIni, x.zona, x.presensiMulai).keterangan : '');

const hadirDari = (r) => (r ? `${r.hadirTotal} dari ${r.hari} hari sekolah hadir` : 'Belum ada hari sekolah yang dihitung');

export const Kepala = ({ aksi = null }) => (
  <div className="kepala">
    <div>
      <h1 className="ju">Unduh</h1>
      <div className="kx-sub"><span>Unduh rekap presensi per bulan atau per semester dalam bentuk PDF.</span></div>
    </div>
    {aksi && <div className="un-bar">{aksi}</div>}
  </div>
);
Kepala.propTypes = { aksi: PropTypes.node };

const GalatUnduh = ({ galat }) => (
  <div className="un-galat" role="alert">
    <p className="ket gagal">{galat.pesan}</p>
    {galat.tawarkanMuatUlang && <button type="button" className="btn-s" onClick={() => window.location.reload()}>Muat ulang halaman</button>}
  </div>
);
GalatUnduh.propTypes = { galat: PropTypes.object.isRequired };

const BarisBulan = ({ bulan, isi, ringkas, kini, sibuk, onRinci, onUnduh }) => {
  const nama = labelBulan(bulan);
  const angka = (k) => (ringkas ? ringkas[k] : '-');
  return (
    <tr className="un-br">
      <td className="bl"><b>{nama}</b>{kini && <span className="un-kini">Berjalan</span>}</td>
      <td className="n hs" data-l="Hari sekolah">{angka('hari')}</td>
      {KOLOM.map(([k, label]) => <td key={k} className="n" data-l={label}>{angka(k)}</td>)}
      <td className="un-td-ak">
        <span className="un-ak">
          <button type="button" className="ga-mn un-lihat" aria-haspopup="dialog" aria-label={`Lihat rincian ${nama}`} onClick={() => onRinci(bulan)}>
            Rincian
          </button>
          <button type="button" className="ga-mn" aria-label={`Unduh PDF ${nama}`} disabled={isi.daftar.length === 0 || sibuk} onClick={() => onUnduh(bulan)}>
            <IkonGuru nama="dl" s={16} />PDF
          </button>
        </span>
      </td>
    </tr>
  );
};
BarisBulan.propTypes = {
  bulan: PropTypes.string.isRequired, isi: PropTypes.object.isRequired, ringkas: PropTypes.object, kini: PropTypes.bool.isRequired,
  sibuk: PropTypes.bool.isRequired, onRinci: PropTypes.func.isRequired, onUnduh: PropTypes.func.isRequired,
};

const RekapSemester = ({ userId, tanggal, zonaToken, semester, onMasukUlang }) => {
  const namaPegawai = useSelector((state) => state.user.name);
  const namaSekolah = useSelector(pilihNamaSekolah);
  const bulanIni = tanggal.slice(0, 7);
  const [pilihan, setPilihan] = useState(() => ({ tahun: tahunAjaranDariBulan(bulanIni), jatah: 1 }));
  const [presensiMulai, setPresensiMulai] = useState(undefined);
  const [rinci, setRinci] = useState({ buka: false, bulan: null });
  const unduhan = useUnduhPdfPresensi();

  const kartu = semesterTahunAjaran(pilihan.tahun, bulanIni);
  const semuaBulan = kartu.flatMap((s) => s.bulan);
  // Bulan sebelum presensi dicatat tidak diminta dan tidak tampil (`null`: sekolah belum pernah mencatat presensi).
  const dicatat = (b) => presensiMulai === undefined || (presensiMulai !== null && b >= presensiMulai.slice(0, 7));
  const hasil = useQueries({
    queries: semuaBulan.map((b, i) => ({ ...opsiRiwayatSaya(axiosInstance, userId, b), enabled: i < pilihan.jatah && dicatat(b) })),
  });
  const peta = new Map(semuaBulan.map((b, i) => [b, hasil[i]]));

  const termuat = hasil.find((h) => h.data)?.data;
  if (termuat && termuat.presensi_mulai !== presensiMulai) setPresensiMulai(termuat.presensi_mulai);
  // Satu per satu: bulan berikutnya baru diminta sesudah yang sebelumnya terjawab.
  const belum = semuaBulan.findIndex((b) => dicatat(b) && !peta.get(b).data);
  const perlu = belum < 0 ? semuaBulan.length : belum + 1;
  if (perlu > pilihan.jatah) setPilihan((p) => ({ ...p, jatah: perlu }));

  const zona = termuat?.zona || zonaToken;
  const isiBulan = (b) => {
    const data = peta.get(b)?.data;
    return data && { bulan: b, daftar: data.daftar, presensiMulai: data.presensi_mulai, hariIni: tanggal, zona: data.zona || zonaToken };
  };
  const ringkas = (b) => ringkasBulan(isiBulan(b));
  // Bulan lampau tanpa satu catatan pun tidak ditampilkan; bulan berjalan selalu ada.
  const tampil = (b) => dicatat(b) && (b === bulanIni || !peta.get(b).data || peta.get(b).data.daftar.length > 0);

  const gagal = semuaBulan.find((b) => dicatat(b) && peta.get(b).isError && !peta.get(b).data);
  const galatMuat = gagal && (
    <GalatPresensi
      galat={peta.get(gagal).error} judul="Riwayat presensi gagal dimuat" onUlang={() => peta.get(gagal).refetch()}
      mengulang={peta.get(gagal).isFetching} onMasukUlang={onMasukUlang}
    />
  );

  // Luring: bulan yang belum termuat terjeda. Bulan yang sudah ada tetap tampil, jadi keadaannya disebut.
  const luring = semuaBulan.some((b) => dicatat(b) && !peta.get(b).data && peta.get(b).fetchStatus === 'paused');
  const teksBelumLengkap = (gagal && 'Belum lengkap: ada bulan yang gagal dimuat')
    || (luring ? 'Belum lengkap: perangkat sedang luring' : 'Memuat...');
  const teksTunggu = (b) => (b === gagal && 'Gagal dimuat') || (gagal && 'Menunggu') || (luring ? 'Menunggu sambungan' : 'Memuat...');

  const unduhBulan = (b) => unduhan.unduh(
    () => susunBerkas({ ...isiBulan(b), namaSekolah, namaPegawai }), namaBerkas(namaPegawai, b, 'pdf'),
  );
  const unduhSemester = (s, bulan) => unduhan.unduh(
    () => susunBerkasSemester({ nama: s.nama, bulan: bulan.map(isiBulan), hariIni: tanggal, zona, namaSekolah, namaPegawai }),
    namaBerkas(namaPegawai, s.berkas, 'pdf'),
  );

  const tahun = daftarTahunAjaran(semester, bulanIni, presensiMulai);
  const teksTahun = (t) => `Tahun ajaran ${t.nama}${t.aktif ? ' (Aktif)' : ''}`;
  const dipilih = tahun.find((t) => t.nama === pilihan.tahun) ?? { nama: pilihan.tahun };
  const pemilih = (
    <Dropdown
      id="un-tahun" label="Tahun ajaran" teks={teksTahun(dipilih)} abaikanPilihUlang
      opsi={tahun.map((t) => ({ nilai: t.nama, teks: teksTahun(t), dipilih: t.nama === pilihan.tahun }))}
      onPilih={(nama) => setPilihan({ tahun: nama, jatah: 1 })}
    />
  );

  let badan;
  if (!termuat && semuaBulan.some(dicatat)) {
    if (gagal) badan = galatMuat;
    else if (luring) badan = <LuringPresensi />;
    else badan = <div className="un-daftar" aria-busy="true"><span className="sk un-sk" /></div>;
  } else {
    const isi = kartu.map((s) => ({ ...s, tampil: s.bulan.filter(tampil) })).filter((s) => s.tampil.length > 0);
    const kosong = isi.every((s) => s.tampil.every((b) => peta.get(b).data && peta.get(b).data.daftar.length === 0));
    const catatan = keteranganBulan(isiBulan(semuaBulan.find(dicatat) ?? semuaBulan[0]));
    badan = kosong ? (
      <section className="kt gr-card">
        <div className="kx-ok"><b>Belum ada catatan presensi</b><span>{TEKS_KOSONG}</span>{catatan && <span>{catatan}</span>}</div>
      </section>
    ) : (
      <div className="un-daftar">
        {luring && <LuringPresensi />}
        {isi.map((s) => {
          const lengkap = s.tampil.every((b) => peta.get(b).data);
          const berisi = s.tampil.filter((b) => peta.get(b).data?.daftar.length > 0);
          return (
            <section className="kt un-kartu un-sem" key={s.nama}>
              <div className="un-sh">
                <div>
                  <h2>{`Semester ${s.nama}`}</h2>
                  <p>{lengkap ? hadirDari(jumlahRingkas(s.tampil.map(ringkas))) : teksBelumLengkap}</p>
                </div>
                <button
                  type="button" className="ga-mn" aria-label={`Unduh PDF Semester ${s.nama}`}
                  disabled={!lengkap || berisi.length === 0 || unduhan.memuat} onClick={() => unduhSemester(s, berisi)}
                >
                  <IkonGuru nama="dl" s={16} />PDF satu semester
                </button>
              </div>
              <table className="un-bt">
                <thead>
                  <tr>
                    <th className="cb">Bulan</th>
                    <th className="hs">Hari sekolah</th>
                    {KOLOM.map(([k, label]) => <th key={k} className={k === 'belum' ? 'cp' : undefined}>{label}</th>)}
                    <th className="ca">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {s.tampil.map((b) => (peta.get(b).data ? (
                    <BarisBulan
                      key={b} bulan={b} isi={peta.get(b).data} ringkas={ringkas(b)} kini={b === bulanIni} sibuk={unduhan.memuat}
                      onRinci={(bulan) => setRinci({ buka: true, bulan })} onUnduh={unduhBulan}
                    />
                  ) : (
                    <tr className="un-br" key={b}>
                      <td className="bl un-tunggu" colSpan={8}>
                        <b>{labelBulan(b)}</b>
                        <span>{teksTunggu(b)}</span>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </section>
          );
        })}
        {galatMuat}
      </div>
    );
  }

  const bulanRinci = rinci.bulan && isiBulan(rinci.bulan);
  const hariRinci = bulanRinci ? rincianBulan(bulanRinci) : [];
  const keterangan = keteranganBulan(bulanRinci);

  return (
    <>
      {/* Selalu ada: tahun lain yang gagal dimuat harus bisa ditinggalkan. */}
      <Kepala aksi={pemilih} />
      <div className="unx">
        {unduhan.galat && !rinci.buka && <GalatUnduh galat={unduhan.galat} />}
        {badan}
        <p className="vh" role="status" aria-live="polite">{unduhan.hasil}</p>
      </div>
      <PanelSamping
        buka={rinci.buka && Boolean(bulanRinci)} onTutup={() => setRinci((r) => ({ ...r, buka: false }))}
        judul={rinci.bulan ? `Rincian ${labelBulan(rinci.bulan)}` : 'Rincian'}
        keterangan={bulanRinci ? hadirDari(ringkas(rinci.bulan)) : ''}
        kaki={(
          <>
            <button type="button" className="btn-s" onClick={() => setRinci((r) => ({ ...r, buka: false }))}>Tutup</button>
            <button
              type="button" className="btn-p" disabled={hariRinci.length === 0 || unduhan.memuat} aria-busy={unduhan.memuat}
              onClick={async () => { if (await unduhBulan(rinci.bulan)) setRinci((r) => ({ ...r, buka: false })); }}
            >
              <IkonGuru nama="dl" s={16} />{unduhan.memuat ? 'Menyiapkan PDF...' : 'Unduh PDF'}
            </button>
          </>
        )}
      >
        {unduhan.galat && <GalatUnduh galat={unduhan.galat} />}
        {keterangan && <p className="un-ket">{keterangan}</p>}
        {hariRinci.length === 0 ? <p className="un-ket">Belum ada catatan presensi pada bulan ini.</p> : (
          <table className="un-tb">
            <thead><tr><th>Tanggal</th><th>Masuk</th><th>Pulang</th><th>Status</th></tr></thead>
            <tbody>
              {hariRinci.map((h) => (
                <tr key={h.tanggal} className={h.libur ? 'lb' : undefined}>
                  <td>{h.label}</td><td>{h.masuk}</td><td>{h.pulang}</td><td>{h.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PanelSamping>
    </>
  );
};

RekapSemester.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  tanggal: PropTypes.string.isRequired,
  zonaToken: PropTypes.string.isRequired,
  semester: PropTypes.array.isRequired,
  onMasukUlang: PropTypes.func,
};

export default RekapSemester;
